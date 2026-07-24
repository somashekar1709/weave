// playlists.js
const express = require('express');
const router = express.Router();
const { v4: uuid } = require('uuid');
const { readDB, writeDB } = require('../db/store');

function hydratePlaylist(playlist, db) {
  const trackById = Object.fromEntries(db.tracks.map(t => [t.id, t]));
  return {
    ...playlist,
    tracks: playlist.trackIds.map(id => trackById[id]).filter(Boolean)
  };
}

// GET /api/playlists?ownerId=...
router.get('/', (req, res) => {
  const db = readDB();
  let playlists = db.playlists;
  if (req.query.ownerId) {
    playlists = playlists.filter(p => p.ownerId === req.query.ownerId);
  }
  res.json(playlists.map(p => hydratePlaylist(p, db)));
});

// GET /api/playlists/:id
router.get('/:id', (req, res) => {
  const db = readDB();
  const playlist = db.playlists.find(p => p.id === req.params.id);
  if (!playlist) return res.status(404).json({ error: 'Playlist not found.' });
  res.json(hydratePlaylist(playlist, db));
});

// POST /api/playlists — create a new playlist
// body: { ownerId, name, trackIds: [] }
router.post('/', (req, res) => {
  const db = readDB();
  const { ownerId, name, trackIds = [] } = req.body;
  if (!ownerId || !name) return res.status(400).json({ error: 'ownerId and name are required.' });

  const playlist = { id: uuid(), ownerId, name, type: 'user', trackIds };
  db.playlists.push(playlist);
  writeDB(db);
  res.status(201).json(hydratePlaylist(playlist, db));
});

module.exports = router;
