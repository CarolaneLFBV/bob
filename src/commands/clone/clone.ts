import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChatInputCommandInteraction,
  EmbedBuilder,
  ModalBuilder,
  PermissionFlagsBits,
  SlashCommandBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ModalSubmitInteraction,
} from 'discord.js';
import type { Command } from '../../types/command';
import { CLONE_INTERVIEW_QUESTIONS } from '../../config/clone';
import { DEFAULT_LLM_MODEL, getCloneProfile, getOwnerId, isCloneConfigured } from '../../services/clone';
import { sanitizeInput } from '../../services/cloneGuard';
import { createErrorEmbed, createInfoEmbed, createSuccessEmbed } from '../../utils/embeds';

const MAX_ANSWER = 1000;

/** First question not answered nor skipped, starting after `from`. -1 when done. */
function nextQuestionIndex(answered: Set<string>, skipped: number[], from = -1): number {
  const total = CLONE_INTERVIEW_QUESTIONS.length;
  for (let step = 1; step <= total; step++) {
    const i = (from + step) % total;
    if (!answered.has(CLONE_INTERVIEW_QUESTIONS[i]!) && !skipped.includes(i)) return i;
  }
  return -1;
}

async function interviewView(from = -1) {
  const profile = await getCloneProfile();
  const answered = new Set(profile.facts.map((f) => f.question));
  const index = nextQuestionIndex(answered, profile.skippedQuestions, from);

  if (index === -1) {
    return {
      embeds: [createSuccessEmbed('Interview terminée', `Ton clone a ${profile.facts.length} réponse(s) en mémoire. Ajoute des détails quand tu veux avec \`/clone note\`.`)],
      components: [],
    };
  }

  const embed = new EmbedBuilder()
    .setColor('#8E44AD')
    .setTitle(`🧬 Question ${answered.size + 1} / ${CLONE_INTERVIEW_QUESTIONS.length}`)
    .setDescription(CLONE_INTERVIEW_QUESTIONS[index]!)
    .setFooter({ text: 'Réponds comme tu parlerais en vrai : le clone s\'en sert pour te copier.' });

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`clone:answer:${index}`).setLabel('Répondre').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`clone:skip:${index}`).setLabel('Passer').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('clone:stop').setLabel('Arrêter').setStyle(ButtonStyle.Danger)
  );

  return { embeds: [embed], components: [row] };
}

function notOwnerReply() {
  return { embeds: [createErrorEmbed('Accès refusé', 'Seul l\'original peut entraîner son clone.')], ephemeral: true };
}

/** Buttons and modals of the interview (customId prefix `clone:`). Owner-only. */
export async function handleCloneComponent(interaction: ButtonInteraction | ModalSubmitInteraction) {
  if (interaction.user.id !== getOwnerId()) {
    await interaction.reply(notOwnerReply());
    return;
  }

  const [, action, rawIndex] = interaction.customId.split(':');
  const index = Number(rawIndex);
  const validIndex = Number.isInteger(index) && index >= 0 && index < CLONE_INTERVIEW_QUESTIONS.length;

  if (interaction.isButton()) {
    if (action === 'stop') {
      await interaction.update({
        embeds: [createInfoEmbed('Interview en pause', 'Reprends quand tu veux avec `/clone interview`.')],
        components: [],
      });
      return;
    }
    if (!validIndex) return;

    if (action === 'skip') {
      const profile = await getCloneProfile();
      if (!profile.skippedQuestions.includes(index)) profile.skippedQuestions.push(index);
      profile.updatedAt = new Date();
      await profile.save();
      await interaction.update(await interviewView(index));
      return;
    }

    if (action === 'answer') {
      const modal = new ModalBuilder()
        .setCustomId(`clone:modal:${index}`)
        .setTitle('Interview du clone')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('answer')
              .setLabel('Ta réponse')
              .setPlaceholder(CLONE_INTERVIEW_QUESTIONS[index]!.slice(0, 100))
              .setStyle(TextInputStyle.Paragraph)
              .setMaxLength(MAX_ANSWER)
              .setRequired(true)
          )
        );
      await interaction.showModal(modal);
    }
    return;
  }

  if (action === 'modal' && validIndex) {
    const answer = sanitizeInput(interaction.fields.getTextInputValue('answer'), MAX_ANSWER);
    const profile = await getCloneProfile();
    const question = CLONE_INTERVIEW_QUESTIONS[index]!;
    profile.facts = profile.facts.filter((f) => f.question !== question) as typeof profile.facts;
    profile.facts.push({ question, answer, createdAt: new Date() });
    profile.updatedAt = new Date();
    await profile.save();

    const view = await interviewView(index);
    if (interaction.isFromMessage()) {
      await interaction.update(view);
    } else {
      await interaction.reply({ ...view, ephemeral: true });
    }
  }
}

export default {
  data: new SlashCommandBuilder()
    .setName('clone')
    .setDescription('Entraîner et gérer ton clone provocateur')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) => sub.setName('interview').setDescription('Répondre aux questions pour que le clone te ressemble'))
    .addSubcommand((sub) =>
      sub
        .setName('note')
        .setDescription('Ajouter un détail sur toi (opinion, délire, sujet à éviter...)')
        .addStringOption((opt) => opt.setName('texte').setDescription('Ce que le clone doit savoir').setRequired(true).setMaxLength(MAX_ANSWER))
    )
    .addSubcommand((sub) =>
      sub
        .setName('oublier')
        .setDescription('Supprimer une réponse ou une note')
        .addIntegerOption((opt) => opt.setName('numero').setDescription('Numéro affiché dans /clone profil').setRequired(true).setMinValue(1))
    )
    .addSubcommand((sub) => sub.setName('profil').setDescription('Voir ce que le clone sait de toi'))
    .addSubcommand((sub) =>
      sub
        .setName('toggle')
        .setDescription('Activer ou couper le clone (kill switch)')
        .addBooleanOption((opt) => opt.setName('actif').setDescription('Le clone répond aux mentions').setRequired(true))
    ) as SlashCommandBuilder,

  async execute(interaction: ChatInputCommandInteraction) {
    if (!isCloneConfigured()) {
      await interaction.reply({
        embeds: [createErrorEmbed('Non configuré', 'Définis `LLM_URL` et `CLONE_OWNER_ID` dans l\'environnement du bot.')],
        ephemeral: true,
      });
      return;
    }

    const subcommand = interaction.options.getSubcommand();
    const isOwner = interaction.user.id === getOwnerId();

    // The kill switch is open to server managers, everything that shapes the persona is owner-only
    if (!isOwner && subcommand !== 'toggle') {
      await interaction.reply(notOwnerReply());
      return;
    }

    if (subcommand === 'interview') {
      await interaction.reply({ ...(await interviewView()), ephemeral: true });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      const profile = await getCloneProfile();

      switch (subcommand) {
        case 'note': {
          const text = sanitizeInput(interaction.options.getString('texte', true), MAX_ANSWER);
          profile.facts.push({ question: 'Note', answer: text, createdAt: new Date() });
          profile.updatedAt = new Date();
          await profile.save();
          await interaction.editReply({ embeds: [createSuccessEmbed('Noté', `Le clone retient : *${text}*`)] });
          return;
        }

        case 'oublier': {
          const n = interaction.options.getInteger('numero', true);
          const fact = profile.facts[n - 1];
          if (!fact) {
            await interaction.editReply({ embeds: [createErrorEmbed('Introuvable', `Pas d'entrée n°${n}.`)] });
            return;
          }
          profile.facts.splice(n - 1, 1);
          const qIndex = CLONE_INTERVIEW_QUESTIONS.indexOf(fact.question);
          profile.skippedQuestions = profile.skippedQuestions.filter((i) => i !== qIndex);
          profile.updatedAt = new Date();
          await profile.save();
          await interaction.editReply({ embeds: [createSuccessEmbed('Oublié', `Entrée n°${n} supprimée.`)] });
          return;
        }

        case 'profil': {
          const facts = profile.facts
            .map((f, i) => `**${i + 1}.** ${f.question}\n> ${f.answer.slice(0, 150)}${f.answer.length > 150 ? '…' : ''}`)
            .join('\n');
          const style = profile.styleSummary ? profile.styleSummary.slice(0, 900) : '*Pas encore importé (script `clone-import`).*';
          const description = `**Statut :** ${profile.enabled ? '✅ Actif' : '❌ Coupé'}\n**Messages d'exemple :** ${profile.samples.length}\n**Modèle :** \`${process.env.LLM_MODEL || DEFAULT_LLM_MODEL}\`\n\n__Style__\n${style}\n\n__Réponses & notes__\n${facts || '*Aucune. Lance `/clone interview`.*'}`;
          await interaction.editReply({ embeds: [createInfoEmbed('Profil du clone', description.slice(0, 4000))] });
          return;
        }

        case 'toggle': {
          profile.enabled = interaction.options.getBoolean('actif', true);
          profile.updatedAt = new Date();
          await profile.save();
          await interaction.editReply({
            embeds: [createSuccessEmbed('Clone', profile.enabled ? 'Le clone répond de nouveau aux mentions.' : 'Le clone est coupé.')],
          });
          return;
        }
      }
    } catch (error) {
      console.error('Error in clone command:', error);
      await interaction.editReply({ embeds: [createErrorEmbed('Erreur', 'Une erreur est survenue.')] });
    }
  },
} satisfies Command;
