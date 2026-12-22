// Difficulty: a game gets harder after 7 of the last 8 answers were right first
// try, and easier after 3 or fewer.
export const MAX_LEVEL = {
  rhyme: 3, onset: 3, final: 3, blend: 3, letterSound: 3, caseMatch: 3, sight: 3, count: 3,
  numLetter: 2, living: 1, earth: 1, warmup: 1,
};

export function adjustLevel(skillState, max) {
  if (skillState.recent.length < 8) return skillState;
  const right = skillState.recent.filter(Boolean).length;
  if (right >= 7) return { ...skillState, level: Math.min(max, skillState.level + 1), recent: [] };
  if (right <= 3) return { ...skillState, level: Math.max(1, skillState.level - 1), recent: [] };
  return skillState;
}
