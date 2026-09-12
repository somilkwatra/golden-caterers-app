const mongoose = require('mongoose');

/**
 * Connects to MongoDB using MONGODB_URI from the environment. Deliberately never
 * throws or exits the process — if the URI is missing or the connection fails, it
 * logs a clear warning and resolves anyway so the rest of the API (including the
 * health endpoint) keeps working. Routes that need the DB check
 * mongoose.connection.readyState themselves and respond 503 until this succeeds.
 */
async function connectDb() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.warn('MongoDB not connected — set MONGODB_URI in backend/.env. API will respond with 503 until then.');
    return;
  }

  try {
    await mongoose.connect(uri);
    console.log('MongoDB connected.');
  } catch (err) {
    console.warn('MongoDB not connected — set MONGODB_URI in backend/.env. API will respond with 503 until then.');
    console.warn(`  (connection error: ${err.message})`);
  }
}

module.exports = connectDb;
