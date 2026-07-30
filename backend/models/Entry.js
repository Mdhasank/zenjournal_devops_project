const mongoose = require('mongoose');

const entrySchema = new mongoose.Schema({
  date: {
    type: String,
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  content: {
    type: String,
    required: true
  },
  mood: {
    type: String,
    required: true,
    enum: ['excited', 'happy', 'neutral', 'sad', 'angry'],
    index: true
  },
  tags: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Map _id to id in JSON output for frontend compatibility
entrySchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    return ret;
  }
});

entrySchema.set('toObject', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    return ret;
  }
});

const Entry = mongoose.model('Entry', entrySchema);

module.exports = Entry;
