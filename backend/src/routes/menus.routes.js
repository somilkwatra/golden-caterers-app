const express = require('express');
const mongoose = require('mongoose');
const Menu = require('../models/Menu');

const router = express.Router();

/**
 * Every route needs a live DB connection. Until MONGODB_URI is set (and reachable),
 * mongoose.connection.readyState will not be 1 — respond with a clean JSON 503 instead
 * of letting a query throw / hang, since "no DB yet" is the expected state right now.
 */
router.use((req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      error: 'Database not connected. Set MONGODB_URI in backend/.env and restart the server.'
    });
  }
  next();
});

// POST / — create a menu.
router.post('/', async (req, res, next) => {
  try {
    const { customerName, venue, programStartDate } = req.body || {};
    if (!customerName || !venue || !programStartDate) {
      return res.status(400).json({ error: 'customerName, venue and programStartDate are required.' });
    }

    const menu = await Menu.create(req.body);
    res.status(201).json(menu);
  } catch (err) {
    next(err);
  }
});

// GET / — list all menus, newest first.
router.get('/', async (req, res, next) => {
  try {
    const menus = await Menu.find().sort('-createdAt');
    res.status(200).json(menus);
  } catch (err) {
    next(err);
  }
});

// GET /:id — single menu by id.
router.get('/:id', async (req, res, next) => {
  try {
    const menu = await Menu.findById(req.params.id);
    if (!menu) {
      return res.status(404).json({ error: 'Menu not found.' });
    }
    res.status(200).json(menu);
  } catch (err) {
    next(err);
  }
});

// DELETE /:id — delete a menu by id.
router.delete('/:id', async (req, res, next) => {
  try {
    const menu = await Menu.findByIdAndDelete(req.params.id);
    if (!menu) {
      return res.status(404).json({ error: 'Menu not found.' });
    }
    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
