const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: {
    type: String,
    enum: [
      'high_match', 'investor_interested', 'founder_accepted',
      'meeting_slots_proposed', 'meeting_confirmed', 'investor_passed',
    ],
    required: true,
  },
  title: { type: String, required: true },
  message: { type: String, required: true },
  read: { type: Boolean, default: false },
  matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match' },
  connectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Connection' },
  startupId: { type: mongoose.Schema.Types.ObjectId, ref: 'StartupProfile' },
  investorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  actionTaken: { type: String, enum: ['accepted', 'passed', 'slots_sent', 'slot_confirmed'], default: null },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Notification', notificationSchema);
