import { Client, ActivityType } from 'discord.js';
import { Event } from '../../types/event';
import { startTechWatchScheduler } from '../../services/techWatch';
import { startAppleNewsScheduler } from '../../services/appleNews';
import { startContentNotifier } from '../../services/contentNotifier';

export default {
  name: 'ready',
  once: true,
  async execute(client: Client) {
    if (!client.user) return;

    console.log(`✅ Logged in as ${client.user.tag}`);
    console.log(`🌐 Serving ${client.guilds.cache.size} guild(s)`);
    console.log(`👥 Serving ${client.users.cache.size} user(s)`);

    // Set bot status
    client.user.setPresence({
      activities: [{ name: 'la communauté', type: ActivityType.Watching }],
      status: 'online',
    });

    // Tech Watch et Apple News quotidiens à 9h, heure de Paris
    for (const guild of client.guilds.cache.values()) {
      startTechWatchScheduler(client, guild.id);
      startAppleNewsScheduler(client, guild.id);
    }

    // Start new article / Keepio release notifications
    startContentNotifier(client);
  },
} satisfies Event<'ready'>;
