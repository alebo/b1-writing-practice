import { EXAM_SECONDS, countWords, exportAttempt, formats, formatTime, languageChecks, newAttempt, readAttempt, secondsLeft } from './writing.js';

const elements = Object.fromEntries([...document.querySelectorAll('[id]')].map(node => [node.id, node]));
const {
  set: setPicker, tasks, progress, workspace, situation, quote, points, answer, review,
  checklist, example, download, timer, announcement,
  'exam-bar': examBar, 'exam-title': examTitle, 'exam-description': examDescription,
  'exam-action': examAction, 'task-title': taskTitle, 'task-kind': taskKind,
  'task-target': taskTarget, 'word-count': wordCount, 'save-note': saveNote, 'next-task': nextTask,
} = elements;
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const storagePrefix = 'b1-writing-studio:v1:';
const memory = new Map();
let storageAvailable = true;
let sets;
let set;
let mode;
let attempt;

function load(key) {
  if (memory.has(key)) return memory.get(key);
  try {
    return localStorage.getItem(storagePrefix + key);
  } catch {
    storageAvailable = false;
    return null;
  }
}

function save(key, value) {
  memory.set(key, value);
  try {
    localStorage.setItem(storagePrefix + key, value);
  } catch {
    storageAvailable = false;
  }
}

function attemptKey() {
  return `${mode}:${set.id}`;
}

function saveAttempt() {
  save(attemptKey(), JSON.stringify(attempt));
}

function showContext() {
  attempt = readAttempt(load(attemptKey()));
  save('selection', JSON.stringify({ mode, set: set.id }));
  render();
}

function updateCounts() {
  const count = countWords(answer.value);
  wordCount.textContent = `${count} ${count === 1 ? 'Wort' : 'Wörter'}`;
  const filled = attempt.answers.filter(text => text.trim()).length;
  progress.textContent = `${filled} von ${formats.length} bearbeitet`;
  saveNote.textContent = storageAvailable ? 'Entwürfe bleiben in diesem Browser.' : 'Entwürfe können nur in diesem Tab gespeichert werden.';
  download.disabled = filled === 0;
}

function checkDeadline() {
  if (mode !== 'exam' || !attempt.deadline || attempt.finished) return false;
  const remaining = secondsLeft(attempt.deadline);
  timer.textContent = formatTime(remaining);
  if (remaining > 0) return false;
  finishAttempt('Die Zeit ist abgelaufen. Deine Texte sind zur Überprüfung bereit.');
  return true;
}

function finishAttempt(message) {
  attempt.finished = true;
  announcement.textContent = message;
  saveAttempt();
  render();
}

function listItems(texts) {
  return texts.map(text => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  });
}

function openTask(index) {
  if (checkDeadline()) return;
  attempt.index = index;
  saveAttempt();
  renderTask();
  taskTitle.focus();
}

function renderTask() {
  tasks.querySelectorAll('button').forEach((button, index) => {
    button.setAttribute('aria-current', String(index === attempt.index));
  });
  const task = set.tasks[attempt.index];
  const format = formats[attempt.index];
  taskKind.textContent = format.name;
  taskTarget.textContent = `Ca. ${format.words} Wörter · ${format.minutes} Min. empfohlen`;
  taskTitle.textContent = task.title;
  situation.textContent = task.situation;
  quote.hidden = !task.quote;
  quote.textContent = task.quote ?? '';
  points.replaceChildren(...listItems(task.points));
  answer.value = attempt.answers[attempt.index];
  answer.readOnly = mode === 'exam' && attempt.finished;
  nextTask.textContent = attempt.index < formats.length - 1 ? 'Nächste Aufgabe' : 'Zur ersten Aufgabe';
  checklist.replaceChildren(...listItems([...format.checks, ...languageChecks]));
  example.textContent = task.example;
  review.querySelectorAll('details').forEach(detail => { detail.open = false; });
  updateCounts();
}

function render() {
  const exam = mode === 'exam';
  if (checkDeadline()) return;

  modeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
  examBar.hidden = !exam;
  workspace.hidden = exam && !attempt.deadline;
  review.hidden = exam && !attempt.finished;

  if (exam) {
    if (attempt.finished) {
      examTitle.textContent = 'Simulation beendet';
      examDescription.textContent = 'Vergleiche deine Texte mit den Beispielen und nutze die Checkliste.';
      examAction.textContent = 'Neue Simulation';
    } else if (attempt.deadline) {
      examTitle.textContent = 'Simulation läuft';
      examDescription.textContent = 'Du kannst zwischen den drei Aufgaben wechseln.';
      examAction.textContent = 'Abgeben';
    } else {
      examTitle.textContent = 'Bereit für die Prüfungssimulation?';
      examDescription.textContent = 'Du hast insgesamt 60 Minuten für alle drei Aufgaben. Die Zeit läuft auch beim Neuladen weiter.';
      examAction.textContent = 'Simulation starten';
    }
    timer.hidden = attempt.finished;
    if (!attempt.deadline) timer.textContent = formatTime(EXAM_SECONDS);
  }

  renderTask();
}

function handleExamAction() {
  if (checkDeadline()) return;
  if (attempt.finished) {
    if (!window.confirm('Die bisherigen Texte dieser Simulation werden gelöscht. Möchtest du eine neue Simulation vorbereiten?')) return;
    attempt = newAttempt();
  } else if (attempt.deadline) {
    if (window.confirm('Simulation abgeben und die Texte zur Überprüfung öffnen?')) {
      if (!checkDeadline()) finishAttempt('Simulation abgegeben.');
    }
    return;
  } else {
    attempt.deadline = Date.now() + EXAM_SECONDS * 1000;
  }
  saveAttempt();
  render();
  if (attempt.deadline) taskTitle.focus();
}

function downloadTexts() {
  const file = new Blob([exportAttempt(set, attempt, mode)], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `b1-${set.id}-${mode}.txt`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function initialSelection() {
  try {
    return JSON.parse(load('selection')) ?? {};
  } catch {
    return {};
  }
}

async function start() {
  const response = await fetch('./sets.json');
  if (!response.ok) throw new Error('Could not load practice sets.');
  sets = await response.json();
  const selection = initialSelection();
  const openSimulation = new URLSearchParams(location.search).get('mode') === 'exam';
  mode = openSimulation || selection.mode !== 'practice' ? 'exam' : 'practice';
  const savedSet = openSimulation && selection.mode !== 'exam' ? undefined : selection.set;
  set = sets.find(item => item.id === savedSet) ?? sets[0];
  setPicker.replaceChildren(...sets.map(item => new Option(item.title, item.id)));
  setPicker.value = set.id;
  formats.forEach((format, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'task-button';
    const number = document.createElement('span');
    number.className = 'task-number';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = index + 1;
    const label = document.createElement('span');
    const heading = document.createElement('strong');
    heading.textContent = `Aufgabe ${index + 1}`;
    const subtitle = document.createElement('small');
    subtitle.textContent = format.name;
    label.append(heading, subtitle);
    button.append(number, label);
    button.addEventListener('click', () => openTask(index));
    tasks.append(button);
  });
  showContext();

  setPicker.addEventListener('change', () => {
    set = sets.find(item => item.id === setPicker.value);
    showContext();
  });
  modeButtons.forEach(button => button.addEventListener('click', () => {
    if (mode === button.dataset.mode) return;
    mode = button.dataset.mode;
    const url = new URL(location.href);
    if (url.searchParams.has('mode')) {
      url.searchParams.delete('mode');
      history.replaceState(null, '', url);
    }
    showContext();
  }));
  answer.addEventListener('input', () => {
    if (checkDeadline() || answer.readOnly) return;
    attempt.answers[attempt.index] = answer.value;
    saveAttempt();
    updateCounts();
  });
  nextTask.addEventListener('click', () => openTask((attempt.index + 1) % formats.length));
  examAction.addEventListener('click', handleExamAction);
  download.addEventListener('click', downloadTexts);
  setInterval(checkDeadline, 500);
  document.addEventListener('visibilitychange', checkDeadline);
}

start().catch(error => {
  console.error(error);
  workspace.hidden = true;
  document.querySelector('.toolbar').hidden = true;
  const message = document.createElement('p');
  message.className = 'panel';
  message.setAttribute('role', 'alert');
  message.textContent = 'Die Aufgaben konnten nicht geladen werden. Bitte lade die Seite neu.';
  workspace.before(message);
});
