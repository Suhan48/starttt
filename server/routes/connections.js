const router = require('express').Router();
const auth = require('../middleware/auth');
const Connection = require('../models/Connection');
const Match = require('../models/Match');
const StartupProfile = require('../models/StartupProfile');
const InvestorProfile = require('../models/InvestorProfile');
const User = require('../models/User');
const Notification = require('../models/Notification');

// Investor sends a connection request → notify founder
router.post('/request', auth, async (req, res) => {
  try {
    if (req.user.role !== 'investor') return res.status(403).json({ message: 'Investors only' });
    const { startupId, message, matchScore } = req.body;

    const existing = await Connection.findOne({ investor: req.user.id, startup: startupId });
    if (existing) return res.status(400).json({ message: 'Connection request already sent' });

    const conn = await Connection.create({
      investor: req.user.id, startup: startupId,
      message: message || '', matchScore: matchScore || 0, status: 'pending',
    });

    await Match.findOneAndUpdate({ investor: req.user.id, startup: startupId }, { status: 'interested' });

    const startup = await StartupProfile.findById(startupId);
    const investorProfile = await InvestorProfile.findOne({ investor: req.user.id });
    const investorUser = await User.findById(req.user.id).select('name email');

    if (startup?.founder) {
      await Notification.create({
        recipient: startup.founder, type: 'investor_interested',
        title: `💼 ${investorUser.name} is interested in ${startup.companyName}`,
        message: `${investorUser.name} from ${investorProfile?.currentCompany || 'an investment firm'} wants to connect. Match score: ${matchScore}%.${message ? ` Message: "${message}"` : ''}`,
        connectionId: conn._id, startupId: startup._id, investorId: req.user.id,
        meta: {
          matchScore, investorName: investorUser.name, investorEmail: investorUser.email,
          currentCompany: investorProfile?.currentCompany, designation: investorProfile?.designation,
          bio: investorProfile?.bio, interestedDomains: investorProfile?.interestedDomains,
          preferredTicketSize: investorProfile?.preferredTicketSize, message, companyName: startup.companyName,
        },
      });
    }
    res.json(conn);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Founder accepts or rejects → if accepted, notify investor to propose slots
router.put('/:id/respond', auth, async (req, res) => {
  try {
    if (req.user.role !== 'founder') return res.status(403).json({ message: 'Founders only' });
    const { status } = req.body;
    if (!['accepted', 'rejected'].includes(status))
      return res.status(400).json({ message: 'Invalid status' });

    const startup = await StartupProfile.findOne({ founder: req.user.id });
    const conn = await Connection.findOneAndUpdate(
      { _id: req.params.id, startup: startup._id }, { status }, { new: true }
    );
    if (!conn) return res.status(404).json({ message: 'Connection not found' });

    const founderUser = await User.findById(req.user.id).select('name email');

    if (status === 'accepted') {
      await Notification.create({
        recipient: conn.investor, type: 'founder_accepted',
        title: `✅ ${startup.companyName} accepted your connection!`,
        message: `${founderUser.name} from ${startup.companyName} accepted your interest. Now propose 3 meeting time slots so they can pick one.`,
        connectionId: conn._id, startupId: startup._id, investorId: conn.investor,
        meta: {
          companyName: startup.companyName, founderName: founderUser.name,
          founderEmail: founderUser.email, connectionId: conn._id.toString(),
        },
      });
    }
    res.json(conn);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Investor proposes 3 meeting slots → notify founder to pick one
router.post('/:id/propose-slots', auth, async (req, res) => {
  try {
    if (req.user.role !== 'investor') return res.status(403).json({ message: 'Investors only' });
    const { slots } = req.body;
    if (!slots || slots.length !== 3) return res.status(400).json({ message: 'Provide exactly 3 slots' });

    const conn = await Connection.findOneAndUpdate(
      { _id: req.params.id, investor: req.user.id, status: 'accepted' },
      { status: 'slots_proposed', meetingSlots: slots.map(s => new Date(s)) },
      { new: true }
    );
    if (!conn) return res.status(404).json({ message: 'Connection not found or not in accepted state' });

    const startup = await StartupProfile.findById(conn.startup);
    const investorProfile = await InvestorProfile.findOne({ investor: req.user.id });
    const investorUser = await User.findById(req.user.id).select('name email');

    if (startup?.founder) {
      await Notification.create({
        recipient: startup.founder, type: 'meeting_slots_proposed',
        title: `📅 ${investorUser.name} proposed 3 meeting slots`,
        message: `${investorUser.name} from ${investorProfile?.currentCompany || 'an investment firm'} has proposed 3 time slots. Pick the one that works for you.`,
        connectionId: conn._id, startupId: startup._id, investorId: req.user.id,
        meta: {
          investorName: investorUser.name, investorEmail: investorUser.email,
          currentCompany: investorProfile?.currentCompany, companyName: startup.companyName,
          slots: slots, connectionId: conn._id.toString(),
        },
      });
    }
    res.json(conn);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Founder confirms one slot → notify both parties with confirmed time
router.post('/:id/confirm-slot', auth, async (req, res) => {
  try {
    if (req.user.role !== 'founder') return res.status(403).json({ message: 'Founders only' });
    const { slot } = req.body;
    if (!slot) return res.status(400).json({ message: 'Slot is required' });

    const startup = await StartupProfile.findOne({ founder: req.user.id });
    const conn = await Connection.findOneAndUpdate(
      { _id: req.params.id, startup: startup._id, status: 'slots_proposed' },
      { status: 'meeting_confirmed', confirmedSlot: new Date(slot) },
      { new: true }
    );
    if (!conn) return res.status(404).json({ message: 'Connection not found or slots not proposed' });

    const founderUser = await User.findById(req.user.id).select('name email');
    const formatted = new Date(slot).toLocaleString('en-IN', { dateStyle: 'full', timeStyle: 'short' });

    // Notify investor
    await Notification.create({
      recipient: conn.investor, type: 'meeting_confirmed',
      title: `🎉 Meeting confirmed with ${startup.companyName}!`,
      message: `${founderUser.name} confirmed the meeting for ${formatted}. Add it to your calendar!`,
      connectionId: conn._id, startupId: startup._id, investorId: conn.investor,
      meta: {
        companyName: startup.companyName, founderName: founderUser.name,
        founderEmail: founderUser.email, confirmedSlot: slot, formattedSlot: formatted,
      },
    });

    // Notify founder
    await Notification.create({
      recipient: req.user.id, type: 'meeting_confirmed',
      title: `🎉 Meeting confirmed — ${formatted}`,
      message: `Your meeting with the investor is set for ${formatted}.`,
      connectionId: conn._id, startupId: startup._id, investorId: conn.investor,
      meta: { companyName: startup.companyName, confirmedSlot: slot, formattedSlot: formatted },
    });

    res.json(conn);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Founder gets all incoming connection requests
router.get('/incoming', auth, async (req, res) => {
  try {
    if (req.user.role !== 'founder') return res.status(403).json({ message: 'Founders only' });
    const startup = await StartupProfile.findOne({ founder: req.user.id });
    if (!startup) return res.json([]);

    const connections = await Connection.find({ startup: startup._id })
      .populate('investor', 'name email').sort({ createdAt: -1 });

    const enriched = await Promise.all(connections.map(async (c) => {
      const profile = await InvestorProfile.findOne({ investor: c.investor._id });
      return {
        _id: c._id, status: c.status, message: c.message,
        matchScore: c.matchScore, createdAt: c.createdAt,
        meetingSlots: c.meetingSlots, confirmedSlot: c.confirmedSlot,
        investor: {
          _id: c.investor._id, name: c.investor.name, email: c.investor.email,
          currentCompany: profile?.currentCompany, designation: profile?.designation,
          bio: profile?.bio, linkedIn: profile?.linkedIn,
          interestedDomains: profile?.interestedDomains, preferredStages: profile?.preferredStages,
          preferredTicketSize: profile?.preferredTicketSize, pastInvestments: profile?.pastInvestments,
        },
      };
    }));
    res.json(enriched);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Pending count for founder
router.get('/pending-count', auth, async (req, res) => {
  try {
    if (req.user.role !== 'founder') return res.json({ count: 0 });
    const startup = await StartupProfile.findOne({ founder: req.user.id });
    if (!startup) return res.json({ count: 0 });
    const count = await Connection.countDocuments({ startup: startup._id, status: 'pending' });
    res.json({ count });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Investor checks their sent requests
router.get('/my-requests', auth, async (req, res) => {
  try {
    if (req.user.role !== 'investor') return res.status(403).json({ message: 'Investors only' });
    const connections = await Connection.find({ investor: req.user.id })
      .populate({ path: 'startup', populate: { path: 'founder', select: 'name email' } })
      .sort({ createdAt: -1 });
    res.json(connections);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
