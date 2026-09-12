require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDb = require('./db');
const menusRouter = require('./routes/menus.routes');

const app = express();

app.use(cors({ origin: (process.env.CORS_ORIGIN || 'http://localhost:4200').split(',') }));
app.use(express.json());

app.use('/api/menus', menusRouter);

// Boot-sanity endpoint — always 200 regardless of DB state.
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', dbConnected: mongoose.connection.readyState === 1 });
});

// Kick off the DB connection but don't block server startup on it.
connectDb();

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`The Golden Caterers API listening on port ${PORT}`);
});
