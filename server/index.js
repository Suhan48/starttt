require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/ideas', require('./routes/ideas'));
app.use('/api/startup', require('./routes/startup'));
app.use('/api/investor', require('./routes/investor'));
app.use('/api/matches', require('./routes/matches'));
app.use('/api/agent', require('./routes/agent'));
app.use('/api/connections', require('./routes/connections'));
app.use('/api/notifications', require('./routes/notifications'));

app.get('/api/health', (_, res) => res.json({ status: 'ok' }));

mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('MongoDB connected');

    const Notification = require('./models/Notification');
    const Connection = require('./models/Connection');
    const Match = require('./models/Match');
    const StartupProfile = require('./models/StartupProfile');
    const User = require('./models/User');
    const { runMatchmaking } = require('./services/matchEngine');

    // Wipe notification phase on every restart
    await Notification.deleteMany({});
    await Connection.deleteMany({});
    await Match.updateMany({}, { status: 'new', notified: false });
    console.log('🔄 Notification phase reset');

    // Re-run AI matchmaking for all live founders
    const profiles = await StartupProfile.find({ isLive: true });
    for (const p of profiles) {
      await runMatchmaking(p.founder).catch(() => {});
    }
    console.log(`✅ Matchmaking done for ${profiles.length} live startups`);

    app.listen(process.env.PORT, () => console.log(`Server running on port ${process.env.PORT}`));
  })
  .catch((err) => console.error('DB connection error:', err));
