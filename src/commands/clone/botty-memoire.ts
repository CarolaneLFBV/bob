import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChatInputCommandInteraction,
  SlashCommandBuilder,
  type ButtonInteraction,
} from 'discord.js';
import type { Command } from '../../types/command';
import { getOwnerId } from '../../services/clone';
import { forgetMemory, getMemory } from '../../services/cloneMemory';
import { createErrorEmbed, createInfoEmbed, createSuccessEmbed } from '../../utils/embeds';

const FORGET_PREFIX = 'botty-mem:forget:';

/** Only the member themself or the owner may see or erase a memory. */
function canManage(requesterId: string, targetId: string): boolean {
  return requesterId === targetId || requesterId === getOwnerId();
}

/** "Effacer" button (customId botty-mem:forget:<userId>). */
export async function handleMemoryComponent(interaction: ButtonInteraction) {
  if (!interaction.customId.startsWith(FORGET_PREFIX) || !interaction.guildId) return;
  const targetId = interaction.customId.slice(FORGET_PREFIX.length);

  if (!canManage(interaction.user.id, targetId)) {
    await interaction.reply({ embeds: [createErrorEmbed('Accès refusé', 'Ce n\'est pas ta mémoire.')], ephemeral: true });
    return;
  }

  const erased = await forgetMemory(interaction.guildId, targetId);
  await interaction.update({
    embeds: [
      createSuccessEmbed(
        'Mémoire effacée',
        erased
          ? `Botty a tout oublié${targetId === interaction.user.id ? ' de toi' : ` de <@${targetId}>`}. Repartir de zéro, c'est souvent une amélioration.`
          : 'Il n\'y avait rien à effacer.'
      ),
    ],
    components: [],
  });
}

export default {
  data: new SlashCommandBuilder()
    .setName('botty-memoire')
    .setDescription('Voir ce que Botty a retenu de toi, et l\'effacer si tu veux')
    .addUserOption((opt) =>
      opt.setName('membre').setDescription('(Okeep uniquement) Voir la mémoire d\'un autre membre').setRequired(false)
    ) as SlashCommandBuilder,

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guildId) {
      await interaction.reply({ embeds: [createErrorEmbed('Erreur', 'À utiliser sur le serveur.')], ephemeral: true });
      return;
    }

    const target = interaction.options.getUser('membre') ?? interaction.user;
    if (!canManage(interaction.user.id, target.id)) {
      await interaction.reply({
        embeds: [createErrorEmbed('Accès refusé', 'Tu ne peux consulter que ta propre mémoire.')],
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });
    const memory = await getMemory(interaction.guildId, target.id);
    const isSelf = target.id === interaction.user.id;

    if (!memory) {
      await interaction.editReply({
        embeds: [createInfoEmbed('Mémoire de Botty', `${isSelf ? 'Botty ne sait rien de toi' : `Botty ne sait rien de ${target}`}. Tague-le pour remédier à ça.`)],
      });
      return;
    }

    const recent = memory.recent
      .slice(-3)
      .map((e) => `> ${e.text.slice(0, 100)}\n↳ ${e.reply.slice(0, 150)}`)
      .join('\n\n');

    const description = [
      `**Échanges :** ${memory.exchangeCount}`,
      `\n__Notes de Botty__\n${memory.notes || '*Pas encore de notes : elles s\'écrivent tous les 5 échanges.*'}`,
      recent ? `\n__Derniers échanges__\n${recent}` : '',
    ].join('\n');

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`${FORGET_PREFIX}${target.id}`)
        .setLabel(isSelf ? 'Effacer ma mémoire' : 'Effacer sa mémoire')
        .setStyle(ButtonStyle.Danger)
    );

    await interaction.editReply({
      embeds: [createInfoEmbed(isSelf ? 'Ce que Botty sait de toi' : `Ce que Botty sait de ${target.username}`, description.slice(0, 4000))],
      components: [row],
    });
  },
} satisfies Command;
