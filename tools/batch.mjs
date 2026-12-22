// Prints the text for one generation batch, and the id list for split.mjs.
// usage: node tools/batch.mjs <prefix[,prefix...]> [from] [to]
import { CLIPS } from './clips.mjs';
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const words = n => (n < 20 ? ONES[n] : n === 100 ? 'one hundred' : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''));
const [prefixes, from = 0, to = 999] = process.argv.slice(2);
const pre = prefixes.split(',');
const items = CLIPS.filter(c => pre.some(p => c.id.startsWith(p))).slice(+from, +to);
const say = c => {
  let t = /^n\.\d+$/.test(c.id) ? words(+c.text) : c.text;
  t = t[0].toUpperCase() + t.slice(1);
  return /[.!?]$/.test(t) ? t : t + '.';
};
console.log(items.map(say).join('\n\n'));
console.log('---IDS---');
console.log(items.map(c => c.id).join(','));
