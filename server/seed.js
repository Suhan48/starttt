require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const InvestorProfile = require('./models/InvestorProfile');
const StartupProfile = require('./models/StartupProfile');
const Idea = require('./models/Idea');
const Match = require('./models/Match');

// Upsert a user — keeps same _id on re-runs so sessions stay valid
async function upsertUser(email, name, role, hash) {
  return User.findOneAndUpdate(
    { email },
    { $set: { name, role, password: hash } },
    { upsert: true, new: true }
  );
}

const makeAnalysis = (rating, innovation, market, feasibility, similarity) => ({
  overallRating: rating, innovationScore: innovation, marketScore: market,
  feasibilityScore: feasibility, similarityScore: similarity,
  competitorComparison: [
    { name: 'Your Idea', innovation, market, feasibility, funding: 0 },
    { name: 'Competitor A', innovation: innovation - 12, market: market - 8, feasibility: feasibility - 10, funding: 34000000 },
    { name: 'Competitor B', innovation: innovation - 20, market: market - 12, feasibility: feasibility - 15, funding: 7000000 },
  ],
  marketTrends: [
    { year: '2020', deals: 900 }, { year: '2021', deals: 1500 },
    { year: '2022', deals: 2200 }, { year: '2023', deals: 3100 },
    { year: '2024', deals: 4300 }, { year: '2025', deals: 5900 },
  ],
  swot: {
    strengths: ['Strong founder-market fit', 'Proprietary technology', 'Early customer traction'],
    weaknesses: ['Limited brand awareness', 'Dependency on key partnerships'],
    opportunities: ['Large underserved market', 'Government policy tailwinds'],
    threats: ['Well-funded competitors', 'Regulatory uncertainty'],
  },
  keyHighlights: [
    { text: 'Large addressable market', type: 'positive' },
    { text: 'Strong early traction', type: 'positive' },
    { text: 'Regulatory compliance needed', type: 'warning' },
  ],
  featuresToAdd: [{ feature: 'AI-powered onboarding', priority: 'High', impact: 'Reduces drop-off 60%' }],
  featuresToRemove: [{ feature: 'Manual processes', reason: 'Automation increases efficiency 3x' }],
  newTechnologies: ['GPT-4 integration', 'Edge computing', 'Blockchain'],
  existingCompanies: [],
});

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const hash = await bcrypt.hash('demo1234', 10);

  // ── UPSERT 10 FOUNDERS (same _id preserved on re-runs) ───────
  const f0 = await upsertUser('arjun@pb.com',     'Arjun Mehta',    'founder', hash);
  const f1 = await upsertUser('priya@pb.com',     'Priya Sharma',   'founder', hash);
  const f2 = await upsertUser('sneha@pb.com',     'Sneha Patel',    'founder', hash);
  const f3 = await upsertUser('vikram@pb.com',    'Vikram Singh',   'founder', hash);
  const f4 = await upsertUser('ananya@pb.com',    'Ananya Reddy',   'founder', hash);
  const f5 = await upsertUser('rohit@pb.com',     'Rohit Joshi',    'founder', hash);
  const f6 = await upsertUser('kavya@pb.com',     'Kavya Nair',     'founder', hash);
  const f7 = await upsertUser('nikhil@pb.com',    'Nikhil Gupta',   'founder', hash);
  const f8 = await upsertUser('divya@pb.com',     'Divya Krishnan', 'founder', hash);
  const f9 = await upsertUser('siddharth@pb.com', 'Siddharth Rao',  'founder', hash);
  const founders = [f0,f1,f2,f3,f4,f5,f6,f7,f8,f9];
  console.log('✅ 10 founders upserted');

  // ── UPSERT STARTUP PROFILES ───────────────────────────────────
  const startupData = [
    { email: 'arjun@pb.com',     fId: f0._id, companyName: 'GreenGrid Energy',       reg: 'U40100MH2022PTC001', country: 'India', director: 'Arjun Mehta',    govtId: 'L40100MH2022PLC001', website: 'https://greengrid.energy',  domain: 'CleanTech',    stage: 'early-traction', ask: 750000,  equity: 12, val: 6250000,  existing: [{name:'Blume Ventures',amount:200000,type:'Venture Capital'},{name:'Ratan Tata',amount:50000,type:'Angel Investor'}],   pitch: 'Peer-to-peer solar energy marketplace for tier-2 Indian cities using IoT smart meters and blockchain. Live in Pune, Nagpur, Nashik with 1,200 users and ₹18L monthly GMV growing 38% MoM.' },
    { email: 'priya@pb.com',     fId: f1._id, companyName: 'NeuralPay Technologies', reg: 'U72900KA2021PTC002', country: 'India', director: 'Priya Sharma',   govtId: 'L72900KA2021PLC002', website: 'https://neuralpay.io',       domain: 'FinTech',      stage: 'growth',         ask: 1500000, equity: 10, val: 15000000, existing: [{name:'Sequoia Scout',amount:500000,type:'Venture Capital'},{name:'Y Combinator',amount:125000,type:'Venture Capital'}], pitch: 'AI-powered payment infrastructure reducing failures by 67% and detecting fraud in real-time. 45,000 transactions/day across India, Indonesia, Nigeria. $180K ARR growing 40% MoM.' },
    { email: 'sneha@pb.com',     fId: f2._id, companyName: 'LearnLoop EdTech',        reg: 'U80300DL2020PTC003', country: 'India', director: 'Sneha Patel',    govtId: 'L80300DL2020PLC003', website: 'https://learnloop.in',       domain: 'EdTech',       stage: 'growth',         ask: 1200000, equity: 10, val: 12000000, existing: [{name:'Kalaari Capital',amount:300000,type:'Venture Capital'}],                                                                    pitch: 'Adaptive learning platform using spaced repetition AI. 50,000 active students, 85% course completion rate vs industry avg 15%. Partnered with 120 schools across India.' },
    { email: 'vikram@pb.com',    fId: f3._id, companyName: 'FarmSense AgriTech',      reg: 'U01100PB2021PTC004', country: 'India', director: 'Vikram Singh',   govtId: 'L01100PB2021PLC004', website: 'https://farmsense.ag',       domain: 'AgriTech',     stage: 'early-traction', ask: 600000,  equity: 15, val: 4000000,  existing: [{name:'Omnivore Partners',amount:150000,type:'Venture Capital'}],                                                                  pitch: 'IoT soil sensors + AI crop advisory for smallholder farmers. Deployed on 8,000 acres across Punjab and Haryana. Reduces water usage by 35% and increases yield by 22%.' },
    { email: 'ananya@pb.com',    fId: f4._id, companyName: 'MediScan HealthTech',     reg: 'U85110TN2022PTC005', country: 'India', director: 'Ananya Reddy',   govtId: 'L85110TN2022PLC005', website: 'https://mediscan.health',    domain: 'HealthTech',   stage: 'mvp',            ask: 900000,  equity: 14, val: 6400000,  existing: [{name:'Accel India',amount:200000,type:'Venture Capital'}],                                                                       pitch: 'AI-powered portable diagnostic device detecting 12 diseases from a single blood drop in 90 seconds. Targeting 600M rural Indians. Pilot in 45 PHCs with 94.2% accuracy.' },
    { email: 'rohit@pb.com',     fId: f5._id, companyName: 'LogiChain Logistics',     reg: 'U63090MH2020PTC006', country: 'India', director: 'Rohit Joshi',    govtId: 'L63090MH2020PLC006', website: 'https://logichain.in',       domain: 'Logistics',    stage: 'early-traction', ask: 800000,  equity: 11, val: 7200000,  existing: [{name:'Matrix Partners',amount:250000,type:'Venture Capital'}],                                                                   pitch: 'Blockchain-based supply chain visibility for FMCG and pharma. Real-time tracking of 2M+ SKUs. Reduces counterfeit products by 89%. Clients include Dabur, Cipla and Marico.' },
    { email: 'kavya@pb.com',     fId: f6._id, companyName: 'CyberShield Security',    reg: 'U72200KA2021PTC007', country: 'India', director: 'Kavya Nair',     govtId: 'L72200KA2021PLC007', website: 'https://cybershield.io',     domain: 'Cybersecurity', stage: 'mvp',            ask: 500000,  equity: 13, val: 3800000,  existing: [],                                                                                                                                pitch: 'AI-powered cybersecurity for Indian SMEs. Detects threats in <200ms. 3x cheaper than enterprise solutions. 180 paying customers, $45K MRR. SOC2 certified.' },
    { email: 'nikhil@pb.com',    fId: f7._id, companyName: 'SpaceVision Technologies',reg: 'U73100KA2022PTC008', country: 'India', director: 'Nikhil Gupta',   govtId: 'L73100KA2022PLC008', website: 'https://spacevision.tech',   domain: 'SpaceTech',    stage: 'mvp',            ask: 2000000, equity: 15, val: 13300000, existing: [{name:'ISRO iHub',amount:500000,type:'Government Grant'}],                                                                    pitch: 'AI satellite imagery analytics for agriculture, urban planning and disaster management. Processing 10TB daily. Government contracts worth ₹8Cr. Partnered with ISRO and ESA.' },
    { email: 'divya@pb.com',     fId: f8._id, companyName: 'FoodieBot FoodTech',      reg: 'U15490MH2021PTC009', country: 'India', director: 'Divya Krishnan', govtId: 'L15490MH2021PLC009', website: 'https://foodiebot.in',       domain: 'FoodTech',     stage: 'early-traction', ask: 700000,  equity: 12, val: 5800000,  existing: [{name:'Lightspeed India',amount:180000,type:'Venture Capital'}],                                                                  pitch: 'AI OS for dark kitchens optimizing menu, pricing and inventory in real-time. 35% reduction in food waste, 28% increase in margins. 85 dark kitchens onboarded.' },
    { email: 'siddharth@pb.com', fId: f9._id, companyName: 'LegalEase LegalTech',     reg: 'U74140DL2022PTC010', country: 'India', director: 'Siddharth Rao',  govtId: 'L74140DL2022PLC010', website: 'https://legalease.in',       domain: 'LegalTech',    stage: 'early-traction', ask: 550000,  equity: 11, val: 5000000,  existing: [{name:'Stellaris VP',amount:120000,type:'Venture Capital'}],                                                                     pitch: 'AI contract review reducing legal costs by 80%. Reviews 100-page contracts in 4 minutes. 220 law firms and 45 corporates as clients. $62K MRR growing 32% MoM.' },
  ];

  for (const s of startupData) {
    await StartupProfile.findOneAndUpdate(
      { founder: s.fId },
      { $set: { founder: s.fId, companyName: s.companyName, registrationNumber: s.reg, registrationCountry: s.country, directorName: s.director, govtIdType: 'CIN', govtIdNumber: s.govtId, isGovtVerified: true, website: s.website, domain: s.domain, stage: s.stage, fundingAsk: s.ask, equityOffered: s.equity, valuation: s.val, existingInvestors: s.existing, pitchDescription: s.pitch, isLive: true } },
      { upsert: true }
    );
  }
  console.log('✅ 10 startup profiles upserted');

  // ── UPSERT IDEAS ──────────────────────────────────────────────
  const ideaData = [
    { fId: f0._id, title: 'Decentralized Solar Marketplace',  desc: 'P2P solar energy trading for tier-2 Indian cities',          r:'8.4', i:88, m:82, f:74, s:62 },
    { fId: f1._id, title: 'AI Payment Infrastructure',        desc: 'ML-powered payment API reducing failures for emerging markets', r:'8.7', i:91, m:89, f:82, s:71 },
    { fId: f2._id, title: 'Adaptive AI Learning Platform',    desc: 'Spaced repetition AI with 85% course completion rate',         r:'8.1', i:84, m:79, f:80, s:68 },
    { fId: f3._id, title: 'Precision Farming IoT Platform',   desc: 'IoT soil sensors + AI crop advisory for smallholder farmers',  r:'7.9', i:82, m:76, f:71, s:58 },
    { fId: f4._id, title: 'AI Rural Diagnostics Device',      desc: 'Portable AI device detecting 12 diseases in 90 seconds',      r:'8.6', i:92, m:85, f:72, s:55 },
    { fId: f5._id, title: 'Blockchain Supply Chain Platform', desc: 'Real-time blockchain tracking reducing counterfeits 89%',      r:'7.8', i:80, m:77, f:75, s:64 },
    { fId: f6._id, title: 'AI Cybersecurity for SMEs',        desc: 'AI threat detection 3x cheaper than enterprise solutions',     r:'7.6', i:83, m:74, f:78, s:60 },
    { fId: f7._id, title: 'Satellite Imagery AI Analytics',   desc: 'AI processing 10TB satellite data daily',                     r:'8.3', i:90, m:80, f:68, s:52 },
    { fId: f8._id, title: 'AI Dark Kitchen Operating System', desc: 'AI OS reducing food waste 35% and increasing margins 28%',    r:'7.7', i:81, m:78, f:76, s:66 },
    { fId: f9._id, title: 'AI Contract Intelligence Platform',desc: 'AI reviewing 100-page contracts in 4 minutes',                r:'8.0', i:86, m:78, f:82, s:67 },
  ];

  for (const d of ideaData) {
    await Idea.findOneAndUpdate(
      { founder: d.fId },
      { $set: { founder: d.fId, title: d.title, description: d.desc, analysis: makeAnalysis(d.r, d.i, d.m, d.f, d.s) } },
      { upsert: true }
    );
  }
  console.log('✅ 10 ideas upserted');

  // ── UPSERT 10 INVESTORS ───────────────────────────────────────
  const i0 = await upsertUser('rajan@pb.com',   'Rajan Kapoor',   'investor', hash);
  const i1 = await upsertUser('meera@pb.com',   'Meera Nair',     'investor', hash);
  const i2 = await upsertUser('aditya@pb.com',  'Aditya Birla',   'investor', hash);
  const i3 = await upsertUser('pooja@pb.com',   'Pooja Iyer',     'investor', hash);
  const i4 = await upsertUser('kiran@pb.com',   'Kiran Mazumdar', 'investor', hash);
  const i5 = await upsertUser('suresh@pb.com',  'Suresh Narain',  'investor', hash);
  const i6 = await upsertUser('nandini@pb.com', 'Nandini Shah',   'investor', hash);
  const i7 = await upsertUser('rahul@pb.com',   'Rahul Bhatia',   'investor', hash);
  const i8 = await upsertUser('lakshmi@pb.com', 'Lakshmi Prasad', 'investor', hash);
  const i9 = await upsertUser('amit@pb.com',    'Amit Agarwal',   'investor', hash);
  console.log('✅ 10 investors upserted');

  // ── UPSERT INVESTOR PROFILES ──────────────────────────────────
  const investorProfiles = [
    { iId: i0._id, company: 'Sequoia Capital India', desig: 'Principal',        bio: 'Early-stage investor in FinTech, CleanTech and AI/ML. 14 investments, 3 exits, 1 IPO. Thesis: back founders solving real problems for the next billion users.', li: 'https://linkedin.com/in/rajankapoor',  total: 4200000, domains: ['FinTech','CleanTech','AI/ML','SaaS'],                    stages: ['mvp','early-traction','growth'],          tMin: 100000, tMax: 1000000,
      past: [{companyName:'Razorpay',domain:'FinTech',amount:250000,year:2016,outcome:'ipo',returnMultiple:42},{companyName:'Ola Electric',domain:'CleanTech',amount:500000,year:2018,outcome:'active',returnMultiple:8},{companyName:'ClearTax',domain:'FinTech',amount:200000,year:2015,outcome:'exited',returnMultiple:18}],
      recent: [{companyName:'Solarify',domain:'CleanTech',amount:400000,year:2024,stage:'early-traction'},{companyName:'DataSift AI',domain:'AI/ML',amount:500000,year:2025,stage:'growth'}] },
    { iId: i1._id, company: 'Blume Ventures',         desig: 'Partner',          bio: 'Deep-tech and sustainability investor. 10 years in VC. Focus on climate tech, health tech and developer tools. Mentor at IIT Bombay E-Cell.',                   li: 'https://linkedin.com/in/meeranair',    total: 6800000, domains: ['CleanTech','HealthTech','AgriTech','Web3/Crypto'],       stages: ['idea','mvp','early-traction'],            tMin: 50000,  tMax: 750000,
      past: [{companyName:'Niramai Health',domain:'HealthTech',amount:400000,year:2017,outcome:'active',returnMultiple:9},{companyName:'Polygon',domain:'Web3/Crypto',amount:100000,year:2019,outcome:'ipo',returnMultiple:850},{companyName:'Stellapps',domain:'AgriTech',amount:300000,year:2016,outcome:'exited',returnMultiple:14}],
      recent: [{companyName:'GreenGrid Energy',domain:'CleanTech',amount:200000,year:2024,stage:'early-traction'},{companyName:'BioSense',domain:'HealthTech',amount:350000,year:2025,stage:'mvp'}] },
    { iId: i2._id, company: 'Accel India',             desig: 'Managing Director',bio: 'Consumer internet and SaaS investor. $2B+ deployed across 80+ companies. Led investments in Flipkart, Swiggy, BrowserStack.',                                   li: 'https://linkedin.com/in/adityabirla',  total: 12000000,domains: ['SaaS','E-Commerce','FoodTech','Logistics'],              stages: ['early-traction','growth','scaling'],      tMin: 500000, tMax: 5000000,
      past: [{companyName:'Swiggy',domain:'FoodTech',amount:1000000,year:2015,outcome:'ipo',returnMultiple:35},{companyName:'BrowserStack',domain:'SaaS',amount:500000,year:2014,outcome:'active',returnMultiple:22},{companyName:'Zendesk India',domain:'SaaS',amount:300000,year:2016,outcome:'exited',returnMultiple:12}],
      recent: [{companyName:'LogiChain',domain:'Logistics',amount:800000,year:2024,stage:'early-traction'},{companyName:'FoodieBot',domain:'FoodTech',amount:600000,year:2025,stage:'growth'}] },
    { iId: i3._id, company: 'Kalaari Capital',         desig: 'Partner',          bio: 'EdTech and consumer tech investor. Former product manager at Google. Passionate about education access and skill development for Bharat.',                        li: 'https://linkedin.com/in/poojaiyer',    total: 3500000, domains: ['EdTech','HRTech','SaaS','Gaming'],                       stages: ['mvp','early-traction','growth'],          tMin: 100000, tMax: 800000,
      past: [{companyName:'Unacademy',domain:'EdTech',amount:300000,year:2017,outcome:'active',returnMultiple:15},{companyName:'Skillenza',domain:'HRTech',amount:150000,year:2018,outcome:'exited',returnMultiple:6},{companyName:'Classplus',domain:'EdTech',amount:200000,year:2019,outcome:'active',returnMultiple:8}],
      recent: [{companyName:'LearnLoop',domain:'EdTech',amount:400000,year:2024,stage:'growth'},{companyName:'SkillBridge',domain:'HRTech',amount:250000,year:2025,stage:'early-traction'}] },
    { iId: i4._id, company: 'Biocon Ventures',         desig: 'Founder & Chairman',bio: 'BioTech and HealthTech pioneer. Built Biocon from scratch to $1B company. Now investing in next-gen biotech, diagnostics and precision medicine.',              li: 'https://linkedin.com/in/kiranmazumdar',total: 8500000, domains: ['BioTech','HealthTech','AgriTech','CleanTech'],             stages: ['idea','mvp','early-traction'],            tMin: 200000, tMax: 2000000,
      past: [{companyName:'Strand Life Sciences',domain:'BioTech',amount:500000,year:2014,outcome:'exited',returnMultiple:11},{companyName:'Niramai',domain:'HealthTech',amount:300000,year:2018,outcome:'active',returnMultiple:7},{companyName:'Pandorum Technologies',domain:'BioTech',amount:400000,year:2019,outcome:'active',returnMultiple:4}],
      recent: [{companyName:'MediScan',domain:'HealthTech',amount:500000,year:2024,stage:'mvp'},{companyName:'GenomicsAI',domain:'BioTech',amount:700000,year:2025,stage:'early-traction'}] },
    { iId: i5._id, company: 'Matrix Partners India',   desig: 'General Partner',  bio: 'B2B SaaS and enterprise software investor. 15 years in venture. Portfolio includes Ola, Practo, Dailyhunt. Strong network in US and India enterprise markets.',  li: 'https://linkedin.com/in/sureshnarain',  total: 9200000, domains: ['SaaS','Cybersecurity','LegalTech','FinTech'],             stages: ['early-traction','growth','scaling'],      tMin: 300000, tMax: 3000000,
      past: [{companyName:'Practo',domain:'HealthTech',amount:600000,year:2013,outcome:'active',returnMultiple:18},{companyName:'Ola',domain:'Logistics',amount:800000,year:2012,outcome:'ipo',returnMultiple:28},{companyName:'Dailyhunt',domain:'SaaS',amount:400000,year:2015,outcome:'active',returnMultiple:9}],
      recent: [{companyName:'CyberShield',domain:'Cybersecurity',amount:500000,year:2024,stage:'mvp'},{companyName:'LegalEase',domain:'LegalTech',amount:400000,year:2025,stage:'early-traction'}] },
    { iId: i6._id, company: 'Nexus Venture Partners',  desig: 'Partner',          bio: 'SpaceTech and deep-tech investor. Former ISRO scientist. Passionate about India becoming a space superpower. Also investing in AI/ML and robotics.',             li: 'https://linkedin.com/in/nandinishah',  total: 5600000, domains: ['SpaceTech','AI/ML','Cybersecurity','CleanTech'],          stages: ['mvp','early-traction','growth'],          tMin: 200000, tMax: 2000000,
      past: [{companyName:'Pixxel',domain:'SpaceTech',amount:400000,year:2020,outcome:'active',returnMultiple:6},{companyName:'Agnikul Cosmos',domain:'SpaceTech',amount:500000,year:2019,outcome:'active',returnMultiple:8},{companyName:'SkyServe',domain:'SpaceTech',amount:300000,year:2021,outcome:'active',returnMultiple:4}],
      recent: [{companyName:'SpaceVision',domain:'SpaceTech',amount:600000,year:2024,stage:'mvp'},{companyName:'RoboticsMind',domain:'AI/ML',amount:450000,year:2025,stage:'early-traction'}] },
    { iId: i7._id, company: 'IndigoBlue Capital',      desig: 'Founding Partner',  bio: 'Consumer and marketplace investor. Built and sold two e-commerce companies. Now backing the next generation of Indian consumer brands and marketplaces.',        li: 'https://linkedin.com/in/rahulbhatia',  total: 4800000, domains: ['E-Commerce','FoodTech','Gaming','Web3/Crypto'],           stages: ['early-traction','growth'],               tMin: 150000, tMax: 1500000,
      past: [{companyName:'Meesho',domain:'E-Commerce',amount:300000,year:2016,outcome:'active',returnMultiple:25},{companyName:'DreamXI',domain:'Gaming',amount:200000,year:2017,outcome:'ipo',returnMultiple:40},{companyName:'Bombay Shaving',domain:'E-Commerce',amount:150000,year:2018,outcome:'active',returnMultiple:7}],
      recent: [{companyName:'FoodieBot',domain:'FoodTech',amount:350000,year:2024,stage:'early-traction'},{companyName:'GameFi India',domain:'Gaming',amount:400000,year:2025,stage:'mvp'}] },
    { iId: i8._id, company: 'Omnivore Partners',       desig: 'Managing Partner',  bio: 'Dedicated AgriTech and FoodTech investor. Only VC in India exclusively focused on food and agriculture. Portfolio of 25+ companies transforming India\'s food system.', li: 'https://linkedin.com/in/lakshmiprasad', total: 7200000, domains: ['AgriTech','FoodTech','CleanTech','HealthTech'],          stages: ['idea','mvp','early-traction','growth'],   tMin: 100000, tMax: 1000000,
      past: [{companyName:'Stellapps',domain:'AgriTech',amount:400000,year:2015,outcome:'exited',returnMultiple:12},{companyName:'Ninjacart',domain:'AgriTech',amount:600000,year:2016,outcome:'active',returnMultiple:15},{companyName:'DeHaat',domain:'AgriTech',amount:500000,year:2018,outcome:'active',returnMultiple:9}],
      recent: [{companyName:'FarmSense',domain:'AgriTech',amount:300000,year:2024,stage:'early-traction'},{companyName:'ColdChainAI',domain:'Logistics',amount:400000,year:2025,stage:'mvp'}] },
    { iId: i9._id, company: 'Lightspeed India',        desig: 'Partner',           bio: 'Fintech and crypto investor. Former Goldman Sachs. Thesis: financial inclusion through technology. Invested in 20+ fintech companies across India and Southeast Asia.', li: 'https://linkedin.com/in/amitagarwal',  total: 11000000,domains: ['FinTech','Web3/Crypto','SaaS','InsurTech'],              stages: ['mvp','early-traction','growth','scaling'], tMin: 250000, tMax: 5000000,
      past: [{companyName:'CRED',domain:'FinTech',amount:500000,year:2018,outcome:'active',returnMultiple:20},{companyName:'Jupiter Money',domain:'FinTech',amount:400000,year:2019,outcome:'active',returnMultiple:8},{companyName:'Coinswitch',domain:'Web3/Crypto',amount:300000,year:2020,outcome:'active',returnMultiple:15}],
      recent: [{companyName:'NeuralPay',domain:'FinTech',amount:700000,year:2024,stage:'growth'},{companyName:'InsureBot',domain:'FinTech',amount:450000,year:2025,stage:'early-traction'}] },
  ];

  for (const p of investorProfiles) {
    await InvestorProfile.findOneAndUpdate(
      { investor: p.iId },
      { $set: { investor: p.iId, currentCompany: p.company, designation: p.desig, bio: p.bio, linkedIn: p.li, totalInvested: p.total, interestedDomains: p.domains, preferredStages: p.stages, preferredTicketSize: { min: p.tMin, max: p.tMax }, pastInvestments: p.past, recentInvestments: p.recent } },
      { upsert: true }
    );
  }
  console.log('✅ 10 investor profiles upserted');

  // ── RUN AI MATCHMAKING ────────────────────────────────────────
  const { runMatchmaking } = require('./services/matchEngine');
  await Match.deleteMany({});
  console.log('\n🤖 Running AI matchmaking...');
  for (const f of founders) {
    const result = await runMatchmaking(f._id);
    console.log(`   ${f.name}: ${result.matched} matches`);
  }
  console.log('✅ Matchmaking complete');

  console.log('\n✅ ALL 20 DATASETS SEEDED (upserted — sessions stay valid)\n');
  console.log('══════════════════════════════════════════════════');
  console.log('FOUNDER ACCOUNTS (password: demo1234)');
  console.log('  arjun@pb.com     → GreenGrid Energy (CleanTech)');
  console.log('  priya@pb.com     → NeuralPay Technologies (FinTech)');
  console.log('  sneha@pb.com     → LearnLoop EdTech (EdTech)');
  console.log('  vikram@pb.com    → FarmSense AgriTech (AgriTech)');
  console.log('  ananya@pb.com    → MediScan HealthTech (HealthTech)');
  console.log('  rohit@pb.com     → LogiChain Logistics (Logistics)');
  console.log('  kavya@pb.com     → CyberShield Security (Cybersecurity)');
  console.log('  nikhil@pb.com    → SpaceVision Technologies (SpaceTech)');
  console.log('  divya@pb.com     → FoodieBot FoodTech (FoodTech)');
  console.log('  siddharth@pb.com → LegalEase LegalTech (LegalTech)');
  console.log('INVESTOR ACCOUNTS (password: demo1234)');
  console.log('  rajan@pb.com    → Sequoia Capital India (FinTech, CleanTech)');
  console.log('  meera@pb.com    → Blume Ventures (CleanTech, HealthTech)');
  console.log('  aditya@pb.com   → Accel India (SaaS, FoodTech)');
  console.log('  pooja@pb.com    → Kalaari Capital (EdTech, HRTech)');
  console.log('  kiran@pb.com    → Biocon Ventures (BioTech, HealthTech)');
  console.log('  suresh@pb.com   → Matrix Partners (SaaS, Cybersecurity)');
  console.log('  nandini@pb.com  → Nexus Venture Partners (SpaceTech, AI/ML)');
  console.log('  rahul@pb.com    → IndigoBlue Capital (E-Commerce, FoodTech)');
  console.log('  lakshmi@pb.com  → Omnivore Partners (AgriTech, FoodTech)');
  console.log('  amit@pb.com     → Lightspeed India (FinTech, Web3)');
  console.log('══════════════════════════════════════════════════\n');

  await mongoose.disconnect();
}

seed().catch(err => { console.error(err); process.exit(1); });
