// moodDj.js
// AI Mood Flow DJ endpoint: ranks and filters tracks based on energy, valence, and target BPM.

const express = require('express');
const router = express.Router();
const { readDB } = require('../db/store');

router.post('/', (req, res) => {
  const db = readDB();
  const tracks = db.tracks || [];

  const {
    energy = 0.6,    // 0.0 - 1.0 (Chill vs Hype)
    valence = 0.5,   // 0.0 - 1.0 (Melancholic vs Uplifting)
    targetBpm = 110, // target BPM
    genre = 'all',
    limit = 12
  } = req.body;

  const reqEnergy = Math.max(0, Math.min(1, parseFloat(energy)));
  const reqValence = Math.max(0, Math.min(1, parseFloat(valence)));
  const reqBpm = Math.max(50, Math.min(200, parseFloat(targetBpm)));

  let filtered = tracks;
  if (genre && genre.toLowerCase() !== 'all') {
    filtered = tracks.filter(t => t.genre.toLowerCase() === genre.toLowerCase());
    if (filtered.length === 0) filtered = tracks; // fallback to all if genre has few tracks
  }

  // Calculate multidimensional mood distance score (lower is closer match)
  const scored = filtered.map(t => {
    const tEnergy = t.energy != null ? t.energy : 0.5;
    const tValence = t.valence != null ? t.valence : 0.5;
    const tBpm = t.bpm || 100;

    const energyDiff = Math.abs(tEnergy - reqEnergy);
    const valenceDiff = Math.abs(tValence - reqValence);
    const bpmDiff = Math.abs(tBpm - reqBpm) / 100; // normalize bpm diff

    const distance = (energyDiff * 0.45) + (valenceDiff * 0.40) + (bpmDiff * 0.15);
    const matchPercentage = Math.max(10, Math.round((1 - Math.min(1, distance)) * 100));

    return {
      ...t,
      moodDistance: distance,
      matchPercentage
    };
  });

  // Sort by closest distance match
  scored.sort((a, b) => a.moodDistance - b.moodDistance);

  const playlist = scored.slice(0, limit);

  // Return generated set metadata
  res.json({
    moodSettings: { energy: reqEnergy, valence: reqValence, targetBpm: reqBpm, genre },
    count: playlist.length,
    tracks: playlist
  });
});

router.get('/', (req, res) => {
  const energy = req.query.energy || 0.6;
  const valence = req.query.valence || 0.5;
  const targetBpm = req.query.bpm || 110;
  const genre = req.query.genre || 'all';

  const db = readDB();
  const tracks = db.tracks || [];

  const reqEnergy = Math.max(0, Math.min(1, parseFloat(energy)));
  const reqValence = Math.max(0, Math.min(1, parseFloat(valence)));
  const reqBpm = Math.max(50, Math.min(200, parseFloat(targetBpm)));

  const scored = tracks.map(t => {
    const tEnergy = t.energy != null ? t.energy : 0.5;
    const tValence = t.valence != null ? t.valence : 0.5;
    const tBpm = t.bpm || 100;
    const distance = (Math.abs(tEnergy - reqEnergy) * 0.45) + (Math.abs(tValence - reqValence) * 0.40) + (Math.abs(tBpm - reqBpm)/100 * 0.15);
    return { ...t, moodDistance: distance, matchPercentage: Math.max(10, Math.round((1 - Math.min(1, distance)) * 100)) };
  }).sort((a, b) => a.moodDistance - b.moodDistance);

  res.json({ moodSettings: { energy: reqEnergy, valence: reqValence, targetBpm: reqBpm, genre }, count: 12, tracks: scored.slice(0, 12) });
});

module.exports = router;
