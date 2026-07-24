// sonicSync.js
const express = require('express');
const router = express.Router();
const { v4: uuid } = require('uuid');
const { readDB, writeDB } = require('../db/store');
const { computeMatch, buildHybridPlaylist } = require('../services/matchingService');

// POST /api/sonic-sync — run a sync between two users, store the result, return it
// body: { userIdA, userIdB }
router.post('/', (req, res) => {
  const db = readDB();
  const { userIdA, userIdB } = req.body;

  if (!userIdA || !userIdB) {
    return res.status(400).json({ error: 'userIdA and userIdB are required.' });
  }
  const userA = db.users.find(u => u.id === userIdA);
  const userB = db.users.find(u => u.id === userIdB);
  if (!userA || !userB) {
    return res.status(404).json({ error: 'One or both users were not found.' });
  }

  const { tracks, match } = buildHybridPlaylist(userIdA, userIdB, db.plays, db.tracks, 14);

  const blendRecord = {
    id: uuid(),
    userIdA,
    userIdB,
    createdAt: Date.now(),
    tasteMatch: match.tasteMatch,
    tempoOverlap: match.tempoOverlap,
    moodSync: match.moodSync,
    trackIds: tracks.map(t => ({ trackId: t.track.id, source: t.source }))
  };
  db.blends.push(blendRecord);
  writeDB(db);

  res.status(201).json({
    id: blendRecord.id,
    userA: { id: userA.id, name: userA.name },
    userB: { id: userB.id, name: userB.name },
    tasteMatch: match.tasteMatch,
    tempoOverlap: match.tempoOverlap,
    moodSync: match.moodSync,
    sharedGenres: match.sharedGenres,
    tracks: tracks.map(t => ({ ...t.track, source: t.source }))
  });
});

// GET /api/sonic-sync/history/:userId — past blends a user has been part of
router.get('/history/:userId', (req, res) => {
  const db = readDB();
  const { userId } = req.params;
  const userById = Object.fromEntries(db.users.map(u => [u.id, u]));

  const history = db.blends
    .filter(b => b.userIdA === userId || b.userIdB === userId)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(b => {
      const otherId = b.userIdA === userId ? b.userIdB : b.userIdA;
      const other = userById[otherId];
      return {
        id: b.id,
        with: other ? other.name : 'Unknown',
        tasteMatch: b.tasteMatch,
        createdAt: b.createdAt
      };
    });

  res.json(history);
});

module.exports = router;
