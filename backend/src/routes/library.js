// library.js
const express = require('express');
const router = express.Router();
const { readDB } = require('../db/store');

// GET /api/library/:userId — saved playlists + liked tracks for the Library view
router.get('/:userId', (req, res) => {
  const db = readDB();
  const { userId } = req.params;
  const trackById = Object.fromEntries(db.tracks.map(t => [t.id, t]));

  const playlists = db.playlists.filter(p => p.ownerId === userId);
  const likedTrackIds = db.likes.filter(l => l.userId === userId).map(l => l.trackId);
  const likedTracks = likedTrackIds.map(id => trackById[id]).filter(Boolean);

  res.json({
    playlists: playlists.map(p => ({ ...p, tracks: p.trackIds.map(id => trackById[id]).filter(Boolean) })),
    likedTracks
  });
});

// GET /api/library/:userId/recent — recently played, deduped, most recent first
router.get('/:userId/recent', (req, res) => {
  const db = readDB();
  const { userId } = req.params;
  const trackById = Object.fromEntries(db.tracks.map(t => [t.id, t]));

  const userPlays = db.plays
    .filter(p => p.userId === userId)
    .sort((a, b) => b.playedAt - a.playedAt);

  const seen = new Set();
  const recent = [];
  for (const play of userPlays) {
    if (seen.has(play.trackId)) continue;
    seen.add(play.trackId);
    const track = trackById[play.trackId];
    if (track) recent.push(track);
    if (recent.length >= 12) break;
  }
  res.json(recent);
});

// GET /api/library/:userId/top-genres — used to drive "Made for you" style sections
router.get('/:userId/top-genres', (req, res) => {
  const db = readDB();
  const { userId } = req.params;
  const trackById = Object.fromEntries(db.tracks.map(t => [t.id, t]));

  const counts = {};
  for (const play of db.plays.filter(p => p.userId === userId)) {
    const track = trackById[play.trackId];
    if (!track) continue;
    counts[track.genre] = (counts[track.genre] || 0) + 1;
  }
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([genre]) => genre);
  res.json(sorted);
});

module.exports = router;
