import { DefaultScheduler, Rating } from 'ts-fsrs';

const gradeMap = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];
const STORAGE_KEY = 'eng_pocket_v2_state';

function normalizeRetention(value) {
  if (value === null || value === undefined || value === '') return 0.9;
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(0.97, Math.max(0.8, number)) : 0.9;
}

function savedRetention() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const state = raw ? JSON.parse(raw) : null;
    return normalizeRetention(state && state.fsrsDesiredRetention);
  } catch (error) {
    return 0.9;
  }
}

function createScheduler(desiredRetention) {
  return DefaultScheduler({
    version: 'FSRS-7',
    desiredRetention,
    enableShortTerm: true,
    learningSteps: ['1m', '10m'],
    relearningSteps: ['10m'],
    enableFuzz: false,
    maximumInterval: 36500
  }).then(scheduler => ({
    version: 'FSRS-7',
    desiredRetention,
    newCard(cardId, now = new Date()) {
      return JSON.parse(JSON.stringify(scheduler.newCard({ cardId: String(cardId), now })));
    },
    review(cardData, grade, now = new Date()) {
      const card = { ...cardData };
      card.dueAt = card.dueAt instanceof Date ? card.dueAt : new Date(card.dueAt);
      card.lastReviewAt = card.lastReviewAt == null
        ? null
        : card.lastReviewAt instanceof Date ? card.lastReviewAt : new Date(card.lastReviewAt);
      const fsrsGrade = gradeMap[Math.max(0, Math.min(3, Math.trunc(Number(grade) || 0)))];
      const result = scheduler.review({ card, grade: fsrsGrade, now });
      return {
        card: JSON.parse(JSON.stringify(result.card)),
        revlog: JSON.parse(JSON.stringify(result.revlog))
      };
    }
  }));
}

let ready = createScheduler(savedRetention());
window.EnglishPocketFSRS = {
  version: 'FSRS-7',
  library: 'ts-fsrs@6.0.1',
  get ready() {
    return ready;
  },
  configure(retention) {
    ready = createScheduler(normalizeRetention(retention));
    return ready;
  }
};
