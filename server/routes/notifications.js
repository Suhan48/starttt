const router = require('express').Router();
const auth = require('../middleware/auth');
const Notification = require('../models/Notification');
const Connection = require('../models/Connection');
const Match = require('../models/Match');
const StartupProfile = require('../models/StartupProfile');
const InvestorProfile = require('../models/InvestorProfile');
const User = require('../models/User');

// Get all notifications for logged-in user
router.get('/', auth, async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(notifications);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Unread count
router.get('/unread-count', auth, async (req, res) => {
  try {
    const count = await Notification.countDocuments({ recipient: req.user.id, read: false });
    res.json({ count });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Mark one as read
router.put('/:id/read', auth, async (req, res) => {
  try {
    await Notification.findOneAndUpdate({ _id: req.params.id, recipient: req.user.id }, { read: true });
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Mark all as read
router.put('/read-all', auth, async (req, res) => {
  try {
    await Notification.updateMany({ recipient: req.user.id, read: false }, { read: true });
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Investor acts on a high_match notification: accept (send connection) or pass
router.post('/:id/action', auth, async (req, res) => {
  try {
    const { action } = req.body; // 'accept' | 'pass'
    const notif = await Notification.findOne({ _id: req.params.id, recipient: req.user.id });
    if (!notif) return res.status(404).json({ message: 'Notification not found' });
    if (notif.type !== 'high_match' && notif.type !== 'founder_accepted')
      return res.status(400).json({ message: 'Action not valid for this notification type' });
    if (notif.actionTaken) return res.status(400).json({ message: 'Already actioned' });

    if (action === 'accept') {
      // Check not already connected
      const existing = await Connection.findOne({ investor: req.user.id, startup: notif.startupId });
      if (!existing) {
        const conn = await Connection.create({
          investor: req.user.id,
          startup: notif.startupId,
          message: '',
          matchScore: notif.meta?.matchScore || 0,
          status: 'pending',
        });
        // Mark match as interested
        await Match.findOneAndUpdate({ investor: req.user.id, startup: notif.startupId }, { status: 'interested' });

        // Notify founder
        const startup = await StartupProfile.findById(notif.startupId);
        const investorProfile = await InvestorProfile.findOne({ investor: req.user.id });
        const investorUser = await User.findById(req.user.id).select('name email');
        if (startup?.founder) {
          await Notification.create({
            recipient: startup.founder,
            type: 'investor_interested',
            title: `💼 ${investorUser.name} wants to invest in ${startup.companyName}`,
            message: `${investorUser.name} from ${investorProfile?.currentCompany || 'an investment firm'} accepted the AI match and wants to connect. Match score: ${notif.meta?.matchScore}%.`,
            connectionId: conn._id,
            startupId: startup._id,
            investorId: req.user.id,
            meta: {
              matchScore: notif.meta?.matchScore,
              investorName: investorUser.name,
              investorEmail: investorUser.email,
              currentCompany: investorProfile?.currentCompany,
              designation: investorProfile?.designation,
              bio: investorProfile?.bio,
              interestedDomains: investorProfile?.interestedDomains,
              preferredTicketSize: investorProfile?.preferredTicketSize,
              companyName: startup.companyName,
              connectionId: conn._id,
            },
          });
        }
      }
      await Notification.findByIdAndUpdate(notif._id, { actionTaken: 'accepted', read: true });
    } else if (action === 'pass') {
      await Match.findOneAndUpdate({ investor: req.user.id, startup: notif.startupId }, { status: 'passed' });
      await Notification.findByIdAndUpdate(notif._id, { actionTaken: 'passed', read: true });
    } else if (action === 'slots_sent') {
      // Just mark the founder_accepted notification as actioned so UI updates
      await Notification.findByIdAndUpdate(notif._id, { actionTaken: 'slots_sent', read: true });
    }

    res.json({ ok: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
