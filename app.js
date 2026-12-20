/* Smart Gram Panchayat - single page frontend (plain HTML/CSS/JS) */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const state = { user: JSON.parse(localStorage.getItem('gp_user') || 'null'), token: localStorage.getItem('gp_token'), unread: 0 };

// ---------------------------------------------------------------- helpers
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '₹' + Math.round(n || 0).toLocaleString('en-IN');
const fdate = d => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
const badge = t => `<span class="badge b-${esc(t)}">${esc(String(t).replace('_', ' '))}</span>`;
const STAFF_ROLES = ['SARPANCH', 'GRAMSEVAK', 'STAFF'];
const ROLE_LABEL = { SARPANCH: 'सरपंच', GRAMSEVAK: 'ग्रामसेवक', STAFF: 'ग्रामपंचायत कर्मचारी', CITIZEN: 'नागरिक' };
const isAdmin = () => !!state.user && STAFF_ROLES.includes(state.user.role);
// who may do what: complaints/certificates/taxes -> all staff; schemes approval, notices, gramsabha, works -> Gramsevak + Sarpanch; staff accounts -> Sarpanch
const can = a => isAdmin() && ({ manage: ['GRAMSEVAK', 'SARPANCH'], staff: ['SARPANCH'] }[a] || STAFF_ROLES).includes(state.user.role);
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null));

function toast(msg, bad) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.className = 'toast', 3200);
}

async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) headers.Authorization = 'Bearer ' + state.token;
  let res;
  try { res = await fetch('/api' + path, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
  catch (e) { throw new Error('सर्व्हरशी संपर्क होत नाही. इंटरनेट/सर्व्हर तपासा.'); }
  let data = null; try { data = await res.json(); } catch (e) { /* empty body */ }
  if (res.status === 401 && !path.startsWith('/auth/')) { logout(false); throw new Error('सत्र संपले आहे, कृपया पुन्हा Login करा'); }
  if (!res.ok) throw new Error((data && data.message) || 'Request failed (' + res.status + ')');
  return data;
}

function mkForm(id, fields, label) {
  const input = f => {
    const req = f.req ? 'required' : '';
    if (f.type === 'textarea') return `<textarea name="${f.name}" ${req} placeholder="${esc(f.ph || '')}"></textarea>`;
    if (f.type === 'select') return `<select name="${f.name}">${f.options.map(o => typeof o === 'string' ? `<option>${esc(o)}</option>` : `<option value="${esc(o.v)}">${esc(o.l)}</option>`).join('')}</select>`;
    return `<input name="${f.name}" type="${f.type || 'text'}" ${req} ${f.type === 'number' ? 'step="any" min="0"' : ''} placeholder="${esc(f.ph || '')}">`;
  };
  return `<form id="${id}" class="form">${fields.map(f => `<label>${f.label}${input(f)}</label>`).join('')}<button class="btn">${label}</button></form>`;
}

function bind(id, handler) {
  const form = $('#' + id);
  if (!form) return;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    try { await handler(Object.fromEntries(new FormData(form)), form); }
    catch (err) { toast(err.message, true); }
  });
}

function needLogin() {
  if (!state.user) { location.hash = '#/login'; return true; }
  return false;
}

function getGps() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('GPS is not supported in this browser'));
    navigator.geolocation.getCurrentPosition(p => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => reject(new Error('Could not get location. Please allow location access.')), { enableHighAccuracy: true, timeout: 10000 });
  });
}

/** Reads an image file and shrinks it to max 800px JPEG (keeps the database small). */
function readPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the photo'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const k = Math.min(1, 800 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.7));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ---------------------------------------------------------------- auth + nav
function setSession(data) {
  state.token = data.token;
  state.user = data.user;
  localStorage.setItem('gp_token', data.token);
  localStorage.setItem('gp_user', JSON.stringify(data.user));
}

function logout(redirect = true) {
  state.token = null; state.user = null; state.unread = 0;
  localStorage.removeItem('gp_token'); localStorage.removeItem('gp_user');
  if (redirect) location.hash = '#/home';
  renderNav();
}

async function refreshUnread() {
  if (!state.user) return;
  try { state.unread = (await api('/notifications')).filter(n => !n.seen).length; renderNav(); } catch (e) { /* ignore */ }
}

function renderNav() {
  const page = (location.hash.slice(2) || 'home').split('/')[0];
  const link = (p, label) => `<a href="#/${p}" class="${page === p ? 'active' : ''}">${label}</a>`;
  let h = link('home', 'मुख्यपृष्ठ') + link('complaints', 'तक्रारी') + link('schemes', 'योजना') + link('certificates', 'दाखले') +
    link('taxes', 'कर') + link('sabha', 'ग्रामसभा') + link('works', 'विकासकामे') + link('funds', 'निधी') +
    link('notices', 'सूचना') + link('map', 'नकाशा') + link('assistant', '🤖 AI सहाय्यक');
  if (isAdmin()) h += link('admin', '⚙ ' + ROLE_LABEL[state.user.role]);
  if (state.user) {
    h += link('notifications', '🔔' + (state.unread ? `<span class="badge-n">${state.unread}</span>` : ''));
    h += `<a href="#" id="logoutLink">Logout (${esc(ROLE_LABEL[state.user.role])})</a>`;
  } else {
    h += link('login', 'Login') + link('register', 'Register');
  }
  $('#nav').innerHTML = h;
  const lo = $('#logoutLink');
  if (lo) lo.onclick = e => { e.preventDefault(); logout(); };
}

// ---------------------------------------------------------------- pages
const pages = {};

pages.home = async () => {
  const [s, notices, sabhas] = await Promise.all([api('/stats'), api('/notices'), api('/gramsabha')]);
  const cats = s.complaintsByCategory || {};
  const max = Math.max(1, ...Object.values(cats));
  const upcoming = sabhas.filter(x => new Date(x.meetingDate) >= new Date(new Date().toDateString())).pop();
  app.innerHTML = `
    <section class="hero"><div class="hero-text">
      <span class="tag">ग्रामपंचायत ${esc(s.villageName)}</span>
      <h1>आपल्या गावाचा कारभार, आता एका क्लिकवर</h1>
      <p>तक्रारी, दाखले, कर, शासकीय योजना आणि गावाची माहिती — एकाच डिजिटल व्यासपीठावर.</p>
      <div class="row">
        <a class="btn orange" href="#/complaints">तक्रार नोंदवा</a>
        <a class="btn alt" href="#/assistant">🤖 AI सहाय्यकाला विचारा</a>
        ${state.user ? '' : '<a class="btn alt" href="#/register">नोंदणी करा</a>'}
      </div></div>
    </section>
    ${notices.length ? `<div class="ticker"><b>📢 ताज्या सूचना</b><div><span>${notices.slice(0, 6).map(n => esc(n.title)).join(' &nbsp;•&nbsp; ')}</span></div></div>` : ''}
    <h2>आमच्या सेवा</h2>
    <div class="tiles">${[['complaints', '📝', 'तक्रार नोंदवा', 'समस्या कळवा, स्थिती पहा'], ['certificates', '📜', 'दाखले', 'जन्म, रहिवासी, उत्पन्न'], ['taxes', '🏠', 'घरपट्टी / पाणीपट्टी', 'थकबाकी पहा व भरा'], ['schemes', '🌾', 'शासकीय योजना', 'पात्रता व अर्ज'], ['sabha', '🧑‍🤝‍🧑', 'ग्रामसभा', 'विषयसूची व ठराव'], ['works', '🚧', 'विकासकामे', 'प्रगती व QR कोड'], ['funds', '💰', 'निधी व खर्च', 'पारदर्शक हिशेब'], ['map', '🗺️', 'गाव नकाशा', 'तक्रारी व कामे नकाशावर'], ['assistant', '🤖', 'AI सहाय्यक', 'मराठीत प्रश्न विचारा']]
      .map(([p, i, t, d]) => `<a class="tile" href="#/${p}"><i>${i}</i><b>${t}</b><small>${d}</small></a>`).join('')}</div>
    <h2>आपले गाव, आपली शेती</h2>
    <div class="photos">
      <figure><img loading="lazy" src="https://commons.wikimedia.org/wiki/Special:FilePath/Farmland_in_the_village_of_Targaon,_Maharashtra_2.jpg?width=1600" alt="शेतजमीन"><figcaption>हिरवीगार शेतजमीन, महाराष्ट्र</figcaption></figure>
      <figure><img loading="lazy" src="https://commons.wikimedia.org/wiki/Special:FilePath/Farming_fields_01.jpg?width=700" alt="शेते"><figcaption>शेतकरी बांधवांचा आधार — शेती योजना</figcaption></figure>
      <figure><img loading="lazy" src="https://commons.wikimedia.org/wiki/Special:FilePath/Field_in_India_20160617.jpg?width=700" alt="गावातील शेत"><figcaption>गावाचा विकास, सर्वांचा सहभाग</figcaption></figure>
    </div>
    <h2>गावाची आकडेवारी</h2>
    <div class="grid g4">
      <div class="card stat"><b>${s.completionRate}%</b><span>Service Completion Rate (Sc = Nr / Nt × 100)</span></div>
      <div class="card stat"><b>${s.openComplaints}</b><span>खुल्या तक्रारी</span></div>
      <div class="card stat"><b>${s.worksCompleted}/${s.works}</b><span>पूर्ण विकासकामे</span></div>
      <div class="card stat"><b>${s.citizens}</b><span>नोंदणीकृत नागरिक</span></div>
    </div>
    <div class="grid g2">
      <div class="card"><h3>तक्रारी — प्रकारानुसार (AI वर्गीकरण)</h3>
        ${Object.keys(cats).length ? Object.entries(cats).map(([k, v]) => `<div class="barrow"><span>${esc(k)}</span><div class="bar"><i style="width:${v / max * 100}%"></i></div><b>${v}</b></div>`).join('') : '<p class="muted">अजून तक्रारी नाहीत.</p>'}
      </div>
      <div class="card"><h3>पुढील ग्रामसभा</h3>
        ${upcoming ? `<p><b>${fdate(upcoming.meetingDate)}</b> — ${esc(upcoming.venue)}</p><p>${esc(upcoming.agenda)}</p>` : '<p class="muted">पुढील ग्रामसभा जाहीर झालेली नाही.</p>'}
        <h3>निधी</h3><p>अंदाजपत्रक ${money(s.totalBudget)} · खर्च ${money(s.totalSpent)}</p>
        <div class="bar"><i style="width:${s.totalBudget ? Math.min(100, s.totalSpent / s.totalBudget * 100) : 0}%"></i></div>
      </div>
    </div>
    <div class="card"><h3>ताज्या सूचना</h3>
      ${notices.slice(0, 4).map(n => `<div class="notice ${esc(n.type)}"><b>${esc(n.title)}</b> ${badge(n.type)}<div class="muted">${fdate(n.createdAt)}</div><div>${esc(n.body)}</div></div>`).join('')}
      <a href="#/notices">सर्व सूचना →</a>
    </div>`;
};

pages.login = async () => {
  app.innerHTML = `<div class="auth"><div class="auth-art"><p>पुन्हा स्वागत आहे 🙏</p></div><div class="auth-form"><h2>Login</h2>
    ${mkForm('loginForm', [{ label: 'Email', name: 'email', type: 'email', req: 1 }, { label: 'Password', name: 'password', type: 'password', req: 1 }], 'Login')}
    <p class="muted">Demo: citizen@gp.in / citizen123 &nbsp;|&nbsp; admin@gp.in / admin123</p>
    <p class="muted demo"><b>डेमो लॉगिन (Password सह):</b><br>सरपंच: sarpanch@gp.in / sarpanch123<br>ग्रामसेवक: gramsevak@gp.in / gramsevak123<br>कर्मचारी: staff@gp.in / staff123<br>नागरिक: citizen@gp.in / citizen123</p><p>New user? <a href="#/register">Register here</a></p></div></div>`;
  bind('loginForm', async d => {
    setSession(await api('/auth/login', { method: 'POST', body: d }));
    toast('Welcome, ' + state.user.name);
    location.hash = isAdmin() ? '#/admin' : '#/home';
    refreshUnread();
  });
};

pages.register = async () => {
  app.innerHTML = `<div class="auth"><div class="auth-art"><p>आपल्या गावाशी जोडले जा 🌾</p></div><div class="auth-form"><h2>नागरिक नोंदणी</h2><p class="muted">कोणताही गावकरी येथे नोंदणी करून लगेच Login करू शकतो. सरपंच, ग्रामसेवक व कर्मचाऱ्यांची खाती सरपंच तयार करतात.</p>
    ${mkForm('regForm', [
      { label: 'Full name / पूर्ण नाव', name: 'name', req: 1 }, { label: 'Email', name: 'email', type: 'email', req: 1 },
      { label: 'Mobile (10 digits)', name: 'mobile' }, { label: 'Address / पत्ता', name: 'address' },
      { label: 'Password (min 6 characters)', name: 'password', type: 'password', req: 1 }], 'Register')}</div></div>`;
  bind('regForm', async d => {
    setSession(await api('/auth/register', { method: 'POST', body: d }));
    toast('Registration successful');
    location.hash = '#/home';
    refreshUnread();
  });
};

function complaintCard(c) {
  const admin = isAdmin();
  return `<div class="card">
    <div class="row between"><h3>#${c.id} ${esc(c.title)}</h3><div>${badge(c.status)} ${badge(c.priority)}</div></div>
    <div class="muted">${esc(c.category)} · ${fdate(c.createdAt)} · ${esc(c.citizenName)}${c.locationText ? ' · 📍 ' + esc(c.locationText) : ''}
      ${c.latitude ? ` · GPS ${c.latitude.toFixed(4)}, ${c.longitude.toFixed(4)}` : ''}</div>
    <p>${esc(c.description)}</p>
    ${c.photo ? `<img class="photo" src="${esc(c.photo)}" alt="complaint photo">` : ''}
    <div class="muted">Priority score Pc = 0.5·U(${c.urgency}) + 0.3·I(${c.impact}) + 0.2·D = <b>${c.priorityScore}</b>
      ${c.assignedTo ? ' · Assigned: ' + esc(c.assignedTo) : ''}${c.remarks ? ' · शेरा: ' + esc(c.remarks) : ''}</div>
    ${admin ? `<form class="row cform" data-id="${c.id}" style="margin-top:.6rem">
      <select name="status">${['SUBMITTED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'].map(s => `<option ${s === c.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <input name="assignedTo" placeholder="Assign to (department/staff)" value="${esc(c.assignedTo || '')}" style="width:190px">
      <input name="remarks" placeholder="Remarks" value="${esc(c.remarks || '')}" style="width:200px">
      <button class="btn small">Update</button></form>` : ''}
  </div>`;
}

function bindComplaintForms(reload) {
  document.querySelectorAll('.cform').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    try {
      await api(`/complaints/${f.dataset.id}/status`, { method: 'PUT', body: Object.fromEntries(new FormData(f)) });
      toast('Complaint updated');
      reload();
    } catch (err) { toast(err.message, true); }
  }));
}

pages.complaints = async () => {
  if (needLogin()) return;
  const list = await api('/complaints');
  app.innerHTML = `
    ${isAdmin() ? '' : `<div class="card"><h2>नवीन तक्रार नोंदवा</h2>
      <p class="muted">AI तक्रारीचा प्रकार, तातडी व प्राधान्य आपोआप ठरवेल. मराठी किंवा English मध्ये लिहा.</p>
      <form id="cForm" class="form">
        <label>तक्रारीचा विषय<input name="title" required></label>
        <label>तपशील<textarea name="description" required></textarea></label>
        <label>ठिकाण (उदा. बाजार चौक)<input name="locationText"></label>
        <label>फोटो (ऐच्छिक)<input type="file" name="photo" accept="image/*"></label>
        <div class="row"><button type="button" id="gpsBtn" class="btn alt">📍 माझे GPS स्थान जोडा</button><span id="gpsOut" class="muted">स्थान जोडलेले नाही</span></div>
        <button class="btn">तक्रार पाठवा</button></form></div>`}
    <h2>${isAdmin() ? 'सर्व तक्रारी (प्राधान्यक्रमानुसार)' : 'माझ्या तक्रारी'}</h2>
    ${list.length ? list.map(complaintCard).join('') : '<div class="card muted">अजून कोणतीही तक्रार नाही.</div>'}`;

  let gps = null;
  const gpsBtn = $('#gpsBtn');
  if (gpsBtn) gpsBtn.onclick = async () => {
    try { gps = await getGps(); $('#gpsOut').textContent = `✔ ${gps.latitude.toFixed(5)}, ${gps.longitude.toFixed(5)}`; }
    catch (e) { toast(e.message, true); }
  };
  bind('cForm', async (d, form) => {
    const photo = await readPhoto(form.photo.files[0]);
    const body = { title: d.title, description: d.description, locationText: d.locationText, photo, ...(gps || {}) };
    const c = await api('/complaints', { method: 'POST', body });
    toast(`तक्रार #${c.id} नोंदवली — प्रकार: ${c.category}, प्राधान्य: ${c.priority}`);
    pages.complaints();
  });
  bindComplaintForms(pages.complaints);
};

pages.schemes = async () => {
  const schemes = await api('/schemes');
  const mine = state.user ? await api('/applications') : [];
  app.innerHTML = `<h2>शासकीय योजना व शेतकरी सहाय्य</h2>
    <div class="grid g2">${schemes.map(s => `<div class="card"><div class="row between"><h3>${esc(s.name)}</h3>${badge(s.category || 'Scheme')}</div>
      <p>${esc(s.description)}</p>
      <p><b>पात्रता:</b> ${esc(s.eligibility)}<br><b>लाभ:</b> ${esc(s.benefits)}<br><b>कागदपत्रे:</b> ${esc(s.documents)}</p>
      ${isAdmin() ? '' : `<button class="btn small" data-apply="${s.id}">अर्ज करा</button>`}</div>`).join('')}</div>
    ${state.user ? `<h2>${isAdmin() ? 'सर्व अर्ज' : 'माझे अर्ज'}</h2><div class="card table-wrap"><table>
      <tr><th>#</th><th>योजना</th><th>नागरिक</th><th>दिनांक</th><th>स्थिती</th></tr>
      ${mine.map(a => `<tr><td>${a.id}</td><td>${esc(a.schemeName)}</td><td>${esc(a.citizenName)}</td><td>${fdate(a.appliedAt)}</td><td>${badge(a.status)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">अर्ज नाहीत</td></tr>'}</table></div>` : ''}`;
  document.querySelectorAll('[data-apply]').forEach(b => b.onclick = async () => {
    if (needLogin()) return;
    try { await api(`/schemes/${b.dataset.apply}/apply`, { method: 'POST' }); toast('अर्ज सादर झाला'); pages.schemes(); }
    catch (e) { toast(e.message, true); }
  });
};

pages.certificates = async () => {
  if (needLogin()) return;
  const list = await api('/certificates');
  app.innerHTML = `<h2>दाखले / प्रमाणपत्र</h2>
    ${isAdmin() ? '' : `<div class="card">${mkForm('certForm', [
      { label: 'दाखल्याचा प्रकार', name: 'certificateType', type: 'select', options: ['Birth', 'Death', 'Residence', 'Income', 'Marriage', 'No-Dues'] },
      { label: 'उद्देश', name: 'purpose', type: 'textarea' }], 'अर्ज करा')}</div>`}
    <div class="card table-wrap"><table><tr><th>#</th><th>प्रकार</th><th>नागरिक</th><th>उद्देश</th><th>दिनांक</th><th>स्थिती</th></tr>
    ${list.map(c => `<tr><td>${c.id}</td><td>${esc(c.certificateType)}</td><td>${esc(c.citizenName)}</td><td>${esc(c.purpose)}</td><td>${fdate(c.appliedAt)}</td><td>${badge(c.status)} ${esc(c.remarks || '')}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">अर्ज नाहीत</td></tr>'}</table></div>`;
  bind('certForm', async d => { await api('/certificates', { method: 'POST', body: d }); toast('अर्ज सादर झाला'); pages.certificates(); });
};

pages.taxes = async () => {
  if (needLogin()) return;
  const list = await api('/taxes');
  const due = list.filter(t => !t.paid).reduce((s, t) => s + t.amount, 0);
  app.innerHTML = `<h2>घरपट्टी / पाणीपट्टी</h2>
    <div class="card stat"><b>${money(due)}</b><span>एकूण थकबाकी</span></div>
    <div class="card table-wrap"><table><tr><th>प्रकार</th><th>वर्ष</th>${isAdmin() ? '<th>नागरिक</th>' : ''}<th>रक्कम</th><th>स्थिती</th><th></th></tr>
    ${list.map(t => `<tr><td>${t.taxType === 'PROPERTY' ? 'घरपट्टी' : 'पाणीपट्टी'}</td><td>${esc(t.taxYear)}</td>${isAdmin() ? `<td>${esc(t.citizenName)}</td>` : ''}<td>${money(t.amount)}</td>
      <td>${t.paid ? `<span class="badge b-RESOLVED">PAID ${fdate(t.paidOn)}</span>` : '<span class="badge b-SUBMITTED">DUE</span>'}</td>
      <td>${!t.paid && !isAdmin() ? `<button class="btn small" data-pay="${t.id}">भरणा करा</button>` : ''}</td></tr>`).join('')}</table>
    <p class="muted">डेमो भरणा — प्रत्यक्ष वापरासाठी UPI/Razorpay सारखे पेमेंट गेटवे जोडा.</p></div>`;
  document.querySelectorAll('[data-pay]').forEach(b => b.onclick = async () => {
    try { await api(`/taxes/${b.dataset.pay}/pay`, { method: 'POST' }); toast('भरणा यशस्वी'); pages.taxes(); refreshUnread(); }
    catch (e) { toast(e.message, true); }
  });
};

pages.sabha = async () => {
  const list = await api('/gramsabha');
  app.innerHTML = `<h2>ग्रामसभा</h2>` + list.map(s => `<div class="card"><h3>${fdate(s.meetingDate)} — ${esc(s.venue)}</h3>
    <p><b>विषयसूची:</b> ${esc(s.agenda)}</p>
    ${s.minutes ? `<p><b>इतिवृत्त:</b> ${esc(s.minutes)}</p>` : ''}${s.resolutions ? `<p><b>ठराव:</b> ${esc(s.resolutions)}</p>` : ''}</div>`).join('');
};

// ---------------------------------------------------------------- QR code (generated in the browser, works offline)
function qrSvg(text) {
  const { QRCode, QRErrorCorrectLevel } = window.QRCodeLib;
  const qr = new QRCode(-1, QRErrorCorrectLevel.M);
  qr.addData(text); qr.make();
  const n = qr.getModuleCount(), q = 4;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * q} ${n + 2 * q}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

pages.works = async () => {
  const list = await api('/works');
  app.innerHTML = `<h2>विकासकामे (Development Work Monitoring)</h2><div class="grid g2">` + list.map(w => `<div class="card">
    <div class="row between"><h3>${esc(w.name)}</h3>${badge(w.status)}</div>
    <p class="muted">📍 ${esc(w.location)}</p><p>${esc(w.description)}</p>
    <div class="bar"><i style="width:${w.progress}%"></i></div><div class="muted">प्रगती ${w.progress}% · अंदाजपत्रक ${money(w.budget)} · खर्च ${money(w.spent)}</div>
    <p><a class="btn small" href="#/work/${w.id}">तपशील व QR कोड</a></p></div>`).join('') + '</div>';
};

pages.work = async id => {
  const d = await api('/works/' + id);
  const w = d.work;
  app.innerHTML = `<div class="grid g2"><div class="card">
      <div class="row between"><h2>${esc(w.name)}</h2>${badge(w.status)}</div>
      <p>${esc(w.description)}</p><p class="muted">📍 ${esc(w.location)} · ${fdate(w.startDate)} → ${fdate(w.endDate)}</p>
      <div class="bar"><i style="width:${w.progress}%"></i></div><p>प्रगती <b>${w.progress}%</b> · अंदाजपत्रक <b>${money(w.budget)}</b> · खर्च <b>${money(w.spent)}</b></p>
      <h3>खर्च</h3>${d.expenses.map(e => `<div>${fdate(e.expenseDate)} — ${esc(e.description)}: <b>${money(e.amount)}</b> ${e.flagged ? `<span class="badge b-REJECTED" title="${esc(e.flagReason)}">⚠ तपासणी</span>` : ''}</div>`).join('') || '<p class="muted">नोंद नाही</p>'}
    </div>
    <div class="card" style="text-align:center"><h3>प्रकल्प QR कोड</h3>
      ${(() => { const url = location.href.split('#')[0] + '#/work/' + w.id; let svg; try { svg = qrSvg(url); } catch (e) { return '<div class="err">QR तयार करता आला नाही</div>'; }
  return `<div class="qrbox">${svg}</div><p class="muted" style="word-break:break-all">${esc(url)}</p><a class="btn small" download="work-${w.id}-qr.svg" href="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}">⬇ QR डाउनलोड करा</a>`; })()}
<p class="muted">स्कॅन केल्यावर हेच पान उघडेल.</p></div></div>
    ${can('manage') ? `<div class="grid g2"><div class="card"><h3>प्रगती अपडेट (फोटो + GPS)</h3>
      <form id="uForm" class="form"><label>प्रगती %<input name="progress" type="number" min="0" max="100" value="${w.progress}" required></label>
      <label>शेरा<textarea name="remarks"></textarea></label><label>फोटो<input type="file" name="photo" accept="image/*"></label>
      <div class="row"><button type="button" id="gpsBtn" class="btn alt">📍 GPS जोडा</button><span id="gpsOut" class="muted">—</span></div><button class="btn">अपडेट सेव्ह करा</button></form></div>
      <div class="card"><h3>खर्च नोंदवा</h3>${mkForm('eForm', [{ label: 'तपशील', name: 'description', req: 1 }, { label: 'रक्कम (₹)', name: 'amount', type: 'number', req: 1 }, { label: 'दिनांक', name: 'expenseDate', type: 'date' }], 'खर्च जोडा')}</div></div>` : ''}
    <div class="card"><h3>प्रगती इतिहास (Geo-tagged updates)</h3><div class="timeline">
      ${d.updates.map(u => `<div><b>${u.progress}%</b> · ${fdate(u.updateDate)}<div>${esc(u.remarks)}</div>${u.latitude ? `<div class="muted">GPS ${u.latitude.toFixed(5)}, ${u.longitude.toFixed(5)}</div>` : ''}${u.photo ? `<img class="photo" src="${esc(u.photo)}" alt="progress photo">` : ''}</div>`).join('') || '<p class="muted">अपडेट नाहीत</p>'}</div></div>`;
  let gps = null;
  const gpsBtn = $('#gpsBtn');
  if (gpsBtn) gpsBtn.onclick = async () => { try { gps = await getGps(); $('#gpsOut').textContent = `✔ ${gps.latitude.toFixed(5)}, ${gps.longitude.toFixed(5)}`; } catch (e) { toast(e.message, true); } };
  bind('uForm', async (f, form) => {
    const photo = await readPhoto(form.photo.files[0]);
    await api(`/works/${id}/updates`, { method: 'POST', body: { progress: +f.progress, remarks: f.remarks, photo, ...(gps || {}) } });
    toast('अपडेट सेव्ह झाले'); pages.work(id);
  });
  bind('eForm', async f => {
    const e = await api(`/works/${id}/expenses`, { method: 'POST', body: clean({ ...f, amount: +f.amount }) });
    toast(e.flagged ? '⚠ खर्च तपासणीसाठी चिन्हांकित: ' + e.flagReason : 'खर्च नोंदवला', e.flagged); pages.work(id);
  });
};

pages.funds = async () => {
  const f = await api('/funds');
  app.innerHTML = `<h2>निधी व खर्च व्यवस्थापन</h2>
    <div class="grid g3"><div class="card stat"><b>${money(f.totalBudget)}</b><span>एकूण अंदाजपत्रक</span></div>
      <div class="card stat"><b>${money(f.totalSpent)}</b><span>एकूण खर्च</span></div>
      <div class="card stat"><b>${money(f.balance)}</b><span>शिल्लक</span></div></div>
    <div class="card table-wrap"><h3>कामनिहाय माहिती</h3><table><tr><th>काम</th><th>अंदाजपत्रक</th><th>खर्च</th><th>वापर</th></tr>
    ${f.works.map(w => { const p = w.budget ? w.spent / w.budget * 100 : 0; return `<tr><td>${esc(w.name)}</td><td>${money(w.budget)}</td><td>${money(w.spent)}</td>
      <td style="min-width:140px"><div class="bar ${p > 100 ? 'warn' : ''}"><i style="width:${Math.min(100, p)}%"></i></div>${p.toFixed(0)}%</td></tr>`; }).join('')}</table></div>
    <div class="card table-wrap"><h3>अलीकडील खर्च</h3><table><tr><th>दिनांक</th><th>काम</th><th>तपशील</th><th>रक्कम</th><th></th></tr>
    ${f.recentExpenses.map(e => `<tr><td>${fdate(e.expenseDate)}</td><td>${esc(e.workName)}</td><td>${esc(e.description)}</td><td>${money(e.amount)}</td><td>${e.flagged ? `<span class="badge b-REJECTED" title="${esc(e.flagReason)}">⚠ तपासणी</span>` : ''}</td></tr>`).join('')}</table></div>`;
};

pages.notices = async () => {
  const all = await api('/notices');
  const types = ['ALL', 'NOTICE', 'EMERGENCY', 'WATER', 'GARBAGE', 'JOB', 'DEVSTHAN'];
  const draw = t => {
    $('#nList').innerHTML = all.filter(n => t === 'ALL' || n.type === t).map(n => `<div class="card notice ${esc(n.type)}"><div class="row between"><h3>${esc(n.title)}</h3>${badge(n.type)}</div>
      <div class="muted">${fdate(n.createdAt)}</div><p>${esc(n.body)}</p></div>`).join('') || '<div class="card muted">सूचना नाहीत</div>';
    document.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.t === t));
  };
  app.innerHTML = `<h2>गावाची माहिती व सूचना</h2><div class="chips">${types.map(t => `<span class="chip" data-t="${t}">${t}</span>`).join('')}</div><div id="nList"></div>`;
  document.querySelectorAll('.chip').forEach(c => c.onclick = () => draw(c.dataset.t));
  draw('ALL');
};

pages.map = async () => {
  const d = await api('/map');
  const key = (window.GP_CONFIG || {}).GOOGLE_MAPS_API_KEY;
  const places = [...d.works.map(w => ({ k: 'work', name: w.name, sub: w.status + ' · ' + w.progress + '%', lat: w.lat, lng: w.lng, link: '#/work/' + w.id })),
    ...d.complaints.map(c => ({ k: 'complaint', name: '#' + c.id + ' ' + c.title, sub: c.category + ' · ' + c.status, lat: c.lat, lng: c.lng }))];
  const view = sessionStorage.getItem('gp_mapview') || 'google';
  const gOpen = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const embed = (lat, lng, z = 16) => `https://maps.google.com/maps?q=${lat},${lng}&z=${z}&hl=mr&output=embed`;
  app.innerHTML = `<h2>गाव नकाशा (GIS) — तक्रारी व विकासकामे</h2>
  <div class="tabs"><span class="chip ${view === 'google' ? 'on' : ''}" data-v="google">🗺️ Google Map</span><span class="chip ${view === 'osm' ? 'on' : ''}" data-v="osm">📌 सर्व मार्कर (OpenStreetMap)</span></div>
  <p class="muted"><span style="color:#d64545">●</span> तक्रारी &nbsp; <span style="color:#1b7f4b">●</span> विकासकामे</p>
  <div class="mapwrap"><div id="mapArea"></div>
  <div class="card maplist"><button class="btn small" id="myLoc">📍 माझे स्थान (Live)</button><div id="locOut" class="muted"></div>
  ${places.map((p, i) => `<div class="place" data-i="${i}"><b>${p.k === 'work' ? '🟢' : '🔴'} ${esc(p.name)}</b><div class="muted">${esc(p.sub)}</div>
    <a href="${gOpen(p.lat, p.lng)}" target="_blank" rel="noopener">Google Maps मध्ये उघडा ↗</a>${p.link ? ` · <a href="${p.link}">तपशील</a>` : ''}</div>`).join('')}</div></div>`;
  document.querySelectorAll('[data-v]').forEach(c => c.onclick = () => { sessionStorage.setItem('gp_mapview', c.dataset.v); pages.map(); });
  const area = $('#mapArea'); let focus = () => {}, mine = () => {};

  const iframeMap = () => {
    area.innerHTML = `<iframe id="gmap" title="Google Map" src="${embed(d.center[0], d.center[1], 15)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>`;
    focus = p => { $('#gmap').src = embed(p.lat, p.lng, 17); };
    mine = (la, ln) => { $('#gmap').src = embed(la, ln, 17); };
  };
  const googleMap = () => new Promise((ok, no) => {
    window.gm_authFailure = () => no(new Error('auth'));
    window.__gpMapReady = () => ok();
    const sc = document.createElement('script'); sc.async = true; sc.onerror = () => no(new Error('load'));
    sc.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=__gpMapReady&language=mr`;
    document.head.appendChild(sc);
  }).then(() => {
    const map = new google.maps.Map(area, { center: { lat: d.center[0], lng: d.center[1] }, zoom: 15, mapTypeControl: true });
    const info = new google.maps.InfoWindow(), pin = c => ({ path: google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: c, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 });
    const marks = places.map(p => { const m = new google.maps.Marker({ map, position: { lat: p.lat, lng: p.lng }, icon: pin(p.k === 'work' ? '#1b7f4b' : '#d64545'), title: p.name });
      m.addListener('click', () => { info.setContent(`<b>${esc(p.name)}</b><br>${esc(p.sub)}${p.link ? `<br><a href="${p.link}">तपशील</a>` : ''}`); info.open(map, m); }); return m; });
    focus = p => { map.panTo({ lat: p.lat, lng: p.lng }); map.setZoom(17); info.close(); };
    let me = null;
    mine = (la, ln) => { const pos = { lat: la, lng: ln }; if (!me) me = new google.maps.Marker({ map, icon: pin('#2b6cb0'), title: 'तुम्ही येथे आहात' }); me.setPosition(pos); map.panTo(pos); };
    return marks;
  });
  const osmMap = () => {
    if (typeof L === 'undefined') { area.innerHTML = '<div class="card err">Map library could not be loaded (internet needed).</div>'; return; }
    const map = L.map(area).setView(d.center, 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(map);
    const dot = color => L.divIcon({ className: '', html: `<div style="background:${color};width:16px;height:16px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 4px #0008"></div>`, iconSize: [16, 16] });
    places.forEach(p => L.marker([p.lat, p.lng], { icon: dot(p.k === 'work' ? '#1b7f4b' : '#d64545') }).addTo(map).bindPopup(`<b>${esc(p.name)}</b><br>${esc(p.sub)}${p.link ? `<br><a href="${p.link}">तपशील</a>` : ''}`));
    let me = null;
    focus = p => map.setView([p.lat, p.lng], 17);
    mine = (la, ln) => { if (me) me.setLatLng([la, ln]); else me = L.marker([la, ln], { icon: dot('#2b6cb0') }).addTo(map).bindPopup('तुम्ही येथे आहात'); map.setView([la, ln], 17); };
  };

  if (view === 'osm') osmMap();
  else if (key) { try { await googleMap(); } catch (e) { toast('Google Maps API key चालली नाही — साधा Google Map दाखवला आहे', true); iframeMap(); } }
  else iframeMap();

  document.querySelectorAll('.place').forEach(el => el.onclick = e => { if (e.target.tagName !== 'A') focus(places[+el.dataset.i]); });
  let watchId = null;
  $('#myLoc').onclick = () => {
    if (!navigator.geolocation) return toast('या ब्राउझरमध्ये GPS उपलब्ध नाही', true);
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    $('#locOut').textContent = 'स्थान शोधत आहे…';
    watchId = navigator.geolocation.watchPosition(pos => { $('#locOut').textContent = `✔ ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)} (live)`; mine(pos.coords.latitude, pos.coords.longitude); },
      err => { $('#locOut').textContent = ''; toast('स्थान मिळाले नाही — परवानगी (Allow Location) द्या', true); }, { enableHighAccuracy: true, maximumAge: 10000 });
  };
  window.addEventListener('hashchange', () => { if (watchId !== null) navigator.geolocation.clearWatch(watchId); }, { once: true });
};

pages.assistant = async () => {
  app.innerHTML = `<h2>🤖 मराठी AI सहाय्यक</h2><div class="card chat"><div class="msgs" id="msgs"></div>
    <div class="chips" style="margin:.5rem 0 0">${['पुढील ग्रामसभा कधी आहे?', 'योजना कोणत्या आहेत?', 'पाणीपुरवठा वेळ', 'आपत्कालीन क्रमांक', 'माझी कर थकबाकी', 'दाखला कसा मिळवायचा?'].map(q => `<span class="chip" data-q="${q}">${q}</span>`).join('')}</div>
    <form id="chatForm"><input name="message" placeholder="तुमचा प्रश्न मराठीत लिहा…" autocomplete="off" required><button class="btn">पाठवा</button></form></div>`;
  const msgs = $('#msgs');
  const add = (t, cls) => { const d = document.createElement('div'); d.className = 'msg ' + cls; d.textContent = t; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; };
  add('नमस्कार! मी स्मार्ट ग्रामपंचायत सहाय्यक आहे. तुम्हाला काय माहिती हवी आहे?', 'bot');
  const ask = async text => {
    add(text, 'me');
    try { add((await api('/ai/ask', { method: 'POST', body: { message: text } })).reply, 'bot'); }
    catch (e) { add('⚠ ' + e.message, 'bot'); }
  };
  $('#chatForm').addEventListener('submit', e => { e.preventDefault(); const i = e.target.message; const t = i.value.trim(); i.value = ''; if (t) ask(t); });
  document.querySelectorAll('[data-q]').forEach(c => c.onclick = () => ask(c.dataset.q));
};

pages.notifications = async () => {
  if (needLogin()) return;
  const list = await api('/notifications');
  app.innerHTML = `<div class="row between"><h2>सूचना / Notifications</h2><button class="btn small" id="readAll">सर्व वाचले</button></div>` +
    (list.map(n => `<div class="card" style="${n.seen ? '' : 'border-left:4px solid var(--orange)'}">${esc(n.message)}<div class="muted">${fdate(n.createdAt)} · ${esc(n.type)}</div></div>`).join('') || '<div class="card muted">सूचना नाहीत</div>');
  $('#readAll').onclick = async () => { await api('/notifications/read-all', { method: 'POST' }); state.unread = 0; renderNav(); pages.notifications(); };
};

pages.admin = async () => {
  if (needLogin()) return;
  if (!isAdmin()) { app.innerHTML = '<div class="card err">प्रशासकीय खाते आवश्यक आहे</div>'; return; }
  let tab = sessionStorage.getItem('gp_tab') || 'complaints';
  const tabs = [['complaints', 'तक्रारी'], ['requests', 'अर्ज मंजुरी'], ['publish', can('manage') ? 'प्रकाशित करा' : 'सूचना प्रकाशित करा'], ['taxes', 'कर नोंदी'], ...(can('staff') ? [['staff', 'कर्मचारी खाती']] : [])];
if (!tabs.some(t => t[0] === tab)) tab = 'complaints';
  let body = '';
  if (tab === 'complaints') body = (await api('/complaints')).map(complaintCard).join('') || '<div class="card muted">तक्रारी नाहीत</div>';
  if (tab === 'requests') {
    const [apps, certs] = await Promise.all([can('manage') ? api('/applications') : [], api('/certificates')]);
    const act = (kind, id) => `<form class="row dform" data-kind="${kind}" data-id="${id}"><input name="notes" placeholder="Remarks" style="width:150px"><button class="btn small" name="status" value="APPROVED">Approve</button><button class="btn small red" name="status" value="REJECTED">Reject</button></form>`;
    body = `${can('manage') ? '' : '<div class="card muted">योजना अर्जांची मंजुरी ग्रामसेवक / सरपंच करतात.</div>'}<div class="card table-wrap" ${can('manage') ? '' : 'hidden'}><h3>योजना अर्ज</h3><table><tr><th>#</th><th>योजना</th><th>नागरिक</th><th>स्थिती</th><th>कृती</th></tr>
      ${apps.map(a => `<tr><td>${a.id}</td><td>${esc(a.schemeName)}</td><td>${esc(a.citizenName)}</td><td>${badge(a.status)}</td><td>${a.status === 'PENDING' ? act('applications', a.id) : esc(a.notes || '')}</td></tr>`).join('')}</table></div>
      <div class="card table-wrap"><h3>दाखले</h3><table><tr><th>#</th><th>प्रकार</th><th>नागरिक</th><th>स्थिती</th><th>कृती</th></tr>
      ${certs.map(c => `<tr><td>${c.id}</td><td>${esc(c.certificateType)}</td><td>${esc(c.citizenName)}</td><td>${badge(c.status)}</td><td>${c.status === 'PENDING' ? act('certificates', c.id) : esc(c.remarks || '')}</td></tr>`).join('')}</table></div>`;
  }
  if (tab === 'publish') {
    const sabhas = await api('/gramsabha');
    body = `<div class="grid g2">
      <div class="card"><h3>नवीन सूचना</h3>${mkForm('nForm', [{ label: 'शीर्षक', name: 'title', req: 1 }, { label: 'प्रकार', name: 'type', type: 'select', options: ['NOTICE', 'EMERGENCY', 'WATER', 'GARBAGE', 'JOB', 'DEVSTHAN'] }, { label: 'तपशील', name: 'body', type: 'textarea', req: 1 }], 'प्रकाशित करा (सर्वांना सूचना जाईल)')}</div>
      ${can('manage') ? `<div class="card"><h3>नवीन योजना</h3>${mkForm('sForm', [{ label: 'योजनेचे नाव', name: 'name', req: 1 }, { label: 'प्रकार', name: 'category' }, { label: 'वर्णन', name: 'description', type: 'textarea' }, { label: 'पात्रता', name: 'eligibility' }, { label: 'लाभ', name: 'benefits' }, { label: 'कागदपत्रे', name: 'documents' }], 'योजना जोडा')}</div>
      <div class="card"><h3>ग्रामसभा आयोजित करा</h3>${mkForm('gForm', [{ label: 'दिनांक', name: 'meetingDate', type: 'date', req: 1 }, { label: 'ठिकाण', name: 'venue', req: 1 }, { label: 'विषयसूची', name: 'agenda', type: 'textarea' }], 'जाहीर करा')}</div>
      <div class="card"><h3>इतिवृत्त व ठराव</h3>${mkForm('mForm', [{ label: 'सभा', name: 'id', type: 'select', options: sabhas.map(s => ({ v: s.id, l: fdate(s.meetingDate) })) }, { label: 'इतिवृत्त', name: 'minutes', type: 'textarea' }, { label: 'ठराव', name: 'resolutions', type: 'textarea' }], 'सेव्ह करा')}</div>
      <div class="card"><h3>नवीन विकासकाम</h3>${mkForm('wForm', [{ label: 'कामाचे नाव', name: 'name', req: 1 }, { label: 'वर्णन', name: 'description' }, { label: 'ठिकाण', name: 'location' }, { label: 'Latitude', name: 'latitude', type: 'number' }, { label: 'Longitude', name: 'longitude', type: 'number' }, { label: 'अंदाजपत्रक (₹)', name: 'budget', type: 'number', req: 1 }, { label: 'सुरुवात', name: 'startDate', type: 'date' }, { label: 'पूर्णता', name: 'endDate', type: 'date' }], 'काम जोडा')}</div>` : ''}</div>`;
  }
  if (tab === 'staff') {
const st = await api('/staff');
body = `<div class="grid g2"><div class="card table-wrap"><h3>पंचायत कर्मचारी खाती</h3><table><tr><th>नाव</th><th>भूमिका</th><th>Email</th><th></th></tr>${st.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(ROLE_LABEL[x.role])}</td><td>${esc(x.email)}</td><td>${x.role === 'SARPANCH' ? '' : `<button class="btn small red" data-del="${x.id}">काढा</button>`}</td></tr>`).join('')}</table></div>
<div class="card"><h3>नवीन खाते तयार करा</h3>${mkForm('stForm', [{ label: 'पूर्ण नाव', name: 'name', req: 1 }, { label: 'भूमिका', name: 'role', type: 'select', options: [{ v: 'GRAMSEVAK', l: 'ग्रामसेवक' }, { v: 'STAFF', l: 'ग्रामपंचायत कर्मचारी' }] }, { label: 'Email', name: 'email', type: 'email', req: 1 }, { label: 'Mobile', name: 'mobile' }, { label: 'Password (min 6)', name: 'password', type: 'password', req: 1 }], 'खाते तयार करा')}</div></div>`;
}
if (tab === 'taxes') {
    const t = await api('/taxes'); const cit = await api('/citizens');
    body = `<div class="card"><h3>नवीन कर जोडा (नागरिकाला लगेच दिसेल)</h3>${mkForm('tForm', [{ label: 'नागरिक', name: 'citizenId', type: 'select', options: [{ v: 'ALL', l: '— सर्व नागरिक —' }, ...cit.map(c => ({ v: c.id, l: c.name }))] }, { label: 'कराचा प्रकार', name: 'taxType', type: 'select', options: [{ v: 'PROPERTY', l: 'घरपट्टी' }, { v: 'WATER', l: 'पाणीपट्टी' }] }, { label: 'आर्थिक वर्ष', name: 'taxYear', req: 1 }, { label: 'रक्कम (₹)', name: 'amount', type: 'number', req: 1 }], 'कर जोडा')}</div>
    <div class="card table-wrap"><h3>नागरिक यादी (नवीन नोंदणी झालेले येथे दिसतात)</h3><table><tr><th>नाव</th><th>Mobile</th><th>कर नोंदी</th><th></th></tr>${cit.map(c => `<tr><td>${esc(c.name)} ${c.taxCount ? '' : '<span class="badge b-SUBMITTED">नवीन — कर नाही</span>'}</td><td>${esc(c.mobile)}</td><td>${c.taxCount}</td><td><button class="btn small" data-pick="${c.id}">या नागरिकाचा कर जोडा</button></td></tr>`).join('') || '<tr><td colspan="4" class="muted">नागरिक नाहीत</td></tr>'}</table></div>
    <div class="card table-wrap"><h3>सर्व कर नोंदी</h3><table><tr><th>नागरिक</th><th>प्रकार</th><th>वर्ष</th><th>रक्कम</th><th>स्थिती</th></tr>${t.map(x => `<tr><td>${esc(x.citizenName)}</td><td>${esc(x.taxType)}</td><td>${esc(x.taxYear)}</td><td>${money(x.amount)}</td><td>${x.paid ? 'PAID' : 'DUE'}</td></tr>`).join('')}</table></div>`;
  }
  app.innerHTML = `<h2>प्रशासन पॅनल</h2><div class="tabs">${tabs.map(([k, l]) => `<span class="chip ${k === tab ? 'on' : ''}" data-tab="${k}">${l}</span>`).join('')}</div>${body}`;
  document.querySelectorAll('[data-tab]').forEach(c => c.onclick = () => { sessionStorage.setItem('gp_tab', c.dataset.tab); pages.admin(); });
  bindComplaintForms(pages.admin);

  document.querySelectorAll('.dform').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    const status = e.submitter.value, key = f.dataset.kind === 'applications' ? 'notes' : 'remarks';
    try { await api(`/${f.dataset.kind}/${f.dataset.id}`, { method: 'PUT', body: { status, [key]: f.notes.value } }); toast('Updated'); pages.admin(); }
    catch (err) { toast(err.message, true); }
  }));
  const done = m => { toast(m); pages.admin(); };
  document.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { const f = $('#tForm select[name=citizenId]'); f.value = b.dataset.pick; f.scrollIntoView({ behavior: 'smooth', block: 'center' }); f.focus(); });
bind('tForm', async d => { const r = await api('/taxes', { method: 'POST', body: d }); done('कर जोडला — ' + r.count + ' नागरिकांना दिसेल'); });
bind('stForm', async d => { await api('/staff', { method: 'POST', body: d }); done('खाते तयार झाले'); });
document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { try { await api('/staff/' + b.dataset.del, { method: 'DELETE' }); done('खाते काढले'); } catch (e) { toast(e.message, true); } });
bind('nForm', async d => { await api('/notices', { method: 'POST', body: d }); done('सूचना प्रकाशित झाली'); });
  bind('sForm', async d => { await api('/schemes', { method: 'POST', body: clean(d) }); done('योजना जोडली'); });
  bind('gForm', async d => { await api('/gramsabha', { method: 'POST', body: clean(d) }); done('ग्रामसभा जाहीर केली'); });
  bind('mForm', async d => { await api(`/gramsabha/${d.id}/minutes`, { method: 'PUT', body: { minutes: d.minutes, resolutions: d.resolutions } }); done('इतिवृत्त सेव्ह झाले'); });
  bind('wForm', async d => {
    const b = clean(d);
    ['latitude', 'longitude', 'budget'].forEach(k => { if (b[k] !== undefined) b[k] = +b[k]; });
    await api('/works', { method: 'POST', body: b }); done('काम जोडले');
  });
};

// ---------------------------------------------------------------- router
async function route() {
  const [name, arg] = (location.hash.slice(2) || 'home').split('/');
  renderNav();
  $('#nav').classList.remove('open');
  window.scrollTo(0, 0);
  try { await (pages[name] || pages.home)(arg); }
  catch (e) { app.innerHTML = `<div class="card err">⚠ ${esc(e.message)}</div>`; }
  if (state.user) refreshUnread();
}

$('#menuBtn').onclick = () => $('#nav').classList.toggle('open');
window.addEventListener('hashchange', route);
route();
