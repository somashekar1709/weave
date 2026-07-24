// store.js
// A small, dependency-free JSON-file datastore.
// Good enough for a real working prototype; swap for Postgres later
// without changing any route code, since all access goes through this module.

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'weave.json');

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(emptySchema(), null, 2));
  }
}

function emptySchema() {
  return {
    users: [],          // { id, name, email, passwordHash, createdAt }
    tracks: [],          // { id, title, artist, album, genre, durationSec, bpm, energy, valence, audioUrl, artEmoji, artGradient }
    playlists: [],       // { id, ownerId, name, type, trackIds: [] }
    plays: [],           // { id, userId, trackId, playedAt, msPlayed, completed }
    likes: [],           // { id, userId, trackId, likedAt }
    friendships: [],     // { id, userIdA, userIdB, since }
    blends: []           // { id, userIdA, userIdB, createdAt, tasteMatch, tempoOverlap, moodSync, trackIds: [{trackId, source}] }
  };
}

function readDB() {
  ensureDataFile();
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  try {
    return JSON.parse(raw);
  } catch (e) {
    // Corrupt file safety net: back it up and start fresh rather than crash the server
    fs.writeFileSync(DATA_FILE + '.corrupt-' + Date.now(), raw);
    const fresh = emptySchema();
    writeDB(fresh);
    return fresh;
  }
}

function writeDB(data) {
  ensureDataFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

module.exports = { readDB, writeDB, emptySchema, DATA_FILE };
