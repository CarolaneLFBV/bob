import type { Interaction } from 'discord.js';
import type { Event } from '../../types/event';
import { handleCloneComponent } from '../../commands/clone/clone';
import { handleMemoryComponent } from '../../commands/clone/botty-memoire';
import { ownsCommand, ownsComponent } from '../../utils/botMode';

export default {
  name: 'interactionCreate',
  async execute(interaction: Interaction) {
    const client = interaction.client as any;

    // The other instance (main or clone) handles it: stay silent so we never race its reply
    if (interaction.isCommand() || interaction.isAutocomplete()) {
      if (!ownsCommand(interaction.commandName)) return;
    } else if ((interaction.isButton() || interaction.isModalSubmit()) && !ownsComponent(interaction.customId)) {
      return;
    }

    // Handle autocomplete
    if (interaction.isAutocomplete()) {
      const command = client.commands?.get(interaction.commandName);
      if (!command?.autocomplete) return;
      try {
        await command.autocomplete(interaction);
      } catch (error) {
        console.error(`❌ Error in autocomplete for ${interaction.commandName}:`, error);
      }
      return;
    }

    // Botty memory "forget" button
    if (interaction.isButton() && interaction.customId.startsWith('botty-mem:')) {
      try {
        await handleMemoryComponent(interaction);
      } catch (error) {
        console.error('❌ Error handling memory button:', error);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: '❌ Une erreur est survenue.', ephemeral: true }).catch(() => {});
        }
      }
      return;
    }

    // Handle clone interview buttons and modals
    if ((interaction.isButton() || interaction.isModalSubmit()) && interaction.customId.startsWith('clone:')) {
      try {
        await handleCloneComponent(interaction);
      } catch (error) {
        console.error('❌ Error handling clone component:', error);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: '❌ Une erreur est survenue.', ephemeral: true }).catch(() => {});
        }
      }
      return;
    }

    // Handle slash commands
    if (interaction.isChatInputCommand()) {
      const command = client.commands?.get(interaction.commandName);
      if (!command) {
        return interaction.reply({ content: '❌ Cette commande n\'existe pas.', ephemeral: true });
      }
      try {
        await command.execute(interaction);
      } catch (error) {
        console.error(`❌ Error executing command ${interaction.commandName}:`, error);
        const errorMessage = { content: '❌ Une erreur est survenue lors de l\'exécution de cette commande.', ephemeral: true };
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(errorMessage);
        } else {
          await interaction.reply(errorMessage);
        }
      }
    }
  },
} satisfies Event<'interactionCreate'>;
