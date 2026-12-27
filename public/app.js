const app = document.getElementById('app');
const toastRegion = document.getElementById('toast-region');
const state = { user: null, config: {}, page: 'dashboard', classes: [], students: [], attendance: null, attendanceClass: '', attendanceDate: '', reportRows: [] };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const bnDate = (date) => { try { return new Intl.DateTimeFormat('bn-BD', { day:'numeric', month:'long', year:'numeric' }).format(new Date(`${date}T12:00:00`)); } catch { return date; } };
async function api(url, options = {}) {
  const response = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { if (response.status === 401) { state.user = null; renderLogin(); } throw new Error(data.error || 'অনুরোধ সম্পন্ন করা যায়নি।'); }
  return data;
}
function toast(message, type = 'success') {
  const node = document.createElement('div'); node.className = `toast ${type}`; node.textContent = message; toastRegion.appendChild(node); setTimeout(() => node.remove(), 4600);
}
const isAdmin = () => state.user?.role === 'admin';
const isGuardian = () => state.user?.role === 'guardian';
const roleName = (role) => ({ admin:'অ্যাডমিন', teacher:'শিক্ষক', guardian:'অভিভাবক' }[role] || role);

async function start() {
  try {
    const [me, config] = await Promise.all([api('/api/me'), api('/api/config')]);
    state.user = me.user; state.config = config;
    if (state.user) await renderShell(); else renderLogin();
  } catch { renderLogin(); }
}
function renderLogin() {
  app.innerHTML = `<main class="login-wrap"><section class="login-card">
    <div class="brand-mark large">✓</div><div class="eyebrow">SCHOOL • MADRASA</div><h1>Smart Attendance</h1>
    <p class="muted login-copy">উপস্থিতি নিন সহজে, অভিভাবককে জানান সঙ্গে সঙ্গে।</p>
    <form id="login-form" class="stack-form"><label>ইউজারনেম<input name="username" autocomplete="username" required placeholder="আপনার ইউজারনেম"></label><label>পাসওয়ার্ড<input name="password" type="password" autocomplete="current-password" required placeholder="পাসওয়ার্ড"></label><button class="btn primary wide" type="submit">নিরাপদে লগইন করুন <span>→</span></button></form>
    <div class="demo-box"><div class="demo-title">ডেমো লগইন — এখনই পরীক্ষা করুন</div><div class="demo-line"><b>অ্যাডমিন</b><code>admin</code><code>Admin123!</code></div><div class="demo-line"><b>শিক্ষক ১</b><code>teacher1</code><code>Teacher123!</code></div><div class="demo-line"><b>শিক্ষক ২</b><code>teacher2</code><code>Teacher123!</code></div><div class="demo-line"><b>অভিভাবক</b><code>guardian1</code><code>Guardian123!</code></div><small>অভিভাবক ১–৩০: guardian1 থেকে guardian30 · একই পাসওয়ার্ড</small></div>
    <p class="login-foot">বাংলাদেশের স্কুল ও মাদ্রাসার জন্য তৈরি <span>●</span></p>
  </section></main>`;
  document.getElementById('login-form').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = new FormData(event.currentTarget); const button = event.currentTarget.querySelector('button'); button.disabled = true; button.textContent = 'লগইন হচ্ছে…';
    try { const result = await api('/api/login', { method:'POST', body: JSON.stringify({ username: form.get('username'), password: form.get('password') }) }); state.user = result.user; await renderShell(); }
    catch (error) { toast(error.message, 'error'); button.disabled = false; button.innerHTML = 'নিরাপদে লগইন করুন <span>→</span>'; }
  });
}
const menuItems = () => isGuardian() ? [['dashboard','ড্যাশবোর্ড','▦'],['reports','উপস্থিতির ইতিহাস','◷']] : [['dashboard','ড্যাশবোর্ড','▦'],['attendance','উপস্থিতি নিন','✓'],['students','শিক্ষার্থী','♧'],...(isAdmin() ? [['classes','শ্রেণি ও শিক্ষক','▤'],['messages','বার্তা লগ','↗']] : []),['reports','রিপোর্ট','◷']];
async function renderShell() {
  const menu = menuItems();
  if (!menu.some(item => item[0] === state.page)) state.page = 'dashboard';
  app.innerHTML = `<div class="app-shell"><aside class="sidebar"><a class="brand" href="#dashboard"><span class="brand-mark">✓</span><span><b>Smart Attendance</b><small>স্কুল ম্যানেজমেন্ট</small></span></a><div class="side-label">মেনু</div><nav>${menu.map(([key,label,icon]) => `<button class="nav-link ${state.page===key?'active':''}" data-page="${key}"><span class="nav-icon">${icon}</span>${label}</button>`).join('')}</nav><div class="sidebar-bottom"><div class="secure-note"><span>◈</span><div><b>আপনার তথ্য সুরক্ষিত</b><small>নিরাপদ সংযোগ চালু</small></div></div><button class="user-card" id="logout"><span class="avatar">${esc(state.user.name.slice(0,1))}</span><span class="user-meta"><b>${esc(state.user.name)}</b><small>${roleName(state.user.role)}</small></span><span class="logout-icon">↪</span></button></div></aside><main class="main"><header class="topbar"><button class="mobile-brand" data-page="dashboard"><span class="brand-mark">✓</span> Smart Attendance</button><div class="top-spacer"></div><span class="today-chip">◷ <span id="top-date"></span></span><button id="mobile-logout" class="mobile-logout" title="লগআউট">↪</button></header><div class="content" id="view"></div></main><nav class="mobile-nav">${menu.map(([key,label,icon]) => `<button class="${state.page===key?'active':''}" data-page="${key}"><span>${icon}</span><small>${label}</small></button>`).join('')}</nav></div>`;
  document.getElementById('top-date').textContent = new Intl.DateTimeFormat('bn-BD',{weekday:'short',day:'numeric',month:'short'}).format(new Date());
  app.querySelectorAll('[data-page]').forEach(btn => btn.addEventListener('click', () => { state.page = btn.dataset.page; renderShell(); }));
  document.getElementById('logout').addEventListener('click', logout); document.getElementById('mobile-logout').addEventListener('click', logout);
  await renderPage();
}
async function logout() { await api('/api/logout',{method:'POST'}).catch(()=>{}); state.user=null; renderLogin(); }
function pageHeader(title, subtitle, action = '') { return `<div class="page-heading"><div><div class="eyebrow">SMART ATTENDANCE</div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`; }
async function renderPage() {
  const view = document.getElementById('view'); if (!view) return;
  view.innerHTML = '<div class="loading"><span class="spinner"></span>লোড হচ্ছে…</div>';
  try {
    if (state.page === 'dashboard') await dashboard(view);
    else if (state.page === 'attendance') await attendancePage(view);
    else if (state.page === 'students') await studentsPage(view);
    else if (state.page === 'classes') await classesPage(view);
    else if (state.page === 'messages') await messagesPage(view);
    else if (state.page === 'reports') await reportsPage(view);
  } catch (error) { view.innerHTML = `<div class="empty-state"><div class="empty-icon">!</div><h3>তথ্য লোড করা যায়নি</h3><p>${esc(error.message)}</p><button class="btn secondary" onclick="location.reload()">আবার চেষ্টা করুন</button></div>`; }
}
async function dashboard(view) {
  const data = await api('/api/dashboard');
  if (data.guardian) {
    view.innerHTML = `${pageHeader('আসসালামু আলাইকুম 👋', 'আপনার সন্তানের উপস্থিতির সংক্ষিপ্ত বিবরণ')}
      <div class="section-title"><div><h2>আপনার সন্তান</h2><p>উপস্থিতির সর্বশেষ তথ্য</p></div></div><div class="child-grid">${data.students.map(s => `<article class="child-card"><div class="child-avatar">${esc(s.name.slice(0,1))}</div><div><h3>${esc(s.name)}</h3><p>রোল ${s.roll} · ${esc(s.className)}</p></div><span class="status-pill green">নিবন্ধিত</span></article>`).join('')}</div>
      <div class="section-title"><div><h2>সাম্প্রতিক উপস্থিতি</h2><p>সর্বশেষ ১০টি রেকর্ড</p></div><button class="text-button" data-page="reports">সম্পূর্ণ ইতিহাস →</button></div>${data.records.length ? `<div class="table-wrap"><table><thead><tr><th>তারিখ</th><th>শিক্ষার্থী</th><th>অবস্থা</th></tr></thead><tbody>${data.records.map(r=>`<tr><td>${bnDate(r.date)}</td><td>${esc(r.studentName)} · রোল ${r.roll}</td><td>${statusBadge(r.status)}</td></tr>`).join('')}</tbody></table></div>` : empty('এখনও উপস্থিতির রেকর্ড নেই','শিক্ষকেরা উপস্থিতি জমা দিলে এখানে দেখা যাবে।')}`;
    return;
  }
  const isTeacher = state.user.role === 'teacher';
  view.innerHTML = `${pageHeader(`স্বাগতম, ${esc(state.user.name.split(' ')[0])} 👋`, isTeacher ? 'আপনার শ্রেণির আজকের উপস্থিতির সারাংশ।' : 'আজকের উপস্থিতি এবং স্কুলের সার্বিক চিত্র এক নজরে।', `<button class="btn primary" data-page="attendance">＋ উপস্থিতি নিন</button>`)}
  <div class="stats-grid"><article class="stat-card"><div class="stat-top"><span>মোট শিক্ষার্থী</span><span class="stat-icon green-bg">♧</span></div><strong>${data.total}</strong><small>আপনার শ্রেণিসমূহে</small></article><article class="stat-card"><div class="stat-top"><span>আজ উপস্থিত</span><span class="stat-icon green-bg">✓</span></div><strong>${data.present}</strong><small class="good-text">উপস্থিত শিক্ষার্থী</small></article><article class="stat-card"><div class="stat-top"><span>আজ অনুপস্থিত</span><span class="stat-icon red-bg">−</span></div><strong>${data.absent}</strong><small class="bad-text">অভিভাবককে জানানো হয়েছে</small></article><article class="stat-card"><div class="stat-top"><span>আজ দেরিতে</span><span class="stat-icon yellow-bg">◷</span></div><strong>${data.late}</strong><small class="warn-text">দেরিতে উপস্থিত</small></article></div>
  <div class="section-title"><div><h2>আপনার শ্রেণিসমূহ</h2><p>${bnDate(data.date)} · আজকের উপস্থিতি নিতে শ্রেণি নির্বাচন করুন</p></div></div><div class="class-grid">${data.classes.map(c=>`<article class="class-card"><div class="class-card-icon">▤</div><div><h3>${esc(c.name)}</h3><p>উপস্থিতি রেকর্ড করুন</p></div><button class="circle-arrow" data-attend-class="${c.id}" aria-label="উপস্থিতি নিন">→</button></article>`).join('') || empty('কোনো শ্রেণি বরাদ্দ নেই','অ্যাডমিনের সঙ্গে যোগাযোগ করুন।')}</div>
  <div class="notice-card"><div class="notice-symbol">✉</div><div><b>অভিভাবক নোটিফিকেশন</b><p>${state.config.smsConfigured || state.config.whatsappConfigured ? 'এসএমএস / WhatsApp সংযোগ প্রস্তুত। উপস্থিতি জমা দিলে বার্তা যাবে।' : 'মেসেজ পাঠাতে Twilio SMS ও WhatsApp credentials .env ফাইলে যোগ করুন। লগে ব্যর্থ প্রচেষ্টা দেখা যাবে।'}</p></div><span class="connection-dot ${state.config.smsConfigured || state.config.whatsappConfigured?'online':''}"></span></div>`;
  view.querySelectorAll('[data-attend-class]').forEach(b=>b.addEventListener('click',()=>{state.attendanceClass=b.dataset.attendClass;state.page='attendance';renderShell();}));
  view.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>{state.page=b.dataset.page;renderShell();}));
}
function statusBadge(status) { return `<span class="status-pill ${status==='present'?'green':status==='absent'?'red':'yellow'}">${status==='present'?'উপস্থিত':status==='absent'?'অনুপস্থিত':'দেরিতে'}</span>`; }
function empty(title, text) { return `<div class="empty-state"><div class="empty-icon">⌕</div><h3>${title}</h3><p>${text}</p></div>`; }
async function getClasses() { state.classes = await api('/api/classes'); return state.classes; }
async function attendancePage(view) {
  const classes = await getClasses();
  if (!state.attendanceClass || !classes.some(c=>String(c.id)===String(state.attendanceClass))) state.attendanceClass = classes[0]?.id || '';
  if (!state.attendanceDate) state.attendanceDate = today();
  if (!state.attendanceClass) { view.innerHTML = `${pageHeader('উপস্থিতি নিন','আপনার শ্রেণির শিক্ষার্থীদের দৈনিক উপস্থিতি')} ${empty('শ্রেণি পাওয়া যায়নি','অ্যাডমিনকে শ্রেণি তৈরি ও বরাদ্দ করতে বলুন।')}`; return; }
  const selected = classes.find(c=>String(c.id)===String(state.attendanceClass));
  const data = await api(`/api/attendance?classId=${encodeURIComponent(state.attendanceClass)}&date=${encodeURIComponent(state.attendanceDate)}`); state.attendance = data;
  const locked = data.existing && !isAdmin();
  view.innerHTML = `${pageHeader('দৈনিক উপস্থিতি','শ্রেণি ও তারিখ বেছে নিয়ে শিক্ষার্থীদের অবস্থা চিহ্নিত করুন।')}
  <div class="attendance-toolbar"><label>শ্রেণি<select id="att-class">${classes.map(c=>`<option value="${c.id}" ${c.id===selected.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label><label>তারিখ<input id="att-date" type="date" value="${esc(state.attendanceDate)}" max="${today()}"></label><div class="attendance-count"><b>${data.students.length}</b><span>জন শিক্ষার্থী</span></div></div>
  ${data.existing?`<div class="inline-alert ${isAdmin()?'admin-alert':'locked-alert'}"><span>${isAdmin()?'✎':'✓'}</span><div><b>${isAdmin()?'আগের উপস্থিতি সম্পাদনা মোড':'আজকের উপস্থিতি জমা হয়েছে'}</b><small>${isAdmin()?'পরিবর্তন করলে সংরক্ষিত রেকর্ড আপডেট হবে।':'পরিবর্তনের জন্য অ্যাডমিনের অনুমতি প্রয়োজন।'}</small></div></div>`:''}
  <div class="attendance-actions"><button class="btn secondary" id="mark-all" ${locked?'disabled':''}>✓ সব Present করুন</button><span class="muted">তারপর প্রয়োজন অনুযায়ী Absent বা Late বেছে নিন</span><span class="actions-spacer"></span><span class="legend"><i class="dot green-dot"></i>উপস্থিত <i class="dot red-dot"></i>অনুপস্থিত <i class="dot yellow-dot"></i>দেরিতে</span></div>
  <div class="student-attendance-list">${data.students.map(s=>`<article class="attendance-row" data-student="${s.studentId}"><div class="student-identity"><span class="roll-tag">${s.roll}</span><div><b>${esc(s.name)}</b><small>রোল ${s.roll}</small></div></div><div class="status-buttons"><button class="status-button present ${s.status==='present'?'selected':''}" data-status="present" ${locked?'disabled':''}>✓ <span>Present</span></button><button class="status-button absent ${s.status==='absent'?'selected':''}" data-status="absent" ${locked?'disabled':''}>× <span>Absent</span></button><button class="status-button late ${s.status==='late'?'selected':''}" data-status="late" ${locked?'disabled':''}>◷ <span>Late</span></button></div></article>`).join('')}</div>
  <div class="submit-bar"><div class="submit-summary"><b>${data.students.filter(s=>s.status).length}/${data.students.length}</b><span>চিহ্নিত</span></div><button class="btn primary submit-attendance" id="submit-attendance" ${locked?'disabled':''}>${data.existing?'পরিবর্তন সংরক্ষণ করুন':'উপস্থিতি জমা ও বার্তা পাঠান'} <span>→</span></button></div>`;
  document.getElementById('att-class').addEventListener('change',e=>{state.attendanceClass=e.target.value;renderPage();}); document.getElementById('att-date').addEventListener('change',e=>{state.attendanceDate=e.target.value;renderPage();});
  document.getElementById('mark-all')?.addEventListener('click',()=>{ data.students.forEach(s=>s.status='present'); renderPage(); });
  view.querySelectorAll('.status-button').forEach(b=>b.addEventListener('click',()=>{const row=b.closest('.attendance-row'); const student=data.students.find(s=>s.studentId===Number(row.dataset.student)); student.status=b.dataset.status; row.querySelectorAll('.status-button').forEach(x=>x.classList.toggle('selected',x===b)); view.querySelector('.submit-summary').innerHTML=`<b>${data.students.filter(s=>s.status).length}/${data.students.length}</b><span>চিহ্নিত</span>`;}));
  document.getElementById('submit-attendance')?.addEventListener('click',async e=>{
    const button=e.currentTarget; const missing=data.students.filter(s=>!s.status); if(missing.length){toast(`${missing.length} জন শিক্ষার্থীর অবস্থা বাকি আছে।`,'error');return;}
    button.disabled=true;button.textContent='সংরক্ষণ ও বার্তা পাঠানো হচ্ছে…';
    try { const result=await api('/api/attendance',{method:'POST',body:JSON.stringify({classId:Number(state.attendanceClass),date:state.attendanceDate,edit:data.existing,records:data.students.map(s=>({studentId:s.studentId,status:s.status}))})}); toast(`উপস্থিতি সংরক্ষিত। ${result.sent}টি বার্তা পাঠানো হয়েছে, ${result.failed}টি ব্যর্থ।`,result.failed?'error':'success'); await renderPage(); }
    catch(error){toast(error.message,'error');button.disabled=false;button.innerHTML='আবার চেষ্টা করুন →';}
  });
}
async function studentsPage(view) {
  const [classes, students] = await Promise.all([getClasses(), api('/api/students')]); state.students=students;
  const addButton=isAdmin()?'<button id="add-student" class="btn primary">＋ শিক্ষার্থী যোগ করুন</button>':'';
  view.innerHTML=`${pageHeader(isGuardian()?'আমার সন্তান':'শিক্ষার্থী তালিকা',isGuardian()?'আপনার সন্তানের তথ্য':'নাম অথবা রোল নম্বর দিয়ে খুঁজুন।',addButton)}
  <div class="filter-bar"><div class="searchbox"><span>⌕</span><input id="student-search" placeholder="নাম বা রোল নম্বর খুঁজুন…"></div>${!isGuardian()?`<select id="student-class-filter"><option value="">সব শ্রেণি</option>${classes.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>`:''}<span class="result-count" id="student-count">${students.length} জন</span></div>
  <div class="table-wrap"><table><thead><tr><th>শিক্ষার্থীর নাম</th><th>রোল</th><th>শ্রেণি</th><th>অভিভাবক</th><th>মোবাইল</th></tr></thead><tbody id="student-rows">${studentRows(students)}</tbody></table></div>`;
  const search=document.getElementById('student-search'), filter=document.getElementById('student-class-filter');
  const update=()=>{const term=search.value.trim().toLowerCase(), classId=filter?.value||''; const rows=students.filter(s=>(s.name.toLowerCase().includes(term)||String(s.roll).includes(term))&&(!classId||String(s.classId)===classId)); document.getElementById('student-rows').innerHTML=studentRows(rows);document.getElementById('student-count').textContent=`${rows.length} জন`;};
  search.addEventListener('input',update);filter?.addEventListener('change',update);document.getElementById('add-student')?.addEventListener('click',()=>studentModal(classes));
}
function studentRows(rows){return rows.length?rows.map(s=>`<tr><td><div class="table-person"><span class="mini-avatar">${esc(s.name.slice(0,1))}</span><b>${esc(s.name)}</b></div></td><td><span class="roll-tag">${s.roll}</span></td><td>${esc(s.className)}</td><td>${esc(s.guardianName)}</td><td><a class="phone-link" href="tel:${esc(s.guardianMobile)}">${esc(s.guardianMobile)}</a></td></tr>`).join(''):`<tr><td colspan="5" class="table-empty">কোনো শিক্ষার্থী পাওয়া যায়নি।</td></tr>`;}
function studentModal(classes){
  const overlay=document.createElement('div');overlay.className='modal-backdrop';overlay.innerHTML=`<section class="modal"><div class="modal-head"><div><div class="eyebrow">STUDENT DIRECTORY</div><h2>নতুন শিক্ষার্থী যোগ করুন</h2></div><button class="close-modal" aria-label="বন্ধ করুন">×</button></div><form id="new-student" class="stack-form modal-form"><div class="form-grid"><label>শিক্ষার্থীর পূর্ণ নাম<input name="name" required placeholder="যেমন: আব্দুল্লাহ হাসান"></label><label>রোল নম্বর<input name="roll" type="number" min="1" required placeholder="1"></label><label>শ্রেণি<select name="classId" required>${classes.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label><div class="form-divider">অভিভাবকের তথ্য</div><label>অভিভাবকের নাম<input name="guardianName" required></label><label>মোবাইল নম্বর (SMS)<input name="guardianMobile" type="tel" required placeholder="01XXXXXXXXX"></label><label>WhatsApp নম্বর<input name="guardianWhatsapp" type="tel" required placeholder="01XXXXXXXXX"></label></div><div class="modal-actions"><button type="button" class="btn secondary cancel-modal">বাতিল</button><button class="btn primary" type="submit">শিক্ষার্থী সংরক্ষণ করুন</button></div></form></section>`;
  document.body.appendChild(overlay); const close=()=>overlay.remove();overlay.querySelectorAll('.close-modal,.cancel-modal').forEach(b=>b.addEventListener('click',close));overlay.addEventListener('click',e=>{if(e.target===overlay)close();});overlay.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const body=Object.fromEntries(f);body.roll=Number(body.roll);body.classId=Number(body.classId);try{await api('/api/students',{method:'POST',body:JSON.stringify(body)});close();toast('শিক্ষার্থী সফলভাবে যোগ করা হয়েছে।');renderPage();}catch(error){toast(error.message,'error');}});
}
async function classesPage(view){
  const [classes,teachers]=await Promise.all([getClasses(),api('/api/teachers')]);
  view.innerHTML=`${pageHeader('শ্রেণি ও শিক্ষক','শ্রেণি পরিচালনা করুন এবং শিক্ষকদের শ্রেণি বরাদ্দ দিন.')}
  <div class="section-title"><div><h2>শ্রেণি তালিকা</h2><p>বাংলাদেশের মাধ্যমিক শ্রেণি ৬–১০ · সেকশন A/B</p></div></div><div class="table-wrap"><table><thead><tr><th>শ্রেণি</th><th>শিক্ষার্থী</th><th>স্ট্যাটাস</th></tr></thead><tbody>${classes.map(c=>`<tr><td><b>${esc(c.name)}</b></td><td>${c.students} জন</td><td><span class="status-pill green">সক্রিয়</span></td></tr>`).join('')}</tbody></table></div>
  ${isAdmin()?`<div class="management-grid"><section class="panel"><div class="panel-heading"><span class="panel-icon">＋</span><div><h2>শ্রেণি যোগ করুন</h2><p>নতুন শ্রেণি ও সেকশন তৈরি করুন</p></div></div><form id="new-class" class="inline-form"><label>শ্রেণি<select name="grade">${[6,7,8,9,10].map(g=>`<option value="${g}">Class ${g}</option>`).join('')}</select></label><label>সেকশন<select name="section"><option>A</option><option>B</option></select></label><button class="btn primary">তৈরি করুন</button></form></section>
  <section class="panel"><div class="panel-heading"><span class="panel-icon blue">♙</span><div><h2>শিক্ষক অ্যাকাউন্ট</h2><p>শিক্ষক তৈরি করে শ্রেণি বরাদ্দ দিন</p></div></div><form id="new-teacher" class="stack-form compact-form"><div class="form-grid"><label>শিক্ষকের নাম<input name="name" required></label><label>ইউজারনেম<input name="username" required></label><label>অস্থায়ী পাসওয়ার্ড<input name="password" type="password" minlength="8" required></label><fieldset class="class-checks"><legend>বরাদ্দ শ্রেণি</legend>${classes.map(c=>`<label><input type="checkbox" name="classIds" value="${c.id}"> ${esc(c.name)}</label>`).join('')}</fieldset></div><button class="btn primary">শিক্ষক তৈরি করুন</button></form><div class="teacher-list"><b>শিক্ষক অ্যাকাউন্টসমূহ</b>${teachers.map(t=>`<span>${esc(t.name)} <small>@${esc(t.username)}</small></span>`).join('')}</div></section></div>`:''}`;
  document.getElementById('new-class')?.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api('/api/classes',{method:'POST',body:JSON.stringify({grade:Number(f.get('grade')),section:f.get('section')})});toast('নতুন শ্রেণি তৈরি হয়েছে।');renderPage();}catch(error){toast(error.message,'error');}});
  document.getElementById('new-teacher')?.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api('/api/teachers',{method:'POST',body:JSON.stringify({name:f.get('name'),username:f.get('username'),password:f.get('password'),classIds:f.getAll('classIds').map(Number)})});toast('শিক্ষক অ্যাকাউন্ট তৈরি হয়েছে।');renderPage();}catch(error){toast(error.message,'error');}});
}
async function messagesPage(view){
  const rows=await api('/api/messages');
  view.innerHTML=`${pageHeader('মেসেজ লগ','অভিভাবকদের কাছে পাঠানো SMS ও WhatsApp বার্তার অবস্থা।')}<div class="integration-notice ${state.config.smsConfigured||state.config.whatsappConfigured?'configured':''}"><span>✉</span><div><b>${state.config.smsConfigured||state.config.whatsappConfigured?'মেসেজ গেটওয়ে সংযুক্ত':'Twilio সংযোগ প্রয়োজন'}</b><p>${state.config.smsConfigured?'SMS প্রস্তুত':'SMS সেটআপ নেই'} · ${state.config.whatsappConfigured?'WhatsApp প্রস্তুত':'WhatsApp সেটআপ নেই'} · credentials .env-এ TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER, TWILIO_WHATSAPP_FROM</p></div></div><div class="filter-bar"><div class="searchbox"><span>⌕</span><input id="message-search" placeholder="শিক্ষার্থী বা নম্বর খুঁজুন…"></div><select id="message-status"><option value="">সব অবস্থা</option><option>Sent</option><option>Failed</option></select><span class="result-count">${rows.length}টি বার্তা</span></div><div class="table-wrap"><table><thead><tr><th>শিক্ষার্থী / সময়</th><th>অভিভাবক নম্বর</th><th>ধরন</th><th>চ্যানেল</th><th>অবস্থা</th><th>বার্তা</th></tr></thead><tbody id="message-rows">${messageRows(rows)}</tbody></table></div>`;
  let current=rows; const update=()=>{const term=document.getElementById('message-search').value.toLowerCase(),status=document.getElementById('message-status').value;current=rows.filter(r=>(r.studentName.toLowerCase().includes(term)||r.guardianNumber.includes(term))&&(!status||r.status===status));document.getElementById('message-rows').innerHTML=messageRows(current);};document.getElementById('message-search').addEventListener('input',update);document.getElementById('message-status').addEventListener('change',update);
}
function messageRows(rows){return rows.length?rows.map(r=>`<tr><td><b>${esc(r.studentName)}</b><small class="cell-sub">${new Date(r.createdAt+'Z').toLocaleString('bn-BD')}</small></td><td>${esc(r.guardianNumber)}</td><td>${statusBadge(r.messageType)}</td><td><span class="channel-tag">${r.channel==='SMS'?'SMS':'WhatsApp'}</span></td><td><span class="status-pill ${r.status==='Sent'?'green':'red'}">${r.status==='Sent'?'✓ Sent':'! Failed'}</span>${r.status==='Failed'?`<small class="cell-sub error-detail">${esc(r.detail)}</small>`:''}</td><td><button class="text-button message-preview" data-message="${encodeURIComponent(r.message)}">বার্তা দেখুন ↗</button></td></tr>`).join(''):`<tr><td colspan="6" class="table-empty">এখনও কোনো বার্তা লগ নেই।</td></tr>`;}
async function reportsPage(view){
  const classes=await getClasses(), month=new Date().toISOString().slice(0,7); const rows=await api(`/api/reports?month=${month}`);state.reportRows=rows;
  const grouped=new Map(); rows.forEach(r=>{const key=r.studentId; if(!grouped.has(key))grouped.set(key,{...r,total:0,present:0,absent:0,late:0});const g=grouped.get(key);g.total++;g[r.status]++;});
  const summary=[...grouped.values()].map(s=>({...s,percentage:s.total?Math.round(((s.present+s.late)/s.total)*100):0}));
  view.innerHTML=`${pageHeader(isGuardian()?'উপস্থিতির ইতিহাস':'মাসিক রিপোর্ট',isGuardian()?'আপনার সন্তানের মাসভিত্তিক উপস্থিতির বিবরণ':'শ্রেণি বা শিক্ষার্থী অনুযায়ী উপস্থিতির হার দেখুন।')}<div class="report-filters"><label>মাস<input type="month" id="report-month" value="${month}"></label>${!isGuardian()?`<label>শ্রেণি<select id="report-class"><option value="">সব শ্রেণি</option>${classes.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label><label>শিক্ষার্থী<select id="report-student"><option value="">সব শিক্ষার্থী</option>${state.students.length?state.students.map(s=>`<option value="${s.id}">${esc(s.name)} · ${esc(s.className)}</option>`).join(''):''}</select></label>`:''}</div><div id="report-content">${reportSummary(summary,rows)}</div>`;
  async function load(){const m=document.getElementById('report-month').value, c=document.getElementById('report-class')?.value||'',s=document.getElementById('report-student')?.value||'';const data=await api(`/api/reports?month=${m}&classId=${c}&studentId=${s}`);const map=new Map();data.forEach(r=>{if(!map.has(r.studentId))map.set(r.studentId,{...r,total:0,present:0,absent:0,late:0});const g=map.get(r.studentId);g.total++;g[r.status]++;});document.getElementById('report-content').innerHTML=reportSummary([...map.values()].map(x=>({...x,percentage:Math.round(((x.present+x.late)/x.total)*100)})),data);}
  document.getElementById('report-month').addEventListener('change',load);document.getElementById('report-class')?.addEventListener('change',load);document.getElementById('report-student')?.addEventListener('change',load);
}
function reportSummary(summary,rows){return `<div class="report-kpis"><div><small>রেকর্ডকৃত উপস্থিতি</small><b>${rows.length}</b></div><div><small>শিক্ষার্থী</small><b>${summary.length}</b></div><div><small>গড় উপস্থিতির হার</small><b>${summary.length?Math.round(summary.reduce((n,s)=>n+s.percentage,0)/summary.length):0}%</b></div></div><div class="table-wrap"><table><thead><tr><th>শিক্ষার্থী</th><th>শ্রেণি</th><th>উপস্থিত</th><th>অনুপস্থিত</th><th>দেরিতে</th><th>উপস্থিতির হার</th></tr></thead><tbody>${summary.length?summary.map(s=>`<tr><td><div class="table-person"><span class="mini-avatar">${esc(s.name.slice(0,1))}</span><b>${esc(s.name)}</b></div></td><td>${esc(s.className)}</td><td><span class="good-text">${s.present}</span></td><td><span class="bad-text">${s.absent}</span></td><td><span class="warn-text">${s.late}</span></td><td><div class="percent-cell"><div class="progress"><i style="width:${s.percentage}%"></i></div><b>${s.percentage}%</b></div></td></tr>`).join(''):`<tr><td colspan="6" class="table-empty">এই মাসে কোনো উপস্থিতির তথ্য নেই।</td></tr>`}</tbody></table></div>`;}

document.addEventListener('click', (event) => { const button=event.target.closest('.message-preview'); if(button){const overlay=document.createElement('div');overlay.className='modal-backdrop';overlay.innerHTML=`<section class="modal message-modal"><div class="modal-head"><h2>অভিভাবককে পাঠানো বার্তা</h2><button class="close-modal">×</button></div><div class="message-bubble">${esc(decodeURIComponent(button.dataset.message))}</div><button class="btn secondary close-bottom">বন্ধ করুন</button></section>`;document.body.appendChild(overlay);overlay.querySelectorAll('.close-modal,.close-bottom').forEach(b=>b.addEventListener('click',()=>overlay.remove()));overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove();});}});
start();
