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

// Our own guide character: Juniper, a teacher fox with glasses and a scarf.
// Her mouth moves while the voice is speaking (body.talking).
export function guideSvg() {
  const wrap = el('div', { style: 'display:contents' });
  wrap.innerHTML = `<svg class="guide" viewBox="0 0 120 142" aria-hidden="true">
    <path d="M90 118 C112 112 116 92 106 84 C108 98 98 104 86 106 Z" fill="#f2792b"/>
    <path d="M106 84 C112 90 112 98 108 104 C108 96 104 92 100 92 Z" fill="#fff"/>
    <path d="M38 100 C28 118 28 138 40 140 L80 140 C92 138 92 118 82 100 Z" fill="#f2792b"/>
    <ellipse cx="60" cy="126" rx="13" ry="14" fill="#fff"/>
    <path d="M14 14 L46 40 L22 58 Z" fill="#f2792b"/><path d="M106 14 L74 40 L98 58 Z" fill="#f2792b"/>
    <path d="M22 24 L40 40 L27 50 Z" fill="#3a2a24"/><path d="M98 24 L80 40 L93 50 Z" fill="#3a2a24"/>
    <path d="M60 28 C92 28 108 52 100 74 C94 92 76 106 60 108 C44 106 26 92 20 74 C12 52 28 28 60 28 Z" fill="#f2792b"/>
    <path d="M20 74 C30 70 44 72 52 84 C56 92 58 100 60 108 C44 106 26 92 20 74 Z" fill="#fff"/>
    <path d="M100 74 C90 70 76 72 68 84 C64 92 62 100 60 108 C76 106 94 92 100 74 Z" fill="#fff"/>
    <ellipse cx="44" cy="62" rx="5.5" ry="7" fill="#2a1d18"/><ellipse cx="76" cy="62" rx="5.5" ry="7" fill="#2a1d18"/>
    <circle cx="46" cy="59.5" r="2" fill="#fff"/><circle cx="78" cy="59.5" r="2" fill="#fff"/>
    <g fill="rgba(255,255,255,.22)" stroke="#17304f" stroke-width="3">
      <circle cx="44" cy="62" r="12.5"/><circle cx="76" cy="62" r="12.5"/></g>
    <path d="M56.5 61 Q60 57 63.5 61" fill="none" stroke="#17304f" stroke-width="3" stroke-linecap="round"/>
    <path d="M53 86 Q60 80 67 86 Q64 93 60 94 Q56 93 53 86 Z" fill="#2a1d18"/>
    <path class="smile" d="M53 98 Q60 104 67 98" fill="none" stroke="#2a1d18" stroke-width="2.5" stroke-linecap="round"/>
    <ellipse class="mouth" cx="60" cy="100" rx="5" ry="4" fill="#7a2b23"/>
    <path d="M36 100 Q60 114 84 100 L86 110 Q60 124 34 110 Z" fill="#2a9d8f"/>
    <path d="M70 110 L84 108 L88 130 L76 132 Z" fill="#23867a"/>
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
