/* Smart Gram Panchayat - API logic (server side).
   All data lives in data/db.json on the server, so every user shares the same data.
   Passwords are stored as scrypt hashes; login tokens are HMAC-signed and expire. */
'use strict';
const fs = require('fs'), path_ = require('path'), crypto = require('crypto');
const DATA_DIR = process.env.DATA_DIR || path_.join(__dirname, 'data');
const DB_FILE = path_.join(DATA_DIR, 'db.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

// ---- password hashing + tokens
const hashPw = pw => { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(String(pw), salt, 32).toString('hex'); };
const checkPw = (pw, stored) => { if (!stored || !stored.includes(':')) return false; const [salt, h] = stored.split(':'); const a = Buffer.from(h, 'hex'), b = crypto.scryptSync(String(pw), salt, 32); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const SECRET_FILE = path_.join(DATA_DIR, '.secret');
const SECRET = process.env.GP_SECRET || (fs.existsSync(SECRET_FILE) ? fs.readFileSync(SECRET_FILE, 'utf8') : (() => { const k = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(SECRET_FILE, k, { mode: 0o600 }); return k; })());
const sign = uid => { const exp = Date.now() + 7 * 864e5, p = uid + '.' + exp; return p + '.' + crypto.createHmac('sha256', SECRET).update(p).digest('hex'); };
const verifyToken = t => { const m = /^(\d+)\.(\d+)\.([0-9a-f]{64})$/.exec(t || ''); if (!m) return null; const good = crypto.createHmac('sha256', SECRET).update(m[1] + '.' + m[2]).digest('hex'); if (!crypto.timingSafeEqual(Buffer.from(good), Buffer.from(m[3])) || +m[2] < Date.now()) return null; return +m[1]; };


  const CENTER = [18.9, 73.9];
  const iso = (d = 0) => new Date(Date.now() + d * 864e5).toISOString();
  const day = (d = 0) => iso(d).slice(0, 10);

  function seed() {
    return {
      seq: 100,
      users: [
        { id: 1, name: 'सौ. सुनीता जाधव', email: 'sarpanch@gp.in', password: 'sarpanch123', mobile: '9800000001', role: 'SARPANCH' },
        { id: 2, name: 'श्री. विजय शिंदे', email: 'gramsevak@gp.in', password: 'gramsevak123', mobile: '9800000003', role: 'GRAMSEVAK' },
        { id: 3, name: 'श्री. अनिल पवार', email: 'staff@gp.in', password: 'staff123', mobile: '9800000004', role: 'STAFF' },
        { id: 4, name: 'रामचंद्र पाटील', email: 'citizen@gp.in', password: 'citizen123', mobile: '9800000002', address: 'मुख्य रस्ता', role: 'CITIZEN' }
      ],
      notices: [
        { id: 1, title: 'नळ पाणीपुरवठा वेळ बदल', type: 'WATER', body: 'उद्यापासून पाणीपुरवठा सकाळी ६ ते ८ व संध्याकाळी ५ ते ६ या वेळेत राहील.', createdAt: iso(-1) },
        { id: 2, title: 'ग्रामपंचायत भरती — शिपाई पद', type: 'JOB', body: 'इच्छुकांनी १५ दिवसांत ग्रामपंचायत कार्यालयात अर्ज करावेत.', createdAt: iso(-3) },
        { id: 3, title: 'कचरा संकलन — ओला/सुका वेगळा करा', type: 'GARBAGE', body: 'घंटागाडी रोज सकाळी ७ वाजता येईल. ओला व सुका कचरा वेगळा द्यावा.', createdAt: iso(-5) },
        { id: 4, title: 'अतिवृष्टी इशारा', type: 'EMERGENCY', body: 'पुढील दोन दिवस जोरदार पावसाची शक्यता. ओढ्याजवळ जाऊ नये. आपत्कालीन क्रमांक: 112', createdAt: iso(-6) },
        { id: 5, title: 'ग्रामदैवत यात्रा उत्सव', type: 'DEVSTHAN', body: 'यात्रा उत्सवानिमित्त मंदिर परिसरात स्वच्छता मोहीम राबवली जाईल.', createdAt: iso(-9) }
      ],
      schemes: [
        { id: 1, name: 'प्रधानमंत्री आवास योजना (ग्रामीण)', category: 'Housing', description: 'बेघर व कच्च्या घरातील कुटुंबांना पक्के घर बांधण्यासाठी अनुदान.', eligibility: 'बेघर / कच्चे घर, BPL यादीत नाव', benefits: '₹1,20,000 पर्यंत अनुदान', documents: 'आधार, रेशन कार्ड, ७/१२ उतारा, बँक पासबुक' },
        { id: 2, name: 'पीएम किसान सन्मान निधी', category: 'Agriculture', description: 'अल्प व अत्यल्प भूधारक शेतकऱ्यांना थेट आर्थिक मदत.', eligibility: '२ हेक्टरपर्यंत जमीन असलेले शेतकरी', benefits: '₹6,000 प्रतिवर्ष (३ हप्ते)', documents: 'आधार, ७/१२, ८-अ उतारा, बँक पासबुक' },
        { id: 3, name: 'मनरेगा रोजगार हमी', category: 'Employment', description: 'ग्रामीण कुटुंबांना वर्षातून १०० दिवस रोजगाराची हमी.', eligibility: 'ग्रामीण भागातील प्रौढ सदस्य', benefits: 'किमान मजुरी दराने रोजगार', documents: 'जॉब कार्ड, आधार, बँक पासबुक' },
        { id: 4, name: 'स्वच्छ भारत मिशन — शौचालय अनुदान', category: 'Sanitation', description: 'वैयक्तिक शौचालय बांधकामासाठी अनुदान.', eligibility: 'शौचालय नसलेले कुटुंब', benefits: '₹12,000 अनुदान', documents: 'आधार, रेशन कार्ड, फोटो' }
      ],
      gramsabha: [
        { id: 1, meetingDate: day(-60), venue: 'ग्रामपंचायत सभागृह', agenda: 'पाणी योजना, रस्ता दुरुस्ती, अंदाजपत्रक मंजुरी', minutes: 'गावातील पाणीपुरवठा सुधारणा व रस्ता दुरुस्तीवर सविस्तर चर्चा झाली.', resolutions: 'रस्ता दुरुस्तीसाठी ₹3,50,000 मंजूर. नवीन बोअरवेल घेण्यास मान्यता.' },
        { id: 2, meetingDate: day(25), venue: 'ग्रामपंचायत सभागृह', agenda: 'विकासकामांचा आढावा, घरकुल लाभार्थी निवड, स्वच्छता मोहीम', minutes: '', resolutions: '' }
      ],
      works: [
        { id: 1, name: 'मुख्य रस्ता काँक्रीटीकरण', description: 'बाजार चौक ते शाळा रस्ता सिमेंट काँक्रीट', location: 'बाजार चौक', latitude: 18.9012, longitude: 73.9021, budget: 350000, spent: 210000, progress: 60, status: 'ONGOING', startDate: day(-70), endDate: day(30) },
        { id: 2, name: 'नवीन पाणी साठवण टाकी', description: '५०,००० लिटर क्षमतेची उंच टाकी', location: 'गावठाण टेकडी', latitude: 18.8976, longitude: 73.8955, budget: 600000, spent: 120000, progress: 25, status: 'ONGOING', startDate: day(-30), endDate: day(90) },
        { id: 3, name: 'सौर पथदिवे बसवणे', description: 'गावात ४० सौर पथदिवे', location: 'संपूर्ण गाव', latitude: 18.9047, longitude: 73.9068, budget: 280000, spent: 280000, progress: 100, status: 'COMPLETED', startDate: day(-150), endDate: day(-40) },
        { id: 4, name: 'अंगणवाडी इमारत दुरुस्ती', description: 'छप्पर व रंगकाम', location: 'अंगणवाडी केंद्र', latitude: 18.8995, longitude: 73.9102, budget: 150000, spent: 0, progress: 0, status: 'PLANNED', startDate: day(15), endDate: day(75) }
      ],
      expenses: [
        { id: 1, workId: 1, description: 'सिमेंट व खडी', amount: 120000, expenseDate: day(-45), flagged: false },
        { id: 2, workId: 1, description: 'मजुरी', amount: 90000, expenseDate: day(-20), flagged: false },
        { id: 3, workId: 2, description: 'खोदकाम व पाया', amount: 120000, expenseDate: day(-12), flagged: false },
        { id: 4, workId: 3, description: 'सौर दिवे खरेदी', amount: 280000, expenseDate: day(-100), flagged: false }
      ],
      updates: [
        { id: 1, workId: 1, progress: 60, remarks: 'पहिल्या ५०० मीटरचे काँक्रीटीकरण पूर्ण.', updateDate: day(-4), latitude: 18.9012, longitude: 73.9021 },
        { id: 2, workId: 2, progress: 25, remarks: 'पायाचे काम पूर्ण, स्तंभ उभारणी सुरू.', updateDate: day(-6) }
      ],
      complaints: [
        { id: 1, userId: 4, citizenName: 'रामचंद्र पाटील', title: 'नळाला पाणी येत नाही', description: 'तीन दिवसांपासून नळाला पाणी येत नाही, तातडीने पाणीपुरवठा सुरू करावा.', locationText: 'शाळेजवळ', category: 'Water', priority: 'High', status: 'IN_PROGRESS', assignedTo: 'पाणीपुरवठा विभाग', remarks: 'पाईपलाईन तपासणी सुरू', createdAt: iso(-3), latitude: 18.9031, longitude: 73.9012 },
        { id: 2, userId: 4, citizenName: 'रामचंद्र पाटील', title: 'रस्त्यावर खड्डे', description: 'बाजार चौकाजवळ रस्त्यावर मोठे खड्डे पडले आहेत.', locationText: 'बाजार चौक', category: 'Road', priority: 'Medium', status: 'SUBMITTED', createdAt: iso(-1), latitude: 18.8987, longitude: 73.9043 }
      ],
      applications: [],
      certificates: [{ id: 1, userId: 4, citizenName: 'रामचंद्र पाटील', certificateType: 'Residence', purpose: 'शाळा प्रवेशासाठी', appliedAt: iso(-8), status: 'APPROVED', remarks: 'दाखला तयार आहे' }],
      taxes: [
        { id: 1, userId: 4, citizenName: 'रामचंद्र पाटील', taxType: 'PROPERTY', taxYear: '2026-27', amount: 2400, paid: false },
        { id: 2, userId: 4, citizenName: 'रामचंद्र पाटील', taxType: 'WATER', taxYear: '2026-27', amount: 600, paid: false },
        { id: 3, userId: 4, citizenName: 'रामचंद्र पाटील', taxType: 'PROPERTY', taxYear: '2025-26', amount: 2200, paid: true, paidOn: iso(-200) }
      ],
      notifications: [{ id: 1, userId: 4, message: 'तुमची तक्रार #1 "नळाला पाणी येत नाही" प्रक्रियेत आहे.', type: 'COMPLAINT', seen: false, createdAt: iso(-1) }]
    };
  }

  let db = null;
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch (e) { db = null; }
  if (!db) db = seed();
  db.users.forEach(u => { if (u.password) { u.passHash = hashPw(u.password); delete u.password; } });   // never keep plain passwords
  const save = () => { const tmp = DB_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db)); fs.renameSync(tmp, DB_FILE); };
  save();
  const id = () => ++db.seq;
  const fail = (m, status = 400) => { const e = new Error(m); e.status = status; throw e; };
  const clone = o => JSON.parse(JSON.stringify(o));

  // simple "AI": keyword based classification for complaints
  const CATS = [
    ['Water', /पाणी|नळ|पाईप|बोअर|टँकर|water|tap|pipe/i], ['Road', /रस्ता|रस्त्य|खड्ड|पूल|road|pothole|bridge/i],
    ['Electricity', /वीज|लाईट|दिवा|पथदिवे|खांब|electric|light|power/i], ['Garbage', /कचरा|घाण|स्वच्छता|garbage|waste|dirt/i],
    ['Drainage', /गटार|नाला|सांडपाणी|drain|sewage/i], ['Health', /दवाखाना|आरोग्य|रोग|डेंगू|health|hospital/i]
  ];
  const classify = t => (CATS.find(c => c[1].test(t)) || ['General'])[0];
  const priorityOf = t => /तातडी|त्वरित|अपघात|आग|पूर|धोका|urgent|danger|accident|emergency|तीन दिवस|आठवड/i.test(t) ? 'High' : (/लवकर|अडचण|त्रास|problem/i.test(t) ? 'Medium' : 'Low');
  const IMPACT = { Water: 9, Health: 9, Drainage: 8, Electricity: 7, Road: 7, Garbage: 6, General: 4 };
  // Priority score  Pc = 0.5*U + 0.3*I + 0.2*D   (U urgency, I impact, D days pending, all on a 0-10 scale)
  function enrich(c) {
    const text = c.title + ' ' + c.description, p = priorityOf(text);
    c.urgency = p === 'High' ? 9 : p === 'Medium' ? 6 : 3; c.impact = IMPACT[c.category] || 4;
    const d = Math.min(10, Math.max(0, Math.round((Date.now() - new Date(c.createdAt)) / 864e5)));
    c.priorityScore = Math.round((0.5 * c.urgency + 0.3 * c.impact + 0.2 * d) * 10) / 10;
    c.priority = c.priorityScore >= 7 ? 'High' : c.priorityScore >= 5 ? 'Medium' : 'Low';
    return c;
  }

  function notify(userId, message, type) { db.notifications.push({ id: id(), userId, message, type, seen: false, createdAt: iso() }); }
  function notifyAll(message, type) { db.users.filter(u => u.role === 'CITIZEN').forEach(u => notify(u.id, message, type)); }
  const RL = { SARPANCH: 'सरपंच', GRAMSEVAK: 'ग्रामसेवक', STAFF: 'कर्मचारी' };
  const publicUser = u => ({ id: u.id, name: u.name, email: u.email, role: u.role });

  function ask(msg, user) {
    const m = msg.toLowerCase();
    const next = db.gramsabha.filter(g => g.meetingDate >= day()).sort((a, b) => a.meetingDate.localeCompare(b.meetingDate))[0];
    if (/ग्रामसभा|gramsabha|meeting/.test(m)) return next ? `पुढील ग्रामसभा ${new Date(next.meetingDate).toLocaleDateString('en-IN')} रोजी ${next.venue} येथे आहे. विषय: ${next.agenda}` : 'पुढील ग्रामसभा अजून जाहीर झालेली नाही.';
    if (/योजना|scheme/.test(m)) return 'उपलब्ध योजना:\n' + db.schemes.map(s => '• ' + s.name + ' — ' + s.benefits).join('\n') + '\n\n"योजना" पानावरून अर्ज करा.';
    if (/पाणी|water/.test(m)) return 'पाणीपुरवठा वेळ: सकाळी ६ ते ८ व संध्याकाळी ५ ते ६. पाणी न आल्यास "तक्रारी" पानावर तक्रार नोंदवा.';
    if (/आपत्कालीन|emergency|112|पोलीस|रुग्णवाहिका/.test(m)) return 'आपत्कालीन क्रमांक:\nसर्वसाधारण: 112\nरुग्णवाहिका: 108\nअग्निशमन: 101\nग्रामपंचायत कार्यालय: सोम–शनि, सकाळी १०–सायं. ५';
    if (/कर|थकबाकी|tax|due/.test(m)) {
      if (!user) return 'कर थकबाकी पाहण्यासाठी कृपया आधी Login करा.';
      const due = db.taxes.filter(t => t.userId === user.id && !t.paid).reduce((s, t) => s + t.amount, 0);
      return due ? `तुमची एकूण थकबाकी ₹${due.toLocaleString('en-IN')} आहे. "कर" पानावरून भरणा करा.` : 'तुमची कोणतीही थकबाकी नाही. धन्यवाद! 🙏';
    }
    if (/दाखला|प्रमाणपत्र|certificate/.test(m)) return 'दाखला मिळवण्यासाठी: Login करून "दाखले" पानावर प्रकार निवडा व अर्ज करा. मंजुरीनंतर सूचना मिळेल.';
    if (/तक्रार|complaint/.test(m)) return '"तक्रारी" पानावर विषय, तपशील, ठिकाण व फोटो देऊन तक्रार नोंदवा. AI प्रकार व प्राधान्य आपोआप ठरवेल.';
    return 'क्षमस्व, मला हे समजले नाही. तुम्ही ग्रामसभा, योजना, पाणीपुरवठा, कर, दाखले किंवा तक्रार याबद्दल विचारू शकता.';
  }

  const STAFF = ['SARPANCH', 'GRAMSEVAK', 'STAFF'];
  const isStaff = u => STAFF.includes(u.role);
  const mine = (list, u) => isStaff(u) ? list : list.filter(x => x.userId === u.id);

  function handle(path, method, body, user) {
    const [p0, q] = path.split('?'); const parts = p0.split('/').filter(Boolean); const [r, a, b] = parts;
    body = body || {};
    const need = () => user || fail('Please login to continue', 401);
    const admin = (...roles) => { const u = need(); if (!isStaff(u)) fail('प्रशासकीय खाते आवश्यक आहे', 403); if (roles.length && !roles.includes(u.role)) fail('या कामासाठी तुम्हाला परवानगी नाही (' + roles.map(x => RL[x]).join(' / ') + ' साठी)', 403); return u; };
    const GS = ['GRAMSEVAK', 'SARPANCH'];

    if (r === 'auth') {
      if (a === 'login') {
        const u = db.users.find(x => x.email.toLowerCase() === String(body.email || '').trim().toLowerCase() && checkPw(body.password, x.passHash));
        if (!u) fail('Invalid email or password', 401);
        return { token: sign(u.id), user: publicUser(u) };
      }
      if (a === 'register') {
        if (!body.name || !body.name.trim()) fail('नाव आवश्यक आहे');
        if (!/^\S+@\S+\.\S+$/.test(body.email || '')) fail('योग्य Email द्या');
        if ((body.password || '').length < 6) fail('Password किमान ६ अक्षरांचा हवा');
        if (body.mobile && !/^\d{10}$/.test(body.mobile)) fail('Mobile नंबर १० अंकी हवा');
        if (db.users.some(x => x.email.toLowerCase() === body.email.toLowerCase())) fail('हा Email आधीच नोंदणीकृत आहे');
        const u = { id: id(), name: body.name.trim(), email: body.email.trim(), passHash: hashPw(body.password), mobile: body.mobile || '', address: body.address || '', role: 'CITIZEN' };
        db.users.push(u); notify(u.id, 'स्मार्ट ग्रामपंचायत मध्ये आपले स्वागत आहे, ' + u.name + '!', 'WELCOME');
        return { token: sign(u.id), user: publicUser(u) };
      }
    }
    if (r === 'stats') {
      const cats = {}; db.complaints.forEach(c => cats[c.category] = (cats[c.category] || 0) + 1);
      const resolved = db.complaints.filter(c => c.status === 'RESOLVED').length;
      return { villageName: 'आदर्शवाडी', completionRate: db.complaints.length ? Math.round(resolved / db.complaints.length * 100) : 0,
        openComplaints: db.complaints.filter(c => c.status !== 'RESOLVED' && c.status !== 'REJECTED').length,
        works: db.works.length, worksCompleted: db.works.filter(w => w.status === 'COMPLETED').length,
        citizens: db.users.filter(u => u.role === 'CITIZEN').length, complaintsByCategory: cats,
        totalBudget: db.works.reduce((s, w) => s + w.budget, 0), totalSpent: db.works.reduce((s, w) => s + w.spent, 0) };
    }
    if (r === 'notices') {
      if (method === 'POST') { admin(); const n = { id: id(), title: body.title, type: body.type || 'NOTICE', body: body.body || '', createdAt: iso() }; db.notices.push(n); notifyAll('नवी सूचना: ' + n.title, 'NOTICE'); return n; }
      return clone(db.notices).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
    }
    if (r === 'gramsabha') {
      if (a && b === 'minutes') { admin(...GS); const g = db.gramsabha.find(x => x.id === +a) || fail('सभा सापडली नाही', 404); g.minutes = body.minutes || ''; g.resolutions = body.resolutions || ''; return g; }
      if (method === 'POST') { admin(...GS); const g = { id: id(), meetingDate: body.meetingDate, venue: body.venue, agenda: body.agenda || '', minutes: '', resolutions: '' }; db.gramsabha.push(g); notifyAll('ग्रामसभा जाहीर: ' + g.meetingDate + ', ' + g.venue, 'GRAMSABHA'); return g; }
      return clone(db.gramsabha).sort((x, y) => x.meetingDate.localeCompare(y.meetingDate));
    }
    if (r === 'schemes') {
      if (a && b === 'apply') {
        const u = need(), s = db.schemes.find(x => x.id === +a) || fail('योजना सापडली नाही', 404);
        if (db.applications.some(x => x.userId === u.id && x.schemeId === s.id)) fail('तुम्ही या योजनेसाठी आधीच अर्ज केला आहे');
        const ap = { id: id(), userId: u.id, schemeId: s.id, schemeName: s.name, citizenName: u.name, appliedAt: iso(), status: 'PENDING', notes: '' };
        db.applications.push(ap); return ap;
      }
      if (method === 'POST') { admin(...GS); const s = { id: id(), category: 'General', description: '', eligibility: '', benefits: '', documents: '', ...body }; db.schemes.push(s); notifyAll('नवी योजना: ' + s.name, 'SCHEME'); return s; }
      return clone(db.schemes);
    }
    if (r === 'applications' || r === 'certificates') {
      const list = r === 'applications' ? db.applications : db.certificates;
      if (a && method === 'PUT') {
        if (r === 'applications') admin(...GS); else admin(); const x = list.find(i => i.id === +a) || fail('नोंद सापडली नाही', 404);
        x.status = body.status; if (r === 'applications') x.notes = body.notes || ''; else x.remarks = body.remarks || '';
        notify(x.userId, (r === 'applications' ? 'योजना अर्ज' : 'दाखला अर्ज') + ' #' + x.id + ' — ' + x.status, 'REQUEST'); return x;
      }
      if (method === 'POST') {
        const u = need(); if (!body.certificateType) fail('दाखल्याचा प्रकार निवडा');
        const c = { id: id(), userId: u.id, citizenName: u.name, certificateType: body.certificateType, purpose: body.purpose || '', appliedAt: iso(), status: 'PENDING', remarks: '' };
        db.certificates.push(c); return c;
      }
      return clone(mine(list, need())).sort((x, y) => y.appliedAt.localeCompare(x.appliedAt));
    }
    if (r === 'complaints') {
      if (a && b === 'status') {
        admin(); const c = db.complaints.find(x => x.id === +a) || fail('तक्रार सापडली नाही', 404);
        c.status = body.status; c.assignedTo = body.assignedTo || ''; c.remarks = body.remarks || '';
        notify(c.userId, 'तुमची तक्रार #' + c.id + ' "' + c.title + '" — ' + c.status.replace('_', ' '), 'COMPLAINT'); return c;
      }
      if (method === 'POST') {
        const u = need(); if (!body.title || !body.description) fail('विषय व तपशील आवश्यक आहेत');
        const text = body.title + ' ' + body.description;
        const c = { id: id(), userId: u.id, citizenName: u.name, title: body.title, description: body.description, locationText: body.locationText || '', photo: body.photo || null,
          category: classify(text), status: 'SUBMITTED', assignedTo: '', remarks: '', createdAt: iso(), latitude: body.latitude, longitude: body.longitude };
        db.complaints.push(c); notify(u.id, 'तक्रार #' + c.id + ' नोंदवली — प्रकार: ' + c.category, 'COMPLAINT'); return enrich(clone(c));
      }
      return clone(mine(db.complaints, need())).map(enrich).sort((x, y) => (y.priorityScore - x.priorityScore) || y.createdAt.localeCompare(x.createdAt));
    }
    if (r === 'taxes') {
      if (a && b === 'pay') {
        const u = need(), t = db.taxes.find(x => x.id === +a && (x.userId === u.id || isStaff(u))) || fail('नोंद सापडली नाही', 404);
        if (t.paid) fail('हा कर आधीच भरलेला आहे'); t.paid = true; t.paidOn = iso(); notify(t.userId, 'कर भरणा यशस्वी: ₹' + t.amount + ' (' + t.taxYear + ')', 'TAX'); return t;
      }
      if (method === 'POST') {
        const st = admin(); const amt = +body.amount; if (!(amt > 0)) fail('योग्य रक्कम द्या'); if (!body.taxYear) fail('आर्थिक वर्ष द्या');
        if (!['PROPERTY', 'WATER'].includes(body.taxType)) fail('कराचा प्रकार निवडा');
        const targets = body.citizenId === 'ALL' ? db.users.filter(x => x.role === 'CITIZEN') : db.users.filter(x => x.role === 'CITIZEN' && x.id === +body.citizenId);
        if (!targets.length) fail('नागरिक निवडा');
        const made = targets.map(c => { const t = { id: id(), userId: c.id, citizenName: c.name, taxType: body.taxType, taxYear: body.taxYear, amount: amt, paid: false, addedBy: RL[st.role] + ' ' + st.name }; db.taxes.push(t);
          notify(c.id, 'नवा कर लागू: ' + (t.taxType === 'PROPERTY' ? 'घरपट्टी' : 'पाणीपट्टी') + ' ' + t.taxYear + ' — ₹' + t.amount, 'TAX'); return t; });
        return { count: made.length };
      }
      return clone(mine(db.taxes, need()));
    }
    if (r === 'works') {
      if (method === 'POST' && !a) { admin(...GS); const w = { id: id(), description: '', location: '', budget: 0, spent: 0, progress: 0, status: 'PLANNED', startDate: day(), endDate: day(60), ...body }; db.works.push(w); return w; }
      if (a) {
        const w = db.works.find(x => x.id === +a) || fail('काम सापडले नाही', 404);
        if (b === 'updates') {
          admin(...GS); const up = { id: id(), workId: w.id, progress: Math.min(100, Math.max(0, +body.progress || 0)), remarks: body.remarks || '', photo: body.photo || null, latitude: body.latitude, longitude: body.longitude, updateDate: day() };
          db.updates.push(up); w.progress = up.progress; w.status = up.progress >= 100 ? 'COMPLETED' : up.progress > 0 ? 'ONGOING' : 'PLANNED'; return up;
        }
        if (b === 'expenses') {
          admin(...GS); const amt = +body.amount; if (!(amt > 0)) fail('योग्य रक्कम द्या');
          const e = { id: id(), workId: w.id, description: body.description, amount: amt, expenseDate: body.expenseDate || day(), flagged: false };
          if (w.spent + amt > w.budget) { e.flagged = true; e.flagReason = 'एकूण खर्च अंदाजपत्रकापेक्षा जास्त होत आहे'; }
          else if (amt > w.budget * 0.4) { e.flagged = true; e.flagReason = 'एकाच नोंदीत अंदाजपत्रकाच्या ४०% पेक्षा जास्त खर्च'; }
          w.spent += amt; db.expenses.push(e); return e;
        }
        return clone({ work: w, expenses: db.expenses.filter(x => x.workId === w.id), updates: db.updates.filter(x => x.workId === w.id) });
      }
      return clone(db.works);
    }
    if (r === 'funds') {
      const rec = db.expenses.slice().sort((x, y) => y.expenseDate.localeCompare(x.expenseDate)).slice(0, 10).map(e => ({ ...e, workName: (db.works.find(w => w.id === e.workId) || {}).name }));
      const tb = db.works.reduce((s, w) => s + w.budget, 0), ts = db.works.reduce((s, w) => s + w.spent, 0);
      return clone({ totalBudget: tb, totalSpent: ts, balance: tb - ts, works: db.works, recentExpenses: rec });
    }
    if (r === 'map') {
      const j = i => ((i * 37) % 17 - 8) / 2000;
      return { center: CENTER,
        complaints: db.complaints.map(c => ({ id: c.id, title: c.title, category: c.category, status: c.status, lat: c.latitude || CENTER[0] + j(c.id), lng: c.longitude || CENTER[1] + j(c.id + 5) })),
        works: db.works.map(w => ({ id: w.id, name: w.name, status: w.status, progress: w.progress, lat: w.latitude, lng: w.longitude })) };
    }
    if (r === 'citizens') { admin(); return db.users.filter(x => x.role === 'CITIZEN').map(x => ({ id: x.id, name: x.name, mobile: x.mobile || '', taxCount: db.taxes.filter(t => t.userId === x.id).length })); }
    if (r === 'staff') {
      admin('SARPANCH');
      if (a && method === 'DELETE') { const i = db.users.findIndex(x => x.id === +a && x.role !== 'SARPANCH'); if (i < 0) fail('खाते सापडले नाही', 404); db.users.splice(i, 1); return null; }
      if (method === 'POST') {
        if (!body.name) fail('नाव आवश्यक आहे'); if (!/^\S+@\S+\.\S+$/.test(body.email || '')) fail('योग्य Email द्या');
        if ((body.password || '').length < 6) fail('Password किमान ६ अक्षरांचा हवा'); if (!['GRAMSEVAK', 'STAFF'].includes(body.role)) fail('भूमिका निवडा');
        if (db.users.some(x => x.email.toLowerCase() === body.email.toLowerCase())) fail('हा Email आधीच वापरात आहे');
        const u = { id: id(), name: body.name.trim(), email: body.email.trim(), passHash: hashPw(body.password), mobile: body.mobile || '', role: body.role }; db.users.push(u); return publicUser(u);
      }
      return db.users.filter(x => STAFF.includes(x.role)).map(x => ({ id: x.id, name: x.name, email: x.email, mobile: x.mobile, role: x.role }));
    }
    if (r === 'ai') return { reply: ask(String(body.message || ''), user) };
    if (r === 'notifications') {
      const u = need();
      if (a === 'read-all') { db.notifications.filter(n => n.userId === u.id).forEach(n => n.seen = true); return null; }
      return clone(db.notifications.filter(n => n.userId === u.id)).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
    }
    return fail('API सापडली नाही: ' + path, 404);
  }

  // returns the logged-in user for a token (or null)
  const authenticate = token => { const uid = verifyToken(token); return uid ? db.users.find(u => u.id === uid) || null : null; };
  function call(path, method, body, token) {
    const user = authenticate(token);
    const out = handle(path, method || 'GET', body, user);
    if (method && method !== 'GET') save();
    return out === undefined ? null : out;
  }
  module.exports = { call };
