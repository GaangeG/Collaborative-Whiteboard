const mongoose = require('mongoose');

const collaboratorSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    username: { type: String, required: true },
    email: { type: String, default: '' },
    role: { type: String, default: 'editor' },
    addedAt: { type: String, default: () => new Date().toISOString() },
  },
  { _id: false }
);

const boardSchema = new mongoose.Schema(
  {
    boardId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      default: 'Yeni Çalışma Tahtası',
    },
    ownerId: {
      type: String,
      default: null,
      index: true,
    },
    ownerName: {
      type: String,
      default: 'Misafir',
    },
    collaboratorsDetails: {
      type: [collaboratorSchema],
      default: [],
    },
    background: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        type: 'grid',
        bgColor: '#f8fafc',
        patternColor: '#cbd5e1',
      },
    },
    elements: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    comments: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    chatMessages: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    createdAt: {
      type: String,
      default: () => new Date().toISOString(),
    },
    updatedAt: {
      type: String,
      default: () => new Date().toISOString(),
    },
  },
  {
    versionKey: false,
  }
);

module.exports = mongoose.models.Board || mongoose.model('Board', boardSchema);
