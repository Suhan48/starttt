require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Notification = require('./models/Notification');
const Connection = require('./models/Connection');
const Match = require('./models/Match');
const { runMatchmaking } = require('./services/matchEngine');

async function main() {
  await mongoose.connect(process.env.MONGO_URI);

  // Reset everything so the cycle starts fresh
  await Notification.deleteMany({});
  await Connection.deleteMany({});
  await Match.updateMany({}, { status: 'new', notified: false });
  console.log('🔄 Reset: notifications, connections cleared — starting fresh cycle\n');

  const founders = await User.find({ role: 'founder' });
  for (const f of founders) {
    const result = await runMatchmaking(f._id);
    console.log(`✅ ${f.name}: matched with ${result.matched} investors`);
    if (result.results?.length) {
      result.results.forEach(r => console.log(`   → ${r.investor}: ${r.score}%`));
    }
  }
  console.log('\nDone!');
  await mongoose.disconnect();
}
main().catch(console.error);
