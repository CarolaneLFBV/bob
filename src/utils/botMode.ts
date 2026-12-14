/**
 * The same bot (same token) can run as two instances with split roles:
 * - main  (VPS, default): notifications, schedulers, every command except /clone
 * - clone (Mac, next to the local LLM): only mentions and /clone
 *
 * Both instances receive every Discord event, so each one must ignore what belongs
 * to the other WITHOUT replying, otherwise they race to answer the same interaction.
 */
export type BotMode = 'main' | 'clone';

export const BOT_MODE: BotMode = process.env.BOT_MODE === 'clone' ? 'clone' : 'main';
export const isCloneMode = BOT_MODE === 'clone';

const CLONE_COMMANDS = new Set(['clone', 'botty-memoire']);
const CLONE_COMPONENT_PREFIXES = ['clone:', 'botty-mem:'];

// Event files loaded in clone mode, everything else (schedulers, XP, welcome...) stays on main
export const CLONE_MODE_EVENTS = new Set(['interactionCreate', 'cloneMention']);

/** True when this instance owns the given slash command. */
export function ownsCommand(commandName: string): boolean {
  return CLONE_COMMANDS.has(commandName) === isCloneMode;
}

/** True when this instance owns the given button/modal custom id. */
export function ownsComponent(customId: string): boolean {
  return CLONE_COMPONENT_PREFIXES.some((prefix) => customId.startsWith(prefix)) === isCloneMode;
}
