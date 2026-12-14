/**
 * Import your Discord data package into the clone profile.
 *
 * Usage (on the Mac, with the LLM server running: ~/Developer/keepos/clone-llm/start.sh):
 *   bun src/scripts/clone-import.ts <path-to-unzipped-export> [--no-summary] [--dry-run] [--include-dms]
 *
 * Get the export: Discord → Settings → Data & Privacy → Request all of my data (Messages).
 * Only your own messages are in it. Links, mentions, commands and very short or long
 * messages are dropped; a random sample is stored and the local LLM writes a style guide from it.
 */
import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import mongoose from 'mongoose';
import { CloneProfile } from '../database/models/CloneProfile';
import { summarizeStyle } from '../services/clone';
import { sanitizeInput } from '../services/cloneGuard';
import { shuffle } from '../config/clone';

const SAMPLE_COUNT = 400;
const SUMMARY_SAMPLE_COUNT = 300;

const args = process.argv.slice(2);
const exportDir = args.find((a) => !a.startsWith('--'));
const noSummary = args.includes('--no-summary');
const dryRun = args.includes('--dry-run');
// DMs are private: their content could resurface in public replies, so they are opt-in
const includeDms = args.includes('--include-dms');
const PRIVATE_TYPES = new Set(['DM', 'GROUP_DM']);

if (!exportDir) {
  console.error('Usage: bun src/scripts/clone-import.ts <export-dir> [--no-summary] [--dry-run] [--include-dms]');
  process.exit(1);
}

function findMessagesDir(root: string): string {
  for (const name of ['Messages', 'messages']) {
    if (existsSync(join(root, name))) return join(root, name);
  }
  throw new Error(`No Messages folder in ${root}`);
}

/** Minimal CSV parser for the legacy format (ID,Timestamp,Contents,Attachments). */
function parseCsvContents(csv: string): string[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (quoted) {
      if (c === '"' && csv[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift() ?? [];
  const col = header.findIndex((h) => h.toLowerCase() === 'contents');
  return col === -1 ? [] : rows.map((r) => r[col] ?? '');
}

function readAllMessages(messagesDir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(messagesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = join(messagesDir, entry.name);
    if (!includeDms) {
      try {
        const channel = JSON.parse(readFileSync(join(dir, 'channel.json'), 'utf8')) as { type?: string };
        if (!channel.type || PRIVATE_TYPES.has(channel.type)) continue;
      } catch {
        continue; // Unknown channel type: skip rather than risk importing a DM
      }
    }
    const json = join(dir, 'messages.json');
    const csv = join(dir, 'messages.csv');
    try {
      if (existsSync(json)) {
        const data = JSON.parse(readFileSync(json, 'utf8')) as { Contents?: string; contents?: string }[];
        for (const m of data) out.push(m.Contents ?? m.contents ?? '');
      } else if (existsSync(csv)) {
        out.push(...parseCsvContents(readFileSync(csv, 'utf8')));
      }
    } catch (error) {
      console.warn(`⚠️  Skipped ${entry.name}: ${(error as Error).message}`);
    }
  }
  return out;
}

function keep(message: string): boolean {
  if (message.length < 4 || message.length > 280) return false;
  if (/^[/!?.$]/.test(message)) return false; // Bot commands
  if (/https?:\/\/|www\.|discord\.gg/i.test(message)) return false;
  if (/```/.test(message)) return false; // Code
  if (/\b\d{6,}\b|@\S+\.\w{2,}/.test(message)) return false; // Numbers / emails: possible personal data
  return /\p{L}/u.test(message);
}

function clean(message: string): string {
  return sanitizeInput(
    message
      .replace(/<@[!&]?\d+>/g, '@quelqu\'un')
      .replace(/<#\d+>/g, '#salon')
      .replace(/<a?:(\w+):\d+>/g, ':$1:'),
    280
  );
}

function stats(messages: string[]): string {
  const avg = Math.round(messages.reduce((n, m) => n + m.length, 0) / messages.length);
  const lowerStart = messages.filter((m) => /^\p{Ll}/u.test(m)).length / messages.length;
  const noFinalPunct = messages.filter((m) => !/[.!?…]$/.test(m)).length / messages.length;
  const emojis = new Map<string, number>();
  for (const m of messages) {
    for (const e of m.match(/\p{Extended_Pictographic}|:\w+:/gu) ?? []) emojis.set(e, (emojis.get(e) ?? 0) + 1);
  }
  const topEmojis = [...emojis.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([e]) => e).join(' ');
  return [
    `- Longueur moyenne : ~${avg} caractères`,
    `- Commence en minuscule : ${Math.round(lowerStart * 100)} % des messages`,
    `- Sans ponctuation finale : ${Math.round(noFinalPunct * 100)} % des messages`,
    topEmojis ? `- Emojis favoris : ${topEmojis}` : '- Utilise très peu d\'emojis',
  ].join('\n');
}

async function main() {
  const ownerId = process.env.CLONE_OWNER_ID;
  if (!ownerId) throw new Error('CLONE_OWNER_ID is missing');

  const all = readAllMessages(findMessagesDir(exportDir!));
  const kept = [...new Set(all.map((m) => m.trim()).filter(keep).map(clean))].filter(Boolean);
  console.log(`📥 ${all.length} messages lus, ${kept.length} gardés après filtrage`);
  if (kept.length < 30) throw new Error('Pas assez de messages exploitables (< 30)');

  const samples = shuffle(kept).slice(0, SAMPLE_COUNT);
  let styleSummary = `Statistiques mesurées :\n${stats(kept)}`;

  if (!noSummary) {
    const url = process.env.LLM_LOCAL_URL || 'http://127.0.0.1:8080';
    console.log(`🧠 Analyse du style via ${url}... (peut prendre 1 à 2 min)`);
    const guide = await summarizeStyle(shuffle(kept).slice(0, SUMMARY_SAMPLE_COUNT), url);
    styleSummary = `${guide}\n\n${styleSummary}`;
  }

  console.log(`\n--- Guide de style ---\n${styleSummary}\n\n--- 10 exemples ---\n${samples.slice(0, 10).join('\n')}\n`);

  if (dryRun) {
    console.log('🔎 Dry run : rien n\'est enregistré.');
    return;
  }

  await mongoose.connect(process.env.MONGODB_URI!);
  await CloneProfile.updateOne(
    { ownerId },
    { $set: { samples, styleSummary, updatedAt: new Date() } },
    { upsert: true }
  );
  console.log(`✅ Profil mis à jour : ${samples.length} exemples enregistrés`);
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error('❌', error);
  process.exit(1);
});
