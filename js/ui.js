// Small DOM helpers.
export function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'style') node.style.cssText = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid) node.append(kid);
  return node;
}

// Replace everything inside a node (older tablets have no replaceChildren).
export function swap(node, ...kids) {
  while (node.firstChild) node.removeChild(node.firstChild);
  for (const kid of kids.flat()) if (kid) node.append(kid);
}

export const pic = (file, cls) => el('img', { src: `img/${file}`, alt: '', class: cls, draggable: 'false' });

export const sleep = ms => new Promise(r => setTimeout(r, ms));

// Our own guide character: a snow fox face.
export function foxSvg() {
  const wrap = el('div', { style: 'display:contents' });
  wrap.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true">
    <path d="M14 14 L46 40 L22 58 Z" fill="#f2792b"/><path d="M106 14 L74 40 L98 58 Z" fill="#f2792b"/>
    <path d="M22 24 L40 40 L27 50 Z" fill="#3a2a24"/><path d="M98 24 L80 40 L93 50 Z" fill="#3a2a24"/>
    <path d="M60 28 C92 28 108 52 100 74 C94 92 76 106 60 108 C44 106 26 92 20 74 C12 52 28 28 60 28 Z" fill="#f2792b"/>
    <path d="M20 74 C30 70 44 72 52 84 C56 92 58 100 60 108 C44 106 26 92 20 74 Z" fill="#fff"/>
    <path d="M100 74 C90 70 76 72 68 84 C64 92 62 100 60 108 C76 106 94 92 100 74 Z" fill="#fff"/>
    <ellipse cx="44" cy="62" rx="6" ry="7.5" fill="#2a1d18"/><ellipse cx="76" cy="62" rx="6" ry="7.5" fill="#2a1d18"/>
    <circle cx="46" cy="59.5" r="2" fill="#fff"/><circle cx="78" cy="59.5" r="2" fill="#fff"/>
    <path d="M53 88 Q60 82 67 88 Q64 96 60 97 Q56 96 53 88 Z" fill="#2a1d18"/>
    <path d="M52 100 Q60 106 68 100" fill="none" stroke="#2a1d18" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M36 30 Q60 20 84 30 Q72 34 60 33 Q48 34 36 30 Z" fill="#fff" opacity=".9"/>
  </svg>`;
  return wrap.firstElementChild;
}

export function starBurst(fromEl) {
  const r = fromEl.getBoundingClientRect();
  for (let i = 0; i < 6; i++) {
    const s = pic('2b50.svg', 'star-burst');
    const a = (Math.PI * 2 * i) / 6;
    s.style.left = `${r.left + r.width / 2 - 27}px`;
    s.style.top = `${r.top + r.height / 2 - 27}px`;
    s.style.setProperty('--dx', `${Math.cos(a) * 150}px`);
    s.style.setProperty('--dy', `${Math.sin(a) * 150}px`);
    document.body.append(s);
    setTimeout(() => s.remove(), 850);
  }
}
