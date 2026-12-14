import type { Message } from 'discord.js';
import type { Event } from '../../types/event';
import { isCloneMode } from '../../utils/botMode';
import { getMemoryContext, recordExchange } from '../../services/cloneMemory';
import { CLONE_FALLBACKS, CLONE_LIMITS, pick } from '../../config/clone';
import { RateLimiter } from '../../services/cloneGuard';
import {
  CloneOfflineError,
  generateCloneReply,
  getCloneProfile,
  getOwnerId,
  isCloneBusy,
  isCloneConfigured,
  type ConversationTurn,
} from '../../services/clone';

const limiter = new RateLimiter(CLONE_LIMITS.userCooldownMs, CLONE_LIMITS.userHourlyLimit);

/** Walk the reply chain upward to give the model some context. */
async function collectHistory(message: Message): Promise<ConversationTurn[]> {
  const turns: ConversationTurn[] = [];
  let current: Message = message;
  const botId = message.client.user.id;

  while (current.reference?.messageId && turns.length < CLONE_LIMITS.maxContextMessages) {
    try {
      current = await current.fetchReference();
    } catch {
      break;
    }
    // Without the Message Content intent, unrelated messages come back empty: skip them
    const content = stripBotMention(current.content, botId);
    if (!content) continue;
    turns.unshift({
      fromClone: current.author.id === botId,
      authorName: current.member?.displayName ?? current.author.username,
      content,
    });
  }
  return turns;
}

function stripBotMention(content: string, botId: string): string {
  return content
    .replace(new RegExp(`<@!?${botId}>`, 'g'), '')
    .replace(/<a?:(\w+):\d+>/g, ':$1:') // Custom emojis → :name: so the model can read them
    .trim();
}

const MAX_PROMPT_EMOJIS = 60;

// Owner-only switch out of the roleplay, at the start of the message: "@Botty [off] question"
const SERIOUS_PREFIX = /^\s*\[off\]\s*/i;

/** Server emojis the bot can post, by name. */
function getServerEmojis(message: Message): Map<string, string> {
  const emojis = new Map<string, string>();
  for (const emoji of message.guild?.emojis.cache.values() ?? []) {
    if (!emoji.name || emoji.available === false || emojis.size >= MAX_PROMPT_EMOJIS) continue;
    emojis.set(emoji.name, emoji.toString()); // <:name:id> or <a:name:id>
  }
  return emojis;
}

/** Turn :name: written by the model into real server emojis. Unknown names stay as text. */
function renderEmojis(text: string, emojis: Map<string, string>): string {
  return text.replace(/:(\w{2,32}):/g, (match, name: string) => emojis.get(name) ?? match);
}

export default {
  name: 'messageCreate',
  async execute(message: Message) {
    if (!isCloneMode || message.author.bot || !message.guild || !isCloneConfigured()) return;

    const botUser = message.client.user;
    // Direct tag or reply to the bot. @everyone/@here and role pings do not count.
    if (!message.mentions.users.has(botUser.id)) return;
    if (!('send' in message.channel)) return;

    const reply = (content: string) =>
      message.reply({ content, allowedMentions: { parse: [], repliedUser: false } }).catch((error) => {
        console.error('❌ [clone] Failed to send reply:', error);
      });

    try {
      const profile = await getCloneProfile();
      if (!profile.enabled) return;

      const isOwner = message.author.id === getOwnerId();

      const limited = isOwner ? null : limiter.check(message.author.id);
      if (limited === 'cooldown') {
        await message.react('⏳').catch(() => {});
        return;
      }
      if (limited === 'hourly') {
        await reply(pick(CLONE_FALLBACKS.cooldown));
        return;
      }
      if (isCloneBusy()) {
        await reply(pick(CLONE_FALLBACKS.busy));
        return;
      }

      await message.channel.sendTyping().catch(() => {});
      const startedAt = Date.now();
      const serverEmojis = getServerEmojis(message);
      const rawText = stripBotMention(message.content, botUser.id);
      // Only the owner can leave the roleplay; for anyone else "[off]" is just more text to roast
      const serious = isOwner && SERIOUS_PREFIX.test(rawText);
      const text = serious ? rawText.replace(SERIOUS_PREFIX, '') : rawText;
      const speakerName = message.member?.displayName ?? message.author.username;
      const memory = serious ? undefined : await getMemoryContext(message.guild.id, message.author.id);

      const result = await generateCloneReply({
        profile,
        history: await collectHistory(message),
        speakerName,
        speakerIsOwner: isOwner,
        text,
        emojiNames: [...serverEmojis.keys()],
        memory,
        serious,
      });
      const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);

      if (!result.ok) {
        console.warn(`🛡️ [clone] ${elapsed}s blocked (${result.reason}) | ${message.author.tag}: ${text.slice(0, 120)}`);
        await reply(pick(CLONE_FALLBACKS.blocked));
        return;
      }

      console.log(`💬 [clone]${serious ? ' [off]' : ''} ${elapsed}s | ${message.author.tag}: ${text.slice(0, 120)}\n   ↳ ${result.text.slice(0, 200)}`);
      await reply(renderEmojis(result.text, serverEmojis));

      // Serious answers stay out of the member's memory: they are not part of the roleplay
      if (!serious) {
        await recordExchange(message.guild.id, message.author.id, speakerName, text, result.text).catch((error) => {
          console.warn(`🧠 [clone] Could not record exchange: ${(error as Error).message}`);
        });
      }
    } catch (error) {
      if (error instanceof CloneOfflineError) {
        console.warn(`💤 [clone] LLM server unreachable: ${error.message}`);
        await reply(pick(CLONE_FALLBACKS.offline));
        return;
      }
      console.error('❌ [clone] Error handling mention:', error);
    }
  },
} satisfies Event<'messageCreate'>;
