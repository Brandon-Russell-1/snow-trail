// The stops on the home trail and the games behind each one.
import { MAX_LEVEL } from './level.js';

export const AREAS = [
  { id: 'sounds', label: 'Sounds', icon: '1f442.svg', skills: ['rhyme', 'onset', 'final'] },
  { id: 'letters', label: 'Letters', icon: '1f524.svg', skills: ['letterSound', 'caseMatch'] },
  { id: 'words', label: 'Words', icon: '1f4d6.svg', skills: ['blend', 'sight'] },
  { id: 'numbers', label: 'Numbers', icon: '1f522.svg', skills: ['count', 'numLetter', 'warmup'] },
  { id: 'world', label: 'Our World', icon: '1f30d.svg', skills: ['living', 'earth'] },
];

// 0 to 3 stars for a stop: how far its games have climbed, and how accurately.
export function areaStars(state, area) {
  const progress = area.skills.map(id => {
    const sk = state.skills[id];
    if (!sk || sk.seen === 0) return 0;
    return (sk.level - 1 + sk.correct / sk.seen) / MAX_LEVEL[id];
  });
  const mean = progress.reduce((a, b) => a + b, 0) / progress.length;
  return Math.max(0, Math.min(3, Math.round(3 * mean)));
}
