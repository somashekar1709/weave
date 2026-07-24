// linkAudio.js
// Scans backend/public-audio/ for audio files you've dropped in, and
// interactively/automatically assigns them to tracks in the database that
// currently have no audioUrl — so you don't have to hand-edit JSON.
//
// Run with: npm run link-audio

const fs = require('fs');
const path = require('path');
const { readDB, writeDB } = require('./store');

const AUDIO_DIR = path.join(__dirname, '..', '..', 'public-audio');
const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a'];

function run() {
  if (!fs.existsSync(AUDIO_DIR)) {
    console.log(`No public-audio folder found at ${AUDIO_DIR}`);
    return;
  }

  const files = fs.readdirSync(AUDIO_DIR).filter(f =>
    AUDIO_EXTENSIONS.includes(path.extname(f).toLowerCase())
  );

  if (!files.length) {
    console.log('No audio files found in backend/public-audio/.');
    console.log('Drop some .mp3/.wav/.ogg files there first, then run this again.');
    return;
  }

  const db = readDB();
  const unassigned = db.tracks.filter(t => !t.audioUrl);

  if (!unassigned.length) {
    console.log('Every track already has an audioUrl assigned. Nothing to do.');
    console.log('To reassign, clear audioUrl on a track in src/db/data/weave.json first.');
    return;
  }

  const count = unassigned.length;
  for (let i = 0; i < count; i++) {
    const file = files[i % files.length];
    unassigned[i].audioUrl = `/audio/${file}`;
    console.log(`Linked "${unassigned[i].title}" by ${unassigned[i].artist}  ->  /audio/${file}`);
  }

  writeDB(db);

  console.log(`\nDone. Linked ${count} track(s) to real audio files.`);
}

run();
