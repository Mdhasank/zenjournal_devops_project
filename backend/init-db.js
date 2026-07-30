const mongoose = require('mongoose');
require('dotenv').config();
const Entry = require('./models/Entry');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/zen_journal';

const seedEntries = [
  {
    date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 2 days ago
    title: 'A Productive Day of Coding',
    content: 'Spent the day building a three-tier web application using React, Node.js, and MongoDB. It feels great to see all the pieces connect smoothly! Coding flows naturally when the architectural boundaries are clear.',
    mood: 'excited',
    tags: 'coding,learning,achievement'
  },
  {
    date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // Yesterday
    title: 'Calming Nature Walk',
    content: 'Took a long walk in the local park today. The weather was breezy and cool. It was a nice break from the screens and let me clear my head. Mental clarity is just as important as writing code.',
    mood: 'happy',
    tags: 'health,mindfulness,nature'
  },
  {
    date: new Date().toISOString().split('T')[0], // Today
    title: 'Planning Next Projects',
    content: 'Reflecting on what to build next. Feeling a bit tired but neutral. Just planning tasks and sketching layout ideas. Looking forward to testing out new animations.',
    mood: 'neutral',
    tags: 'planning,organization'
  }
];

async function initializeDatabase() {
  try {
    console.log('Connecting to MongoDB server...');
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB.');

    const count = await Entry.countDocuments();
    if (count === 0) {
      console.log('Collection is empty. Seeding sample entries...');
      await Entry.insertMany(seedEntries);
      console.log('Successfully seeded database with sample entries!');
    } else {
      console.log(`Database already contains ${count} entries. Skipping seeding.`);
    }

    console.log('\nDatabase initialization completed successfully!');
  } catch (error) {
    console.error('\nDatabase initialization failed:');
    console.error(error.message);
    console.log('\nPlease make sure:');
    console.log('1. Your MongoDB service is running.');
    console.log('2. The MONGO_URI in backend/.env is correct.');
  } finally {
    await mongoose.disconnect();
    console.log('MongoDB connection closed.');
  }
}

initializeDatabase();
