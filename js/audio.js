// Plays a queue of voice clips by id through ONE <audio> element (tablets only
// let an element play once a tap has unlocked it, so it is reused). A clip with
// no recording, or one that fails to load, is spoken by the device voice.
const PAUSE_MS = 450;
const GIVE_UP_MS = 8000;

export function createPlayer({ manifest, texts, audio, speak, cancelSpeech, wait, onTalk = () => {} }) {
  let talking = false;
  const setTalking = on => { if (on !== talking) { talking = on; onTalk(on); } };
  let token = 0;          // bumps whenever a newer queue (or stop) takes over
  let release = null;     // resolves the clip currently being waited on

  function playClip(id) {
    return new Promise(resolve => {
      let settled = false;
      const finish = outcome => {
        if (settled) return;
        settled = true;
        audio.onended = audio.onerror = null;
        release = null;
        resolve(outcome);
      };
      release = () => finish('stopped');
      audio.onended = () => finish('ended');
      audio.onerror = () => finish('error');
      audio.src = `audio/${id}.mp3`;
      try {
        const p = audio.play();
        if (p && p.catch) p.catch(() => finish('blocked'));
      } catch {
        finish('blocked');
      }
      wait(GIVE_UP_MS).then(() => finish('timeout'));
    });
  }

  function halt() {
    token++;
    if (release) {
      try { audio.pause(); } catch { /* nothing playing */ }
      release();
    }
    try { cancelSpeech(); } catch { /* no device voice */ }
    setTalking(false);
  }

  async function play(ids) {
    halt();
    const mine = token;
    setTalking(true);
    for (const id of ids) {
      if (mine !== token) return;
      if (id === 'pause') { await wait(PAUSE_MS); continue; }
      const text = texts[id];
      if (manifest.has(id)) {
        const outcome = await playClip(id);
        if (outcome === 'error' && mine === token && text) await speak(text);
      } else if (text) {
        await speak(text);
      }
    }
    if (mine === token) setTalking(false);
  }

  // Warm the browser cache so the clips of a prompt play back to back without gaps.
  const warmed = new Set();
  function preload(ids, fetcher) {
    for (const id of ids) {
      if (!manifest.has(id) || warmed.has(id)) continue;
      warmed.add(id);
      try { Promise.resolve(fetcher(`audio/${id}.mp3`)).catch(() => {}); } catch { /* offline: the clip loads when played */ }
    }
  }

  return { play, stop: halt, preload };
}

// Browser wiring.
export async function browserPlayer(onTalk) {
  const get = async (url, fallback) => {
    try { const r = await fetch(url); return r.ok ? await r.json() : fallback; } catch { return fallback; }
  };
  const [manifest, texts] = await Promise.all([get('audio/manifest.json', []), get('audio/texts.json', {})]);
  const synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const speak = text => new Promise(resolve => {
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return resolve();
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.9;
      u.onend = u.onerror = () => resolve();
      synth.speak(u);
      setTimeout(resolve, 1500 + text.length * 120);     // some devices never report the end
    } catch { resolve(); }
  });
  const audio = new Audio();
  audio.preload = 'auto';
  const player = createPlayer({
    manifest: new Set(manifest), texts, audio, speak, wait, onTalk,
    cancelSpeech: () => synth && synth.cancel(),
  });
  const fetcher = url => fetch(url);
  const preload = player.preload;
  player.preload = ids => preload(ids, fetcher);
  player.preload(['fx.again', 'fx.look', 'fx.yes.1', 'fx.yes.2', 'fx.yes.3', 'fx.yes.4', 'fx.yes.5', 'ui.done', 'guide.hello', 'guide.where', 'guide.game', 'guide.nice']);
  return player;
}
