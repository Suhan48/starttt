require('dotenv').config();
const mongoose = require('mongoose');
const N = require('./models/Notification');

mongoose.connect(process.env.MONGO_URI).then(async () => {
  const all = await N.find({ type: 'high_match' }).sort({ createdAt: 1 });
  const seen = new Set();
  const toDelete = [];
  for (const n of all) {
    const key = n.recipient.toString() + '_' + (n.startupId?.toString() || '');
    if (seen.has(key)) {
      toDelete.push(n._id);
    } else {
      seen.add(key);
    }
  }
  if (toDelete.length > 0) {
    await N.deleteMany({ _id: { $in: toDelete } });
    console.log('Removed', toDelete.length, 'duplicate notifications');
  } else {
    console.log('No duplicates found');
  }
  const remaining = await N.countDocuments({});
  console.log('Total notifications remaining:', remaining);
  mongoose.disconnect();
});
