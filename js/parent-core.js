// What the grown-up page reports about each skill.
import { MAX_LEVEL } from './level.js';

export const LABELS = {
  rhyme: 'Rhyming words',
  onset: 'First sound in a word',
  final: 'Last sound in a word',
  blend: 'Blending sounds into words',
  letterSound: 'Letter sounds',
  sight: 'Sight words',
  caseMatch: 'Matching capital and lowercase',
  count: 'Counting (to 20, then 50, then 100)',
  numLetter: 'Telling numbers from letters',
  living: 'What living things need',
  earth: 'The globe and the Earth',
};

export function summarize(state) {
  return Object.keys(LABELS).map(skill => {
    const sk = state.skills[skill] || { level: 1, seen: 0, correct: 0 };
    const max = MAX_LEVEL[skill];
    const accuracy = sk.seen > 0 ? sk.correct / sk.seen : null;
    let flag = 'ok';
    if (sk.seen < 6) flag = 'new';
    else if (accuracy < 0.6) flag = 'stuck';
    else if (accuracy >= 0.9 && sk.level >= max) flag = 'strong';
    return { skill, label: LABELS[skill], level: sk.level, max, accuracy, flag };
  });
}
