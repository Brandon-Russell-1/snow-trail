// Mitten Match screen: tap a capital-letter mitten, then its lowercase partner.
import { mittenDeal, createMitten } from './mitten-core.js';
import { el, pic, starBurst, swap } from '../ui.js';

function playDeal(ctx, deal) {
  return new Promise(resolve => {
    let last = null;
    const game = createMitten(deal, ({ firstTry }) => ctx.onAnswer('caseMatch', firstTry, last));
    const nodes = { upper: {}, lower: {} };
    const mitten = (side, letter) => {
      const b = el('button', { class: 'mitten', 'data-side': side, 'data-letter': letter, 'aria-label': letter },
        pic('1f9e4.svg'), el('span', { text: letter }));
      b.addEventListener('click', () => onTap(side, letter));
      nodes[side][letter] = b;
      return b;
    };
    const all = () => [...Object.values(nodes.upper), ...Object.values(nodes.lower)];

    async function onTap(side, letter) {
      const before = game.selected;
      last = nodes[side][letter];
      const result = game.tap(side, letter);
      if (result === 'ignored') return;
      all().forEach(n => n.classList.remove('sel', 'miss'));
      const name = `ln.${letter.toLowerCase()}`;
      if (result === 'select') {
        nodes[side][letter].classList.add('sel');
        ctx.sfx('tap');
        ctx.player.play([name]);
        return;
      }
      if (result === 'match') {
        const pair = [nodes.upper[letter.toUpperCase()], nodes.lower[letter.toLowerCase()]];
        pair.forEach(n => { n.classList.add('matched'); n.disabled = true; });
        starBurst(nodes[side][letter]);
        ctx.sfx('right');
        await ctx.player.play([name, `fx.yes.${1 + Math.floor(ctx.rng() * 5)}`]);
        if (game.done) { await ctx.pause(400); resolve(); }
        return;
      }
      // miss
      [nodes[side][letter], nodes[before.side][before.letter]].forEach(n => {
        void n.offsetWidth;                              // restart the shake animation
        n.classList.add('miss');
      });
      ctx.sfx('wrong');
      ctx.player.play([name, 'fx.again']);
    }

    swap(ctx.stage, el('div', { class: 'mittens' },
      el('div', { class: 'mitten-row' }, deal.upper.map(l => mitten('upper', l))),
      el('div', { class: 'mitten-row' }, deal.lower.map(l => mitten('lower', l)))));
    ctx.setReplay(() => ctx.player.play(['q.mitten']));
    window.__test = {
      hint: () => {
        const sel = game.selected;
        if (sel) return sel.side === 'upper' ? nodes.lower[sel.letter.toLowerCase()] : nodes.upper[sel.letter.toUpperCase()];
        return nodes.upper[deal.upper.find(l => !game.isMatched(l))];
      },
    };
    ctx.player.play(['q.mitten']);
  });
}

export async function runGame(ctx, skill, level) {
  for (let d = 0; d < 2; d++) {
    if (!ctx.alive()) return;
    ctx.setPips(d, 2);
    await playDeal(ctx, mittenDeal(level, ctx.rng));
  }
  ctx.setPips(2, 2);
}
