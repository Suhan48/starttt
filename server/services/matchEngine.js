/**
 * AI Matchmaking Engine
 * Scores each founder-investor pair based on:
 * 1. Domain alignment
 * 2. Stage preference
 * 3. Ticket size fit
 * 4. Idea quality score
 * 5. Past investment pattern similarity
 */

const Match = require('../models/Match');
const InvestorProfile = require('../models/InvestorProfile');
const StartupProfile = require('../models/StartupProfile');
const Idea = require('../models/Idea');
const User = require('../models/User');
const Notification = require('../models/Notification');

// Score weights
const WEIGHTS = {
  domain: 35,
  stage: 25,
  ticket: 20,
  idea: 15,
  pattern: 5,
};

function scoreDomain(investorDomains, startupDomain) {
  if (!investorDomains?.length || !startupDomain) return 0;
  return investorDomains.includes(startupDomain) ? 100 : 0;
}

function scoreStage(investorStages, startupStage) {
  if (!investorStages?.length || !startupStage) return 50;
  return investorStages.includes(startupStage) ? 100 : 20;
}

function scoreTicket(ticketSize, fundingAsk) {
  if (!ticketSize?.min || !ticketSize?.max || !fundingAsk) return 50;
  if (fundingAsk >= ticketSize.min && fundingAsk <= ticketSize.max) return 100;
  if (fundingAsk < ticketSize.min) return Math.round((fundingAsk / ticketSize.min) * 60);
  if (fundingAsk > ticketSize.max) return Math.round((ticketSize.max / fundingAsk) * 60);
  return 0;
}

function scoreIdea(ideaAnalysis) {
  if (!ideaAnalysis) return 50;
  const rating = parseFloat(ideaAnalysis.overallRating) || 7;
  return Math.round((rating / 10) * 100);
}

function scorePattern(pastInvestments, startupDomain) {
  if (!pastInvestments?.length || !startupDomain) return 50;
  const domainInvestments = pastInvestments.filter(p => p.domain === startupDomain);
  if (domainInvestments.length === 0) return 30;
  const successful = domainInvestments.filter(p => p.outcome === 'exited' || p.outcome === 'ipo');
  if (successful.length > 0) return 100;
  return 70;
}

function buildMatchReasons(breakdown, startup, investor) {
  const reasons = [];
  if (breakdown.domainScore === 100)
    reasons.push(`✅ ${startup.domain} matches your investment focus`);
  if (breakdown.stageScore === 100)
    reasons.push(`✅ ${startup.stage?.replace('-', ' ')} stage aligns with your preference`);
  if (breakdown.ticketScore >= 80)
    reasons.push(`✅ Funding ask ${startup.fundingAsk?.toLocaleString()} fits your ticket size`);
  if (breakdown.ideaScore >= 80)
    reasons.push(`✅ AI idea score ${(breakdown.ideaScore / 10).toFixed(1)}/10 — high quality pitch`);
  if (breakdown.patternScore === 100)
    reasons.push(`✅ You've had successful exits in ${startup.domain} before`);
  if (breakdown.domainScore < 100)
    reasons.push(`⚠️ ${startup.domain} is outside your primary focus but shows strong metrics`);
  if (breakdown.ticketScore < 60)
    reasons.push(`⚠️ Funding ask is outside your typical ticket range`);
  return reasons;
}

async function runMatchmaking(founderId) {
  const startup = await StartupProfile.findOne({ founder: founderId });
  if (!startup || !startup.isLive) return { matched: 0 };

  const idea = await Idea.findOne({ founder: founderId }).sort({ createdAt: -1 });
  const investorProfiles = await InvestorProfile.find({}).populate('investor');

  let matchCount = 0;
  const results = [];

  for (const investorProfile of investorProfiles) {
    if (!investorProfile.investor) continue;

    const domainScore = scoreDomain(investorProfile.interestedDomains, startup.domain);
    const stageScore = scoreStage(investorProfile.preferredStages, startup.stage);
    const ticketScore = scoreTicket(investorProfile.preferredTicketSize, startup.fundingAsk);
    const ideaScore = scoreIdea(idea?.analysis);
    const patternScore = scorePattern(investorProfile.pastInvestments, startup.domain);

    const breakdown = { domainScore, stageScore, ticketScore, ideaScore, patternScore };

    const totalScore = Math.round(
      (domainScore * WEIGHTS.domain +
       stageScore * WEIGHTS.stage +
       ticketScore * WEIGHTS.ticket +
       ideaScore * WEIGHTS.idea +
       patternScore * WEIGHTS.pattern) / 100
    );

    if (totalScore >= 40) {
      const reasons = buildMatchReasons(breakdown, startup, investorProfile);
      try {
        // Check if match already existed before upsert (prevents re-notifying on reseed)
        const existingMatch = await Match.findOne({ investor: investorProfile.investor._id, startup: startup._id });
        const alreadyNotified = existingMatch?.notified === true;

        const savedMatch = await Match.findOneAndUpdate(
          { investor: investorProfile.investor._id, startup: startup._id },
          {
            investor: investorProfile.investor._id,
            startup: startup._id,
            founder: founderId,
            matchScore: totalScore,
            matchReasons: reasons,
            matchBreakdown: breakdown,
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        matchCount++;
        results.push({ investor: investorProfile.investor.name, score: totalScore });

        // Fire high-match notification (>=95%) only once per investor+startup pair
        if (totalScore >= 95 && !alreadyNotified) {
          const founderUser = await User.findById(founderId).select('name email');
          const existingNotif = await Notification.findOne({
            recipient: investorProfile.investor._id,
            type: 'high_match',
            startupId: startup._id,
          });
          if (!existingNotif) {
            await Notification.create({
              recipient: investorProfile.investor._id,
              type: 'high_match',
              title: '🔥 High Match Alert — ' + startup.companyName,
              message: `AI matched you with ${startup.companyName} (${startup.domain}, ${startup.stage?.replace('-', ' ')}) at ${totalScore}% compatibility. Funding ask: $${startup.fundingAsk?.toLocaleString()}.`,
              matchId: savedMatch._id,
              startupId: startup._id,
              investorId: investorProfile.investor._id,
              meta: {
                matchScore: totalScore,
                companyName: startup.companyName,
                domain: startup.domain,
                stage: startup.stage,
                fundingAsk: startup.fundingAsk,
                equityOffered: startup.equityOffered,
                pitchDescription: startup.pitchDescription,
                founderName: founderUser?.name,
                founderEmail: founderUser?.email,
                matchReasons: reasons,
                matchBreakdown: breakdown,
              },
            });
          }
          await Match.findByIdAndUpdate(savedMatch._id, { notified: true });
        }
      } catch (e) { console.error('Match error:', e.message); }
    }
  }

  return { matched: matchCount, results };
}

async function getMatchesForInvestor(investorId) {
  const matches = await Match.find({ investor: investorId })
    .populate({ path: 'startup', populate: { path: 'founder', select: 'name email' } })
    .populate('founder', 'name email')
    .sort({ matchScore: -1 });
  return matches;
}

async function markViewed(matchId, investorId) {
  await Match.findOneAndUpdate({ _id: matchId, investor: investorId }, { status: 'viewed' });
}

async function updateMatchStatus(matchId, investorId, status) {
  return Match.findOneAndUpdate({ _id: matchId, investor: investorId }, { status }, { new: true });
}

module.exports = { runMatchmaking, getMatchesForInvestor, markViewed, updateMatchStatus };
