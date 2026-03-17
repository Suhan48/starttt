const mongoose = require('mongoose');

const connectionSchema = new mongoose.Schema({
  investor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startup: { type: mongoose.Schema.Types.ObjectId, ref: 'StartupProfile', required: true },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected', 'slots_proposed', 'meeting_confirmed'],
    default: 'pending',
  },
  message: { type: String },
  matchScore: { type: Number },
  meetingSlots: [{ type: Date }],
  confirmedSlot: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Connection', connectionSchema);
