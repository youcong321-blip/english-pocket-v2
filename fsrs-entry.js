/* Browser entry for the pinned official FSRS-7 scheduler; built locally for offline PWA use; no runtime CDN dependency; tested in CI. */
import { DefaultScheduler, Rating } from 'ts-fsrs';

const gradeMap = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];
const schedulerReady = DefaultScheduler({
  version: 'FSRS-7',
  desiredRetention: 0.9,
  enableShortTerm: true,
  learningSteps: ['1m', '10m'],
  relearningSteps: ['10m'],
  enableFuzz: false,
  maximumInterval: 36500
}).then(scheduler => ({
  version: 'FSRS-7',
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

window.EnglishPocketFSRS = {
  version: 'FSRS-7',
  library: 'ts-fsrs@6.0.1',
  ready: schedulerReady
};
