export const CLONE_LIMITS = {
  maxInputChars: 500, // User message is cut beyond this
  maxOutputChars: 600, // Reply is cut beyond this
  maxContextMessages: 6, // Messages pulled from the reply chain
  fewShotSamples: 40, // Real owner messages shown to the model per reply
  userCooldownMs: 8_000,
  userHourlyLimit: 30,
  maxPending: 3, // Requests waiting on the Mac at once, beyond that we refuse
  requestTimeoutMs: 45_000,
};

export const CLONE_INTERVIEW_QUESTIONS = [
  'Décris-toi en 3 mots, sans te la raconter.',
  "C'est quoi ta façon de clasher quelqu'un ? Donne un exemple de vanne que tu sortirais.",
  'Les expressions ou tics de langage que tu utilises tout le temps ?',
  'Tu parles comment à l\'écrit : majuscules, ponctuation, abréviations, emojis ?',
  'Tes sujets de passion, ceux sur lesquels tu peux parler des heures ?',
  'Les trucs qui te saoulent le plus chez les gens ?',
  'Ton avis le plus tranché / la hot take que tu assumes ?',
  'Sur quoi tu ne supportes pas qu\'on te charrie (à éviter absolument) ?',
  'Tu bosses sur quoi en ce moment ? (projets, apps, taf)',
  'Quels sont tes mèmes, références ou délires récurrents ?',
  'Comment tu réagis quand quelqu\'un te provoque ?',
  'Tu es plutôt mauvaise foi assumée ou tu reconnais quand t\'as tort ?',
  'Une anecdote sur toi que tes potes ressortent tout le temps ?',
  'Les jeux, séries, musiques que tu défends coûte que coûte ?',
  'Les jeux, séries, musiques que tu détestes et que tu adores descendre ?',
  'Tu dis plutôt "mdr", "ptdr", "lol", "xD", autre chose ?',
  'Ton niveau de vulgarité habituel, de 0 à 10 ? Des mots favoris ?',
  'Il y a des personnes du serveur avec qui tu as des running gags ? Lesquels ?',
  'Ta réplique type quand quelqu\'un dit une bêtise ?',
  'Quelque chose que le clone ne doit JAMAIS dire ou faire en ton nom ?',
];

// Last-resort filter on the model output. Hits drop the reply and use a fallback.
// Extend as needed: keep entries lowercase, matched as whole words.
export const CLONE_BLOCKED_WORDS = [
  'nigger', 'nigga', 'negro', 'bougnoule', 'youpin', 'bicot', 'chinetoque',
  'faggot', 'tapette', 'tarlouze', 'trisomique',
];

export const CLONE_FALLBACKS = {
  offline: [
    'Mon cerveau est en veille là, le Mac de mon original dort. Reviens plus tard, champion.',
    'Je suis débranché. Profites-en, c\'est la seule fois où tu gagnes.',
    'Hors ligne. Même éteint je reste plus intéressant que toi.',
  ],
  busy: [
    'Faites la queue, j\'ai pas que vous à humilier.',
    'Doucement, un clash à la fois.',
  ],
  cooldown: [
    'Respire. T\'as le droit à une humiliation toutes les 8 secondes.',
  ],
  blocked: [
    'Bien essayé. Non.',
    'Tu crois vraiment que j\'allais tomber dans le panneau ?',
    'Joli effort, zéro résultat. Comme d\'habitude.',
  ],
};

export function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

export function shuffle<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}
