const mongoose = require('mongoose');
require('dotenv').config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/zen_journal';

async function connectDB() {
  try {
    const conn = await mongoose.connect(MONGO_URI);
    console.log(`Successfully connected to MongoDB: ${conn.connection.host}`);
    return true;
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    console.error('Please verify that MongoDB service is running and MONGO_URI is correct.');
    return false;
  }
}

module.exports = {
  connectDB,
  mongoose
};
