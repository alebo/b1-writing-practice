export const EXAM_SECONDS = 60 * 60;

export const formats = [
  {
    name: 'Informelle E-Mail',
    words: 80,
    minutes: 20,
    checks: [
      'Habe ich alle drei Inhaltspunkte beantwortet?',
      'Passen Anrede, Du-Form und Gruß zu einer Nachricht an Freunde?',
    ],
  },
  {
    name: 'Diskussionsbeitrag',
    words: 80,
    minutes: 25,
    checks: [
      'Ist meine Meinung zum Thema klar?',
      'Begründe ich meine Meinung mit einem Beispiel oder Argument?',
    ],
  },
  {
    name: 'Formelle E-Mail',
    words: 40,
    minutes: 15,
    checks: [
      'Habe ich alle Anliegen aus der Aufgabenstellung höflich angesprochen?',
      'Habe ich eine formelle Anrede, die Sie-Form und einen passenden Schlussgruß verwendet?',
    ],
  },
];

export const languageChecks = [
  'Kohärenz: Sind die Sätze sinnvoll geordnet und miteinander verbunden?',
  'Wortschatz: Passen meine Wörter zum Thema und zur Situation?',
  'Strukturen: Habe ich Satzstellung, Verbformen und Großschreibung überprüft?',
];

export function countWords(text) {
  return (text.match(/[\p{L}\p{N}]+[\p{L}\p{M}\p{N}]*(?:[-’'][\p{L}\p{M}\p{N}]+)*/gu) ?? []).length;
}

export function secondsLeft(deadline, now = Date.now()) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function formatTime(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export function newAttempt() {
  return { index: 0, answers: ['', '', ''], deadline: null, finished: false };
}

export function readAttempt(raw) {
  try {
    if (!raw) return newAttempt();
    const saved = JSON.parse(raw);
    if (Number.isInteger(saved.index) && saved.index >= 0 && saved.index < formats.length
      && Array.isArray(saved.answers) && saved.answers.length === formats.length
      && saved.answers.every(answer => typeof answer === 'string')
      && (saved.deadline === null || Number.isFinite(saved.deadline))
      && typeof saved.finished === 'boolean') {
      return saved;
    }
  } catch {
    // Discard values from an invalid or incomplete save.
  }
  return newAttempt();
}

export function exportAttempt(set, attempt, mode) {
  const heading = mode === 'exam' ? 'Prüfungssimulation' : 'Freies Üben';
  const tasks = set.tasks.map((task, index) => {
    const format = formats[index];
    const answer = attempt.answers[index].trim();
    return [
      `Aufgabe ${index + 1} · ${format.name} · ca. ${format.words} Wörter`,
      task.title,
      task.situation,
      task.quote,
      ...task.points.map(point => `– ${point}`),
      '',
      `Antwort (${countWords(answer)} Wörter)`,
      answer || 'Nicht bearbeitet',
    ].filter(line => line !== undefined).join('\n');
  });
  return [`Schreibstudio · ${heading} · ${set.title}`, ...tasks].join('\n\n---\n\n') + '\n';
}
