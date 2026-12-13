// FSRS-5 spaced-repetition scheduler.
//
// A card's memory is described by two numbers:
//   stability  (S): days until recall probability drops to 90%
//   difficulty (D): 1 (easy) .. 10 (hard)
// Each review updates them from the grade and how much time has passed.
//
// Reference: https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm
// The default weights below come from FSRS-5, fitted on millions of Anki reviews.
//
// This module is pure: no clock, no storage. Times are milliseconds since epoch.

export const Grade = Object.freeze({ AGAIN: 1, HARD: 2, GOOD: 3, EASY: 4 });

export const DEFAULT_WEIGHTS = Object.freeze([
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
  1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
]);

export const DAY_MS = 24 * 60 * 60 * 1000;

const DECAY = -0.5;
const FACTOR = 19 / 81; // chosen so that retrievability(S, S) = 0.9

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** Probability of recalling a card `elapsedDays` after its last review. */
export function retrievability(elapsedDays, stability) {
  return Math.pow(1 + (FACTOR * elapsedDays) / stability, DECAY);
}

/** Days until recall probability falls to `desiredRetention`. */
export function intervalDays(stability, desiredRetention = 0.9) {
  return (stability / FACTOR) * (Math.pow(desiredRetention, 1 / DECAY) - 1);
}

function initialDifficulty(grade, w) {
  return clamp(w[4] - Math.exp(w[5] * (grade - 1)) + 1, 1, 10);
}

function nextDifficulty(d, grade, w) {
  const delta = -w[6] * (grade - 3);
  const damped = d + (delta * (10 - d)) / 9;
  // Mean reversion towards the difficulty of a card first graded Easy.
  return clamp(w[7] * initialDifficulty(Grade.EASY, w) + (1 - w[7]) * damped, 1, 10);
}

function stabilityAfterRecall(d, s, r, grade, w) {
  const hardPenalty = grade === Grade.HARD ? w[15] : 1;
  const easyBonus = grade === Grade.EASY ? w[16] : 1;
  return (
    s *
    (1 +
      Math.exp(w[8]) *
        (11 - d) *
        Math.pow(s, -w[9]) *
        (Math.exp(w[10] * (1 - r)) - 1) *
        hardPenalty *
        easyBonus)
  );
}

function stabilityAfterForgetting(d, s, r, w) {
  const next =
    w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r));
  return Math.min(next, s); // forgetting never makes memory stronger
}

function stabilityShortTerm(s, grade, w) {
  return s * Math.exp(w[17] * (grade - 3 + w[18]));
}

/**
 * Apply one review to a card's memory state.
 *
 * @param {{stability:number, difficulty:number, lastReview:number}|null} memory
 *        null for a card that has never been reviewed.
 * @param {number} grade one of Grade.*
 * @param {number} now review time (ms)
 * @returns {{stability:number, difficulty:number, lastReview:number}}
 */
export function review(memory, grade, now, w = DEFAULT_WEIGHTS) {
  if (!memory) {
    return { stability: w[grade - 1], difficulty: initialDifficulty(grade, w), lastReview: now };
  }
  const elapsedDays = Math.max(0, (now - memory.lastReview) / DAY_MS);
  const { difficulty: d, stability: s } = memory;
  let stability;
  if (elapsedDays < 1) {
    // Same-day review (e.g. retrying a card you just forgot).
    stability = stabilityShortTerm(s, grade, w);
  } else {
    const r = retrievability(elapsedDays, s);
    stability =
      grade === Grade.AGAIN
        ? stabilityAfterForgetting(d, s, r, w)
        : stabilityAfterRecall(d, s, r, grade, w);
  }
  return {
    stability: clamp(stability, 0.01, 36500),
    difficulty: nextDifficulty(d, grade, w),
    lastReview: now,
  };
}
