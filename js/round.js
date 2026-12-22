// Screen code for "hear the prompt, tap a choice" games.
import { createRound } from './round-core.js';
import { makeQuestion } from './questions.js';
import { countSource } from './games/count.js';
import { sortSource } from './games/sort.js';
import { el, pic, starBurst } from './ui.js';

// A function that hands out the next question for a game.
export function sourceFor(skill, level, rng, rounds) {
  if (skill === 'count') return countSource(level, rng, rounds);
  if (skill === 'numLetter') return sortSource(level, rng);
  let last = '';
  return () => {
    let q;
    for (let tries = 0; tries < 6; tries++) {           // avoid asking the same thing twice in a row
      q = makeQuestion(skill, level, rng);
      const sig = q.prompt.join() + q.choices[q.answer].key;
      if (sig !== last) { last = sig; break; }
    }
    return q;
  };
}

function showArea(show) {
  if (!show) return null;
  if (show.big) return el('div', { class: 'show' }, el('div', { class: 'big', text: show.big }));
  if (show.trail) {
    return el('div', { class: 'show' },
      show.trail.map(n => el('div', { class: 'stone', text: String(n) })),
      el('div', { class: 'stone next', text: '?' }));
  }
  return el('div', { class: 'show' + (show.next ? '' : ' count') },
    show.imgs.map(f => pic(f)),
    show.next ? el('div', { class: 'slot', text: '?' }) : null);
}

function choiceCard(choice, i) {
  const inner = choice.img
    ? pic(choice.img)
    : el('span', { class: 'glyph' + (choice.text.length > 1 ? ' word' : ''), text: choice.text });
  return el('button', { class: 'card', 'data-i': String(i), 'aria-label': choice.text || choice.key }, inner);
}

// Plays one question; resolves once it has been answered and praised.
// ctx: { stage, player, rng, onAnswer(skill, firstTry), pause(ms), setReplay(fn), alive() }
export function playRound(ctx, q) {
  return new Promise(resolve => {
    let epoch = 0;                                      // bumps to cancel a prompt that is mid-way
    const cards = q.choices.map(choiceCard);
    const round = createRound({ question: q, onDone: ({ firstTry }) => ctx.onAnswer(q.skill, firstTry) });

    const speakPrompt = async () => {
      const mine = ++epoch;
      cards.forEach(c => c.classList.remove('saying'));
      await ctx.player.play(q.prompt);
      if (!q.nameChoices) return;
      for (let i = 0; i < cards.length; i++) {
        if (mine !== epoch || round.locked || !ctx.alive()) return;
        if (cards[i].classList.contains('wrong')) continue;
        cards[i].classList.add('saying');
        await ctx.player.play([q.choices[i].say]);
        cards[i].classList.remove('saying');
      }
    };

    const onTap = async i => {
      const result = round.tap(i);
      if (result === 'ignored') return;
      epoch++;
      cards.forEach(c => c.classList.remove('saying'));
      if (result === 'wrong') {
        cards[i].classList.add('wrong');
        cards[i].disabled = true;
        const mine = epoch;
        await ctx.player.play(['fx.again']);
        if (mine !== epoch || !ctx.alive()) return;
        if (round.shouldReveal) {
          cards[q.answer].classList.add('glow');
          await ctx.player.play(['fx.look']);
        } else {
          await speakPrompt();
        }
        return;
      }
      cards.forEach(c => { c.disabled = true; c.classList.remove('glow'); });
      cards[i].classList.add('right');
      starBurst(cards[i]);
      const praise = `fx.yes.${1 + Math.floor(ctx.rng() * 5)}`;
      await ctx.player.play([...(q.quietPraise ? [] : [praise]), ...(q.after || [])]);
      await ctx.pause(450);
      resolve();
    };

    cards.forEach((c, i) => c.addEventListener('click', () => onTap(i)));
    const cols = q.choices.length;
    const node = el('div', { class: 'round' },
      showArea(q.show),
      el('div', { class: `choices n${cols}`, style: `--cols:${cols}` }, cards));
    ctx.stage.replaceChildren(node);
    ctx.setReplay(speakPrompt);
    if (ctx.player.preload) ctx.player.preload([...q.prompt, ...(q.after || []), ...q.choices.map(c => c.say).filter(Boolean)]);
    window.__test = { hint: () => cards[q.answer] };
    speakPrompt();
  });
}

export async function runGame(ctx, skill, level, rounds) {
  const next = sourceFor(skill, level, ctx.rng, rounds);
  for (let i = 0; i < rounds; i++) {
    if (!ctx.alive()) return;
    ctx.setPips(i, rounds);
    await playRound(ctx, next());
  }
  ctx.setPips(rounds, rounds);
}
