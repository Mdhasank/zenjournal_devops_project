const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { connectDB } = require('./db');
const Entry = require('./models/Entry');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// 1. GET /api/entries - Get journal entries (with optional pagination, search, sorting, mood, tags, and date range filters)
app.get('/api/entries', async (req, res) => {
  try {
    const { mood, tag, search, startDate, endDate, page, limit, sort } = req.query;

    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const parsedLimit = Math.max(1, parseInt(limit, 10) || 5);
    const offset = (parsedPage - 1) * parsedLimit;

    const filter = {};

    if (mood) {
      filter.mood = mood;
    }

    if (tag) {
      filter.tags = { $regex: tag, $options: 'i' };
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } }
      ];
    }

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = startDate;
      if (endDate) filter.date.$lte = endDate;
    }

    let sortOptions = { date: -1, _id: -1 }; // default
    if (sort) {
      switch (sort) {
        case 'date_asc':
          sortOptions = { date: 1, _id: 1 };
          break;
        case 'date_desc':
          sortOptions = { date: -1, _id: -1 };
          break;
        case 'title_asc':
          sortOptions = { title: 1, _id: 1 };
          break;
        case 'title_desc':
          sortOptions = { title: -1, _id: -1 };
          break;
        case 'mood_asc':
          sortOptions = { mood: 1, _id: 1 };
          break;
        case 'mood_desc':
          sortOptions = { mood: -1, _id: -1 };
          break;
      }
    }

    // 1. Get total count
    const total = await Entry.countDocuments(filter);

    // 2. Get paginated entries
    const entries = await Entry.find(filter)
      .sort(sortOptions)
      .skip(offset)
      .limit(parsedLimit);

    const totalPages = Math.ceil(total / parsedLimit) || 1;

    res.json({
      entries,
      pagination: {
        total,
        page: parsedPage,
        limit: parsedLimit,
        totalPages
      }
    });
  } catch (error) {
    console.error('Error fetching entries:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 2. GET /api/entries/stats - Get mood summary statistics
app.get('/api/entries/stats', async (req, res) => {
  try {
    // Mood counts using aggregation
    const moodCountsRaw = await Entry.aggregate([
      { $group: { _id: '$mood', count: { $sum: 1 } } }
    ]);

    // Total entries
    const total = await Entry.countDocuments();

    // Get distinct dates to calculate streak (ordered descending)
    const dateRows = await Entry.distinct('date');
    dateRows.sort((a, b) => new Date(b) - new Date(a));

    // Calculate streak
    let streak = 0;
    if (dateRows.length > 0) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const latestLogDate = new Date(dateRows[0]);
      latestLogDate.setHours(0, 0, 0, 0);

      // Diff in days between today and latest entry
      const diffTime = Math.abs(today - latestLogDate);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      // If the user logged today or yesterday, start calculating streak
      if (diffDays <= 1) {
        streak = 1;
        let prevDate = latestLogDate;

        for (let i = 1; i < dateRows.length; i++) {
          const currentDate = new Date(dateRows[i]);
          currentDate.setHours(0, 0, 0, 0);

          const dayDiff = (prevDate - currentDate) / (1000 * 60 * 60 * 24);
          if (dayDiff === 1) {
            streak++;
            prevDate = currentDate;
          } else if (dayDiff > 1) {
            break; // Streak broken
          }
        }
      }
    }

    // Format mood counts as an object
    const moods = { excited: 0, happy: 0, neutral: 0, sad: 0, angry: 0 };
    moodCountsRaw.forEach(item => {
      if (moods.hasOwnProperty(item._id)) {
        moods[item._id] = item.count;
      }
    });

    res.json({
      total,
      streak,
      moods
    });
  } catch (error) {
    console.error('Error fetching statistics:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 3. POST /api/entries - Add a new entry
app.post('/api/entries', async (req, res) => {
  const { date, title, content, mood, tags } = req.body;

  if (!date || !title || !content || !mood) {
    return res.status(400).json({ error: 'Date, title, content, and mood are required.' });
  }

  try {
    const cleanTags = tags ? tags.split(',').map(t => t.trim()).filter(t => t.length > 0).join(',') : '';

    const newEntry = await Entry.create({
      date,
      title,
      content,
      mood,
      tags: cleanTags
    });

    res.status(201).json(newEntry);
  } catch (error) {
    console.error('Error creating entry:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 4. PUT /api/entries/:id - Update an entry
app.put('/api/entries/:id', async (req, res) => {
  const { id } = req.params;
  const { date, title, content, mood, tags } = req.body;

  if (!date || !title || !content || !mood) {
    return res.status(400).json({ error: 'Date, title, content, and mood are required.' });
  }

  try {
    const cleanTags = tags ? tags.split(',').map(t => t.trim()).filter(t => t.length > 0).join(',') : '';

    const updatedEntry = await Entry.findByIdAndUpdate(
      id,
      { date, title, content, mood, tags: cleanTags },
      { new: true, runValidators: true }
    );

    if (!updatedEntry) {
      return res.status(404).json({ error: 'Journal entry not found.' });
    }

    res.json(updatedEntry);
  } catch (error) {
    console.error('Error updating entry:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 5. DELETE /api/entries/:id - Delete an entry
app.delete('/api/entries/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const deletedEntry = await Entry.findByIdAndDelete(id);

    if (!deletedEntry) {
      return res.status(404).json({ error: 'Journal entry not found.' });
    }

    res.json({ message: 'Journal entry successfully deleted.', id });
  } catch (error) {
    console.error('Error deleting entry:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Start server
app.listen(PORT, async () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  await connectDB();
});
