// Coins, the fort shop, pets, bonus stops and which look each game wears. No screen code.
import { AREAS, areaStars } from './path-core.js';
import { makeQuestion, shuffle } from './questions.js';
import { MAX_LEVEL } from './level.js';

export const COIN = { right: 1, game: 5, adventure: 10, bonus: 10 };

// at: [x, y, width, height] inside the 200 x 120 fort scene; z: drawing order (low = behind).
const I = (id, kind, price, img, at, z) => ({ id, kind, price, img: img + '.svg', at, z });
export const ITEMS = [
  I('flag', 'fort', 10, 'fort-flag', [93, 14, 18, 42], 1),
  I('walls', 'fort', 25, 'fort-walls', [52, 50, 96, 42], 3),
  I('gate', 'fort', 20, 'fort-gate', [88, 62, 24, 30], 5),
  I('tower', 'fort', 35, 'fort-tower', [40, 22, 30, 70], 2),
  I('tower2', 'fort', 45, 'fort-tower', [130, 22, 30, 70], 2),
  I('lights', 'fort', 30, 'fort-lights', [54, 44, 92, 16], 6),
  I('balloon', 'decor', 8, '1f388', [150, 4, 16, 16], 7),
  I('snowman', 'decor', 12, '26c4', [10, 62, 28, 28], 7),
  I('lantern', 'decor', 15, '1f3ee', [70, 90, 12, 12], 8),
  I('tree', 'decor', 20, '1f384', [162, 48, 34, 40], 7),
  I('campfire', 'decor', 20, '1f525', [126, 94, 15, 15], 8),
  I('sled', 'decor', 25, '1f6f7', [30, 96, 20, 20], 8),
  I('telescope', 'decor', 35, '1f52d', [172, 92, 18, 18], 8),
  I('slide', 'decor', 45, '1f6dd', [2, 84, 26, 26], 8),
  I('rainbow', 'decor', 55, '1f308', [58, 0, 84, 84], 0),
  I('rocket', 'decor', 70, '1f680', [14, 22, 24, 24], 7),
  I('cap', 'hat', 15, '1f9e2'),
  I('tophat', 'hat', 25, '1f3a9'),
  I('helmet', 'hat', 30, '26d1'),
  I('gradcap', 'hat', 40, '1f393'),
  I('crown', 'hat', 80, '1f451'),
];

// Pets hatch in this order.
export const PETS = ['1f427', '1f407', '1f989', '1f43b', '1f98c', '1f43f'].map(p => p + '.svg');
export const hatchNeed = petsOwned => 4 + 2 * petsOwned;

// Extra stops on the map that open as he earns stars.
export const BONUS = [
  { id: 'peak', label: 'Star Peak', icon: '1f3d4.svg', stars: 3 },
  { id: 'pond', label: 'Ice Pond', icon: '26f8.svg', stars: 7 },
];

export const totalStars = state => AREAS.reduce((n, a) => n + areaStars(state, a), 0);

export function newlyOpen(state) {
  const stars = totalStars(state);
  return BONUS.filter(b => stars >= b.stars && !state.open.includes(b.id)).map(b => b.id);
}

// Star Peak: questions drawn from the six reading games in turn, each at his own level.
const MIXED = ['rhyme', 'onset', 'final', 'blend', 'letterSound', 'sight'];
export function mixedSource(state, rng) {
  let order = [];
  return () => {
    if (!order.length) order = shuffle(MIXED, rng);
    const skill = order.pop();
    const sk = state.skills[skill];
    return makeQuestion(skill, Math.min(sk ? sk.level : 1, MAX_LEVEL[skill]), rng);
  };
}

const THROW = ['letterSound', 'onset', 'final', 'sight', 'numLetter'];
export const skinFor = skill => (skill === 'count' ? 'hop' : THROW.includes(skill) ? 'throw' : 'cards');
