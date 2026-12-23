// The snow fort: a picture built from what he has bought, his pets and the egg.
import { ITEMS, PETS, hatchNeed } from './fort-core.js';
import { el } from './ui.js';

const PET_SPOTS = [[44, 97], [150, 99], [60, 104], [112, 103], [84, 106], [164, 106]];
const img = (file, [x, y, w, h], cls = '', extra = '') =>
  `<image class="${cls}" href="img/${file}" xlink:href="img/${file}" x="${x}" y="${y}" width="${w}" height="${h}" ${extra}/>`;

// fresh: id of something just bought (it pops in).
export function fortScene(state, { fresh = null, small = false } = {}) {
  const owned = ITEMS.filter(i => i.at && state.owned.includes(i.id));
  const layers = [...owned.map(i => ({ z: i.z, html: img(i.img, i.at, 'piece' + (i.id === fresh ? ' fresh' : ''), `data-item="${i.id}"`) })),
    { z: 4, html: state.owned.includes('gate') ? '' : img('fort-base.svg', [76, 52, 48, 40], 'piece') },
    { z: 3.5, html: state.owned.includes('gate') && !state.owned.includes('walls') ? img('fort-base.svg', [76, 52, 48, 40], 'piece') : '' },
  ].sort((a, b) => a.z - b.z);
  const pets = state.pets.map((p, i) => {
    const [x, y] = PET_SPOTS[i % PET_SPOTS.length];
    return img(p, [x, y - 13, 15, 15], 'pet', `style="animation-delay:${-i * 0.4}s"`);
  });
  const need = hatchNeed(state.pets.length);
  const egg = state.pets.length < PETS.length
    ? `<g class="egg"><ellipse cx="100" cy="111" rx="11" ry="3.5" fill="#c9a26b"/>
        ${img('1f95a.svg', [93, 96, 14, 14], 'egg-img')}
        <rect x="88" y="115" width="24" height="3" rx="1.5" fill="rgba(23,48,79,.25)"/>
        <rect class="egg-bar" x="88" y="115" width="${(24 * Math.min(state.egg, need)) / need}" height="3" rx="1.5" fill="#f2792b"/></g>`
    : '';
  const wrap = el('div', { class: 'fort-scene' + (small ? ' small' : '') });
  wrap.innerHTML = `<svg viewBox="0 0 200 120" xmlns:xlink="http://www.w3.org/1999/xlink" aria-hidden="true">
    <ellipse cx="100" cy="132" rx="150" ry="46" fill="#fff"/>
    <ellipse cx="100" cy="134" rx="150" ry="44" fill="#eaf5ff"/>
    ${layers.map(l => l.html).join('')}${small ? '' : pets.join('') + egg}</svg>`;
  return wrap;
}
