// Writes audio/texts.json (device-voice fallback text) and audio/manifest.json
// (ids that have a recorded mp3).
import fs from 'node:fs';
import { CLIPS } from './clips.mjs';

fs.mkdirSync('audio', { recursive: true });
fs.writeFileSync('audio/texts.json', JSON.stringify(Object.fromEntries(CLIPS.map(c => [c.id, c.text]))));
const have = new Set(fs.readdirSync('audio').filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4)));
const manifest = CLIPS.map(c => c.id).filter(id => have.has(id));
fs.writeFileSync('audio/manifest.json', JSON.stringify(manifest));
const chars = CLIPS.reduce((n, c) => n + c.text.length, 0);
console.log(`${CLIPS.length} clips, ${chars} characters, ${manifest.length} recorded`);
