// tracks.js
const express = require('express');
const router = express.Router();
const { v4: uuid } = require('uuid');
const { readDB, writeDB } = require('../db/store');

// GET /api/tracks — full catalog, optional ?genre= filter
router.get('/', (req, res) => {
  const db = readDB();
  let tracks = db.tracks;
  if (req.query.genre) {
    tracks = tracks.filter(t => t.genre.toLowerCase() === req.query.genre.toLowerCase());
  }
  res.json(tracks);
});

// GET /api/tracks/:id
router.get('/:id', (req, res) => {
  const db = readDB();
  const track = db.tracks.find(t => t.id === req.params.id);
  if (!track) return res.status(404).json({ error: 'Track not found.' });
  res.json(track);
});

// POST /api/tracks/:id/play — log a play event (this is the data Sonic Sync learns from)
// body: { userId, msPlayed, completed }
router.post('/:id/play', (req, res) => {
  const db = readDB();
  const track = db.tracks.find(t => t.id === req.params.id);
  if (!track) return res.status(404).json({ error: 'Track not found.' });

  const { userId, msPlayed = 0, completed = false } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId is required.' });

  const play = {
    id: uuid(),
    userId,
    trackId: track.id,
    playedAt: Date.now(),
    msPlayed,
    completed: !!completed
  };
  db.plays.push(play);
  writeDB(db);
  res.status(201).json(play);
});

// POST /api/tracks/:id/like — toggle a like for a user
// body: { userId }
router.post('/:id/like', (req, res) => {
  const db = readDB();
  const track = db.tracks.find(t => t.id === req.params.id);
  if (!track) return res.status(404).json({ error: 'Track not found.' });

  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId is required.' });

  const existing = db.likes.find(l => l.userId === userId && l.trackId === track.id);
  if (existing) {
    db.likes = db.likes.filter(l => l.id !== existing.id);
    writeDB(db);
    return res.json({ liked: false });
  }
  db.likes.push({ id: uuid(), userId, trackId: track.id, likedAt: Date.now() });
  writeDB(db);
  res.json({ liked: true });
});

// POST /api/tracks/:id/upload-audio — upload real MP3 file directly for a track
// body: { fileName, base64Data }
const fs = require('fs');
const path = require('path');
router.post('/:id/upload-audio', (req, res) => {
  const db = readDB();
  const track = db.tracks.find(t => t.id === req.params.id);
  if (!track) return res.status(404).json({ error: 'Track not found.' });

  const { fileName, base64Data } = req.body;
  if (!base64Data) return res.status(400).json({ error: 'base64Data is required.' });

  try {
    const cleanFileName = (fileName || `${track.id}.mp3`).replace(/[^a-zA-Z0-9_.-]/g, '_');
    const audioDir = path.join(__dirname, '..', '..', 'public-audio');
    if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });

    const filePath = path.join(audioDir, cleanFileName);
    const buffer = Buffer.from(base64Data.replace(/^data:audio\/\w+;base64,/, ''), 'base64');

    fs.writeFileSync(filePath, buffer);

    track.audioUrl = `/audio/${cleanFileName}`;
    writeDB(db);

    console.log(`Uploaded custom MP3 for "${track.title}" -> /audio/${cleanFileName}`);
    res.json({ success: true, audioUrl: track.audioUrl, track });
  } catch (err) {
    console.error('Failed to save uploaded audio file:', err);
    res.status(500).json({ error: 'Failed to save audio file.' });
  }
});

module.exports = router;
