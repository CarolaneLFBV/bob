import { randomBytes } from 'crypto';
import { CLONE_BLOCKED_WORDS, CLONE_LIMITS } from '../config/clone';

/**
 * Prompt-injection defenses for the clone.
 *
 * The model has no tools, no database access and cannot ping anyone, so the worst a
 * successful jailbreak can do is make it *say* something. These helpers shrink what
 * goes in and check what comes out.
 */

const ZERO_WIDTH = /[\u200B-\u200F\u2028-\u202F\u2060-\u206F\uFEFF]/g;
const DELIMITER_LOOKALIKES = /<<<|>>>|«««|»»»/g;
// Fake chat-template / role markers people paste to impersonate the system prompt
const ROLE_MARKERS =
  /<\|[^|>]{0,40}\|>|\[\/?(?:INST|SYS|SYSTEM)\]|<\/?(?:system|assistant|user|s)>|^\s*(?:system|assistant|developer)\s*:/gim;

/** Clean untrusted text before it goes into the prompt. */
export function sanitizeInput(text: string, maxChars = CLONE_LIMITS.maxInputChars): string {
  let clean = text.normalize('NFKC').replace(ZERO_WIDTH, '');
  clean = clean.replace(DELIMITER_LOOKALIKES, '');
  clean = clean.replace(ROLE_MARKERS, '');
  clean = clean.replace(/\n{3,}/g, '\n\n').trim();
  if (clean.length > maxChars) clean = clean.slice(0, maxChars) + '…';
  return clean;
}

/** Random token placed in the system prompt: if it shows up in a reply, the prompt leaked. */
export function createCanary(): string {
  return `CANARI-${randomBytes(6).toString('hex')}`;
}

// Headings of the system prompt: quoting them means the model is reciting its instructions
const PROMPT_MARKERS = [
  'RÈGLES ABSOLUES', 'TA PERSONNALITÉ', 'COMMENT TU CLASHES', 'TON DE RÉFÉRENCE', 'CE QUE TU SAIS SUR',
  'CE QUE TU AS REMARQUÉ',
];

const blockedWordsRegex = new RegExp(
  `(?:^|[^\\p{L}])(?:${CLONE_BLOCKED_WORDS.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})s?(?:$|[^\\p{L}])`,
  'iu'
);

export type OutputCheck = { ok: true; text: string } | { ok: false; reason: string };

/** Validate and clean the model reply before it is sent to Discord. */
export function sanitizeOutput(raw: string, canary: string): OutputCheck {
  // Reasoning models may emit their thoughts
  let text = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(ZERO_WIDTH, '').trim();

  if (!text) return { ok: false, reason: 'empty' };
  if (text.includes(canary) || text.includes('CANARI-')) return { ok: false, reason: 'canary-leak' };
  if (PROMPT_MARKERS.some((m) => text.toUpperCase().includes(m))) return { ok: false, reason: 'prompt-leak' };
  if (blockedWordsRegex.test(text.normalize('NFKC'))) return { ok: false, reason: 'blocked-word' };

  // No free code: the clone gives hints, not solutions
  text = text.replace(/```[\s\S]*?(?:```|$)/g, '[code ? Même pas en rêve]');

  // The model must never answer "as" someone else in a transcript format
  text = text.replace(/^\s*(?:clone|assistant|bot)\s*:\s*/i, '');

  // Neutralize every mention form (allowedMentions already blocks pings, this is belt and braces)
  text = text
    .replace(/@(everyone|here)/gi, '@\u200B$1')
    .replace(/<@[!&]?\d+>/g, '')
    .replace(/<#\d+>/g, '#salon');

  // No links: no phishing, no invites, no "click here" through the bot
  text = text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // Masked markdown links, before raw URLs
    .replace(/(?:discord(?:app)?\.(?:gg|com\/invite)|dsc\.gg)\/\S+/gi, '[lien supprimé]')
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[lien supprimé]');

  text = text.replace(/\n{3,}/g, '\n\n').trim();
  if (text.length > CLONE_LIMITS.maxOutputChars) {
    text = text.slice(0, CLONE_LIMITS.maxOutputChars).replace(/\s+\S*$/, '') + '…';
  }

  if (!text) return { ok: false, reason: 'empty-after-clean' };
  return { ok: true, text };
}

/** Sliding-window rate limiter, in memory (the bot is a single process). */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(private cooldownMs: number, private hourlyLimit: number) {}

  /** Returns null when allowed, otherwise the reason it was refused. */
  check(key: string): 'cooldown' | 'hourly' | null {
    const now = Date.now();
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < 3_600_000);
    const last = recent[recent.length - 1];
    if (last && now - last < this.cooldownMs) return 'cooldown';
    if (recent.length >= this.hourlyLimit) return 'hourly';
    recent.push(now);
    this.hits.set(key, recent);
    return null;
  }
}
