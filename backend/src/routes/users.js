// users.js
const express = require('express');
const router = express.Router();
const { readDB } = require('../db/store');

// GET /api/users — list all users (for the demo "log in as" picker)
router.get('/', (req, res) => {
  const db = readDB();
  res.json(db.users.map(u => ({ id: u.id, name: u.name, email: u.email })));
});

// GET /api/users/:id — single user profile
router.get('/:id', (req, res) => {
  const db = readDB();
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ id: user.id, name: user.name, email: user.email });
});

// GET /api/users/:id/friends — friends list with basic profile info
router.get('/:id/friends', (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const friendIds = db.friendships
    .filter(f => f.userIdA === id || f.userIdB === id)
    .map(f => (f.userIdA === id ? f.userIdB : f.userIdA));
  const friends = db.users.filter(u => friendIds.includes(u.id));
  res.json(friends.map(u => ({ id: u.id, name: u.name })));
});

module.exports = router;
