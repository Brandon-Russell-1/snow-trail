// Sound effects and a quiet tune, made in the browser (no sound files).
// Everything is a no-op until the first tap unlocks audio, and when muted.
const KEY = 'snowtrail.sound';
const N = { C3: 130.8, F2: 87.3, G2: 98, A2: 110, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, B5: 987.8, C6: 1046.5, E6: 1318.5, G6: 1568 };

// name -> list of [kind, start, length, from Hz, to Hz, loudness]
const FX = {
  tap: [['tri', 0, 0.06, 700, 700, 0.12]],
  right: [['tri', 0, 0.12, N.C5, N.C5, 0.16], ['tri', 0.08, 0.12, N.E5, N.E5, 0.16], ['tri', 0.16, 0.12, N.G5, N.G5, 0.16], ['tri', 0.24, 0.3, N.C6, N.C6, 0.18]],
  wrong: [['sine', 0, 0.22, 240, 150, 0.16]],
  coin: [['square', 0, 0.07, N.B5, N.B5, 0.05], ['square', 0.07, 0.25, N.E6, N.E6, 0.05]],
  throw: [['noise', 0, 0.22, 500, 2600, 0.12]],
  splat: [['noise', 0, 0.12, 900, 200, 0.22], ['sine', 0, 0.1, 180, 90, 0.2]],
  hop: [['sine', 0, 0.16, 300, 640, 0.16]],
  splash: [['noise', 0, 0.35, 1800, 300, 0.16]],
  pop: [['sine', 0, 0.09, 420, 900, 0.16]],
  buy: [['tri', 0, 0.1, N.C5, N.C5, 0.15], ['tri', 0.07, 0.1, N.G5, N.G5, 0.15], ['tri', 0.14, 0.1, N.C6, N.C6, 0.15], ['tri', 0.21, 0.35, N.E6, N.E6, 0.15], ['sine', 0.3, 0.3, N.G6, N.G6, 0.07]],
  no: [['sine', 0, 0.1, 200, 180, 0.14], ['sine', 0.13, 0.14, 180, 150, 0.14]],
  fanfare: [['tri', 0, 0.14, N.G5 / 2, N.G5 / 2, 0.16], ['tri', 0.13, 0.14, N.C5, N.C5, 0.16], ['tri', 0.26, 0.14, N.E5, N.E5, 0.16], ['tri', 0.39, 0.3, N.G5, N.G5, 0.17], ['tri', 0.7, 0.14, N.E5, N.E5, 0.16], ['tri', 0.84, 0.6, N.C6, N.C6, 0.18], ['sine', 0.84, 0.6, N.E6, N.E6, 0.07]],
  crack: [['noise', 0, 0.05, 3000, 1500, 0.2], ['noise', 0.12, 0.05, 2600, 1200, 0.2]],
  unlock: [['tri', 0, 0.1, N.E5, N.E5, 0.15], ['tri', 0.1, 0.1, N.G5, N.G5, 0.15], ['tri', 0.2, 0.1, N.C6, N.C6, 0.15], ['tri', 0.3, 0.1, N.E6, N.E6, 0.15], ['tri', 0.4, 0.5, N.G6, N.G6, 0.13]],
};

// The tune: eight bars of eighth notes (0 = rest) over one bass note per bar.
const TUNE = ['E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'C5', 0, 'D5', 'E5', 'G5', 'E5', 'D5', 0, 'C5', 0,
  'E5', 'G5', 'C6', 'A5', 'G5', 'E5', 'D5', 0, 'C5', 'D5', 'E5', 'G5', 'D5', 0, 'C5', 0];
const BASS = ['C3', 'A2', 'F2', 'G2', 'C3', 'A2', 'F2', 'G2'];
const STEP = 0.3;                                   // seconds per eighth note

export function createSound({ silent = false } = {}) {
  let ac = null, master = null, musicBus = null, noiseBuf = null;
  let on = true;
  try { on = localStorage.getItem(KEY) !== '0'; } catch { /* storage blocked: sound stays on */ }
  let wantMusic = false, timer = null, nextAt = 0, step = 0, ducked = false;

  function unlock() {
    if (silent) return;
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        master = ac.createGain();
        master.gain.value = on ? 1 : 0;
        master.connect(ac.destination);
        musicBus = ac.createGain();
        musicBus.gain.value = ducked ? 0.12 : 0.5;
        musicBus.connect(master);
        noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state !== 'running') ac.resume();          // also covers iOS 'interrupted'
      if (wantMusic) startLoop();
    } catch { ac = null; }
  }

  function voice([kind, start, len, f0, f1, vol], t0, out) {
    const g = ac.createGain();
    const t = t0 + start;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(out);
    let src;
    if (kind === 'noise') {
      src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const f = ac.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(f0, t);
      f.frequency.exponentialRampToValueAtTime(f1, t + len);
      src.connect(f);
      f.connect(g);
    } else {
      src = ac.createOscillator();
      src.type = kind === 'tri' ? 'triangle' : kind;
      src.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) src.frequency.exponentialRampToValueAtTime(f1, t + len);
      src.connect(g);
    }
    src.start(t);
    src.stop(t + len + 0.05);
  }

  function fx(name) {
    if (!ac || !on || !FX[name]) return;
    try { FX[name].forEach(v => voice(v, ac.currentTime + 0.01, master)); } catch { /* keep playing without the sound */ }
  }

  function schedule() {
    if (!ac || !wantMusic) return;
    try {
      if (nextAt < ac.currentTime) nextAt = ac.currentTime + 0.05;   // timers stalled: skip, never bunch up
      while (nextAt < ac.currentTime + 0.6) {
        const note = TUNE[step % TUNE.length];
        if (note) voice(['sine', 0, 0.5, N[note], N[note], 0.09], nextAt, musicBus);
        if (step % 4 === 0) voice(['tri', 0, 1.1, N[BASS[(step / 4) % BASS.length | 0]], N[BASS[(step / 4) % BASS.length | 0]], 0.1], nextAt, musicBus);
        nextAt += STEP;
        step++;
      }
    } catch { /* skip a beat */ }
  }

  function startLoop() {
    if (timer || !ac) return;
    nextAt = ac.currentTime + 0.1;
    timer = setInterval(schedule, 200);
    schedule();
  }

  // Music plays on the home and fort screens only, never under a question.
  function music(want) {
    wantMusic = want && !silent;
    if (wantMusic) startLoop();
    else if (timer) { clearInterval(timer); timer = null; }
    level();
  }

  // Music level: off at once when a game starts, low under the voice.
  function level() {
    if (!ac) return;
    try { musicBus.gain.setTargetAtTime(!wantMusic ? 0 : ducked ? 0.12 : 0.5, ac.currentTime, 0.06); } catch { /* older browser */ }
  }

  // The page went to the background: stop making sound until the next tap.
  function sleep() {
    try { if (ac && ac.state === 'running') ac.suspend(); } catch { /* nothing to stop */ }
  }

  // The tune drops back while the voice is talking.
  function duck(talking) {
    ducked = talking;
    level();
  }

  function toggle() {
    on = !on;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* not saved */ }
    if (ac) master.gain.value = on ? 1 : 0;
    return on;
  }

  return { unlock, fx, music, duck, toggle, sleep, get on() { return on; } };
}
