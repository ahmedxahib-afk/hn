require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const session = require('express-session');
const SQLiteStoreFactory = require('connect-sqlite3')(session);
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 3000;
const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, 'smart-attendance.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','teacher','guardian')),
  guardian_id INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(guardian_id) REFERENCES guardians(id)
);
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  grade INTEGER NOT NULL,
  section TEXT NOT NULL,
  name TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS guardians (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  roll INTEGER NOT NULL,
  class_id INTEGER NOT NULL,
  guardian_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(class_id) REFERENCES classes(id),
  FOREIGN KEY(guardian_id) REFERENCES guardians(id),
  UNIQUE(class_id, roll)
);
CREATE TABLE IF NOT EXISTS teacher_classes (
  teacher_id INTEGER NOT NULL,
  class_id INTEGER NOT NULL,
  PRIMARY KEY(teacher_id, class_id),
  FOREIGN KEY(teacher_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(class_id) REFERENCES classes(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  class_id INTEGER NOT NULL,
  attendance_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('present','absent','late')),
  marked_by INTEGER NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(student_id) REFERENCES students(id),
  FOREIGN KEY(class_id) REFERENCES classes(id),
  FOREIGN KEY(marked_by) REFERENCES users(id),
  UNIQUE(student_id, attendance_date)
);
CREATE TABLE IF NOT EXISTS message_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  guardian_number TEXT NOT NULL,
  channel TEXT NOT NULL,
  message_type TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('Sent','Failed')),
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(student_id) REFERENCES students(id)
);
`);

const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
function seed() {
  if (count('classes') === 0) {
    const addClass = db.prepare('INSERT INTO classes (grade, section, name) VALUES (?, ?, ?)');
    for (const [grade, section] of [[6, 'A'], [7, 'A'], [8, 'A']]) addClass.run(grade, section, `Class ${grade} · Section ${section}`);
  }
  if (count('users') === 0) {
    const pass = (value) => bcrypt.hashSync(value, 10);
    const addUser = db.prepare('INSERT INTO users (username,password_hash,full_name,role) VALUES (?,?,?,?)');
    addUser.run('admin', pass('Admin123!'), 'School Administrator', 'admin');
    const t1 = addUser.run('teacher1', pass('Teacher123!'), 'Rahima Akter', 'teacher').lastInsertRowid;
    const t2 = addUser.run('teacher2', pass('Teacher123!'), 'Abdul Karim', 'teacher').lastInsertRowid;
    const classRows = db.prepare('SELECT id, grade FROM classes ORDER BY grade').all();
    db.prepare('INSERT INTO teacher_classes (teacher_id,class_id) VALUES (?,?)').run(t1, classRows[0].id);
    db.prepare('INSERT INTO teacher_classes (teacher_id,class_id) VALUES (?,?)').run(t2, classRows[1].id);
    db.prepare('INSERT INTO teacher_classes (teacher_id,class_id) VALUES (?,?)').run(t2, classRows[2].id);
    const addGuardian = db.prepare('INSERT INTO guardians (name,mobile,whatsapp) VALUES (?,?,?)');
    const addStudent = db.prepare('INSERT INTO students (name,roll,class_id,guardian_id) VALUES (?,?,?,?)');
    const addGuardianUser = db.prepare('INSERT INTO users (username,password_hash,full_name,role,guardian_id) VALUES (?,?,?,?,?)');
    const names = ['Ayesha Rahman','Mohammad Hasan','Nusrat Jahan','Sakib Ahmed','Fatima Akter','Tanvir Hossain','Sumaiya Islam','Rafiul Karim','Mim Sultana','Nayeem Chowdhury','Jannatul Ferdous','Arif Mahmud','Tasmia Haque','Siam Uddin','Nabila Yasmin','Rayan Kabir','Maliha Noor','Shakil Ahmed','Anika Tasnim','Fahim Rahman','Sadia Afrin','Imran Hossain','Tanjila Akter','Mahin Islam','Rukaiya Begum','Sabbir Alam','Sharmin Sultana','Rakib Hasan','Mst. Lamia Khatun','Omar Faruk'];
    const guardianNames = ['Abdul Rahman','Momena Begum','Jamal Uddin','Shahana Akter','Rafiqul Islam','Nasima Khatun'];
    for (let i = 0; i < 30; i++) {
      const guardianName = guardianNames[i % guardianNames.length];
      const number = `017${String(10000000 + i).slice(-8)}`;
      const gid = addGuardian.run(guardianName, number, number).lastInsertRowid;
      const classId = classRows[Math.floor(i / 10)].id;
      addStudent.run(names[i], (i % 10) + 1, classId, gid);
      addGuardianUser.run(`guardian${i + 1}`, pass('Guardian123!'), guardianName, 'guardian', gid);
    }
  }
}
seed();

app.use(express.json({ limit: '1mb' }));
app.set('trust proxy', 1);
app.use(session({
  store: new SQLiteStoreFactory({ db: 'sessions.sqlite', dir: dataDir }),
  secret: process.env.SESSION_SECRET || 'replace-this-secret-before-deployment',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 8 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, 'public')));

const schoolName = process.env.SCHOOL_NAME || 'আল-আমিন স্কুল ও মাদ্রাসা';
const userView = (u) => ({ id: u.id, username: u.username, name: u.full_name, role: u.role, guardianId: u.guardian_id || null });
function auth(req, res, next) { if (!req.session.user) return res.status(401).json({ error: 'অনুগ্রহ করে লগইন করুন।' }); next(); }
function role(...roles) { return (req, res, next) => roles.includes(req.session.user?.role) ? next() : res.status(403).json({ error: 'এই কাজের অনুমতি নেই।' }); }
function canTeach(user, classId) {
  if (user.role === 'admin') return true;
  return !!db.prepare('SELECT 1 FROM teacher_classes WHERE teacher_id=? AND class_id=?').get(user.id, classId);
}
function classAccess(req, res, classId) { if (!canTeach(req.session.user, Number(classId))) { res.status(403).json({ error: 'এই শ্রেণিতে আপনার অনুমতি নেই।' }); return false; } return true; }
function today() { return new Date().toISOString().slice(0, 10); }
function studentQuery(where = '', params = []) {
  return db.prepare(`SELECT s.id,s.name,s.roll,s.class_id AS classId,c.name AS className,c.grade,c.section,
    g.id AS guardianId,g.name AS guardianName,g.mobile AS guardianMobile,g.whatsapp AS guardianWhatsapp
    FROM students s JOIN classes c ON c.id=s.class_id JOIN guardians g ON g.id=s.guardian_id ${where} ORDER BY c.grade,c.section,s.roll`).all(...params);
}

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE username=?').get(String(username || '').trim());
  if (!user || !bcrypt.compareSync(String(password || ''), user.password_hash)) return res.status(401).json({ error: 'ব্যবহারকারীর নাম অথবা পাসওয়ার্ড সঠিক নয়।' });
  req.session.user = userView(user);
  res.json({ user: req.session.user });
});
app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get('/api/me', (req, res) => res.json({ user: req.session.user || null }));
app.get('/api/config', (req, res) => res.json({ schoolName, smsConfigured: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER), whatsappConfigured: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM) }));

app.get('/api/classes', auth, (req, res) => {
  let rows = db.prepare('SELECT c.id,c.grade,c.section,c.name,COUNT(s.id) AS students FROM classes c LEFT JOIN students s ON s.class_id=c.id GROUP BY c.id ORDER BY c.grade,c.section').all();
  if (req.session.user.role === 'teacher') rows = rows.filter(c => canTeach(req.session.user, c.id));
  if (req.session.user.role === 'guardian') rows = rows.filter(c => db.prepare('SELECT 1 FROM students WHERE class_id=? AND guardian_id=?').get(c.id, req.session.user.guardianId));
  res.json(rows);
});
app.post('/api/classes', auth, role('admin'), (req, res) => {
  const grade = Number(req.body.grade), section = String(req.body.section || '').toUpperCase();
  if (![6,7,8,9,10].includes(grade) || !['A','B'].includes(section)) return res.status(400).json({ error: 'শ্রেণি ৬–১০ এবং সেকশন A অথবা B নির্বাচন করুন।' });
  try { const result = db.prepare('INSERT INTO classes (grade,section,name) VALUES (?,?,?)').run(grade, section, `Class ${grade} · Section ${section}`); res.status(201).json({ id: result.lastInsertRowid }); }
  catch { res.status(409).json({ error: 'এই শ্রেণি ও সেকশন আগে থেকেই আছে।' }); }
});
app.get('/api/teachers', auth, role('admin'), (req, res) => res.json(db.prepare("SELECT id,username,full_name AS name FROM users WHERE role='teacher' ORDER BY full_name").all()));
app.post('/api/teachers', auth, role('admin'), (req, res) => {
  const { name, username, password, classIds = [] } = req.body || {};
  if (!name || !username || !password || password.length < 8) return res.status(400).json({ error: 'নাম, ইউজারনেম এবং কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন।' });
  try {
    const id = db.prepare("INSERT INTO users (username,password_hash,full_name,role) VALUES (?,?,?,'teacher')").run(username.trim(), bcrypt.hashSync(password, 10), name.trim()).lastInsertRowid;
    const add = db.prepare('INSERT OR IGNORE INTO teacher_classes (teacher_id,class_id) VALUES (?,?)');
    classIds.forEach(cid => add.run(id, Number(cid)));
    res.status(201).json({ id });
  } catch { res.status(409).json({ error: 'এই ইউজারনেমটি ব্যবহৃত হয়েছে।' }); }
});
app.get('/api/students', auth, (req, res) => {
  const { role: currentRole, guardianId } = req.session.user;
  if (currentRole === 'guardian') return res.json(studentQuery('WHERE s.guardian_id=?', [guardianId]));
  const { q = '', classId = '' } = req.query;
  let rows = studentQuery('WHERE (s.name LIKE ? OR CAST(s.roll AS TEXT) LIKE ?)', [`%${q}%`, `%${q}%`]);
  if (classId) rows = rows.filter(s => s.classId === Number(classId));
  if (currentRole === 'teacher') rows = rows.filter(s => canTeach(req.session.user, s.classId));
  res.json(rows);
});
app.post('/api/students', auth, role('admin'), (req, res) => {
  const { name, roll, classId, guardianName, guardianMobile, guardianWhatsapp } = req.body || {};
  if (!name || !Number.isInteger(Number(roll)) || !classAccess(req, res, classId)) return res.status(400).json({ error: 'শিক্ষার্থীর তথ্য এবং বৈধ শ্রেণি দিন।' });
  if (!guardianName || !guardianMobile || !guardianWhatsapp) return res.status(400).json({ error: 'অভিভাবকের নাম ও দুটি ফোন নম্বর দিন।' });
  const tx = db.transaction(() => {
    const gid = db.prepare('INSERT INTO guardians (name,mobile,whatsapp) VALUES (?,?,?)').run(guardianName.trim(), guardianMobile.trim(), guardianWhatsapp.trim()).lastInsertRowid;
    const sid = db.prepare('INSERT INTO students (name,roll,class_id,guardian_id) VALUES (?,?,?,?)').run(name.trim(), Number(roll), Number(classId), gid).lastInsertRowid;
    return sid;
  });
  try { res.status(201).json({ id: tx() }); } catch (e) { res.status(409).json({ error: e.message.includes('UNIQUE') ? 'এই শ্রেণিতে এই রোল নম্বরটি আগে থেকেই আছে।' : 'শিক্ষার্থী যোগ করা যায়নি।' }); }
});

app.get('/api/dashboard', auth, (req, res) => {
  const user = req.session.user;
  if (user.role === 'guardian') {
    const kids = studentQuery('WHERE s.guardian_id=?', [user.guardianId]);
    const records = db.prepare('SELECT a.attendance_date AS date,a.status,s.name AS studentName,s.roll FROM attendance a JOIN students s ON s.id=a.student_id WHERE s.guardian_id=? ORDER BY a.attendance_date DESC LIMIT 10').all(user.guardianId);
    return res.json({ guardian: true, students: kids, records });
  }
  let ids = db.prepare('SELECT id FROM classes').all().map(x => x.id);
  if (user.role === 'teacher') ids = db.prepare('SELECT class_id AS id FROM teacher_classes WHERE teacher_id=?').all(user.id).map(x => x.id);
  const total = ids.length ? db.prepare(`SELECT COUNT(*) n FROM students WHERE class_id IN (${ids.map(() => '?').join(',')})`).get(...ids).n : 0;
  const stats = { total, present: 0, absent: 0, late: 0 };
  if (ids.length) {
    const rows = db.prepare(`SELECT status,COUNT(*) n FROM attendance WHERE attendance_date=? AND class_id IN (${ids.map(() => '?').join(',')}) GROUP BY status`).all(today(), ...ids);
    rows.forEach(r => stats[r.status] = r.n);
  }
  const classList = ids.length ? db.prepare(`SELECT id,name,grade,section FROM classes WHERE id IN (${ids.map(() => '?').join(',')}) ORDER BY grade`).all(...ids) : [];
  res.json({ ...stats, classes: classList, date: today() });
});

app.get('/api/attendance', auth, (req, res) => {
  const classId = Number(req.query.classId), date = req.query.date || today();
  if (!classAccess(req, res, classId)) return;
  const rows = db.prepare(`SELECT s.id AS studentId,s.name,s.roll,a.status,a.id AS attendanceId
    FROM students s LEFT JOIN attendance a ON a.student_id=s.id AND a.attendance_date=?
    WHERE s.class_id=? ORDER BY s.roll`).all(date, classId);
  res.json({ date, classId, existing: rows.some(r => r.attendanceId), students: rows.map(r => ({ ...r, status: r.status || null })) });
});
async function sendTwilio(channel, to, message) {
  const sid = process.env.TWILIO_ACCOUNT_SID, token = process.env.TWILIO_AUTH_TOKEN;
  const from = channel === 'SMS' ? process.env.TWILIO_FROM_NUMBER : process.env.TWILIO_WHATSAPP_FROM;
  if (!sid || !token || !from) throw new Error(`${channel} provider is not configured`);
  const normalize = (num) => { let n = String(num).replace(/[^\d+]/g, ''); if (n.startsWith('01')) n = '+88' + n; else if (!n.startsWith('+')) n = '+' + n; return n; };
  const dest = normalize(to);
  const form = new URLSearchParams({ To: channel === 'WHATSAPP' ? `whatsapp:${dest}` : dest, From: channel === 'WHATSAPP' ? `whatsapp:${from.replace(/^whatsapp:/, '')}` : from, Body: message });
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: form });
  if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.message || `Twilio returned ${response.status}`); }
  return response.json();
}
const banglaDate = (iso) => new Intl.DateTimeFormat('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' }).format(new Date(`${iso}T12:00:00+06:00`));
function attendanceMessage(student, status, date) {
  if (status === 'present') return `আসসালামু আলাইকুম, আপনার সন্তান ${student.name}, রোল ${student.roll}, আজ ${banglaDate(date)} তারিখে ক্লাসে উপস্থিত হয়েছে। - ${schoolName}`;
  if (status === 'absent') return `আসসালামু আলাইকুম, আপনার সন্তান ${student.name}, রোল ${student.roll}, আজ ${banglaDate(date)} তারিখে ক্লাসে অনুপস্থিত। অনুগ্রহ করে কারণ জানান। - ${schoolName}`;
  return `আসসালামু আলাইকুম, আপনার সন্তান ${student.name} আজ দেরি করে ক্লাসে উপস্থিত হয়েছে। - ${schoolName}`;
}
app.post('/api/attendance', auth, role('admin','teacher'), async (req, res) => {
  const { classId, date = today(), records, edit = false } = req.body || {};
  if (!classAccess(req, res, classId)) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(records) || !records.length) return res.status(400).json({ error: 'তারিখ ও উপস্থিতির তালিকা সঠিক নয়।' });
  const existing = db.prepare('SELECT COUNT(*) n FROM attendance WHERE class_id=? AND attendance_date=?').get(classId, date).n;
  if (existing && (!edit || req.session.user.role !== 'admin')) return res.status(409).json({ error: 'এই তারিখের উপস্থিতি ইতিমধ্যে জমা হয়েছে। সম্পাদনার জন্য অ্যাডমিনের অনুমতি প্রয়োজন।' });
  const valid = records.every(r => ['present','absent','late'].includes(r.status));
  if (!valid) return res.status(400).json({ error: 'প্রতিটি শিক্ষার্থীর উপস্থিতির অবস্থা নির্বাচন করুন।' });
  const classStudents = db.prepare('SELECT id FROM students WHERE class_id=?').all(classId).map(s => s.id);
  if (records.length !== classStudents.length || records.some(r => !classStudents.includes(Number(r.studentId)))) return res.status(400).json({ error: 'এই শ্রেণির সব শিক্ষার্থীর উপস্থিতি দিতে হবে।' });
  const tx = db.transaction(() => {
    const upsert = db.prepare(`INSERT INTO attendance (student_id,class_id,attendance_date,status,marked_by) VALUES (?,?,?,?,?)
      ON CONFLICT(student_id,attendance_date) DO UPDATE SET status=excluded.status,marked_by=excluded.marked_by,updated_at=CURRENT_TIMESTAMP`);
    records.forEach(r => upsert.run(Number(r.studentId), Number(classId), date, r.status, req.session.user.id));
  });
  try { tx(); } catch { return res.status(500).json({ error: 'উপস্থিতি সংরক্ষণ করা যায়নি।' }); }
  const details = [];
  for (const record of records) {
    const s = db.prepare('SELECT s.id,s.name,s.roll,g.mobile,g.whatsapp FROM students s JOIN guardians g ON g.id=s.guardian_id WHERE s.id=?').get(Number(record.studentId));
    const message = attendanceMessage(s, record.status, date);
    for (const [channel, number] of [['SMS', s.mobile], ['WHATSAPP', s.whatsapp]]) {
      let status = 'Failed', detail = '';
      try { await sendTwilio(channel, number, message); status = 'Sent'; detail = 'Provider accepted message'; }
      catch (error) { detail = error.message; }
      db.prepare('INSERT INTO message_logs (student_id,guardian_number,channel,message_type,message,status,detail) VALUES (?,?,?,?,?,?,?)').run(s.id, number, channel, record.status, message, status, detail);
      details.push({ student: s.name, channel, status });
    }
  }
  res.json({ ok: true, messages: details, sent: details.filter(x => x.status === 'Sent').length, failed: details.filter(x => x.status === 'Failed').length });
});

app.get('/api/messages', auth, role('admin'), (req, res) => {
  const { q = '', status = '' } = req.query;
  const rows = db.prepare(`SELECT m.id,s.name AS studentName,m.guardian_number AS guardianNumber,m.channel,m.message_type AS messageType,m.status,m.detail,m.message,m.created_at AS createdAt
    FROM message_logs m JOIN students s ON s.id=m.student_id WHERE (s.name LIKE ? OR m.guardian_number LIKE ?) AND (?='' OR m.status=?) ORDER BY m.id DESC LIMIT 500`).all(`%${q}%`,`%${q}%`,status,status);
  res.json(rows);
});
app.get('/api/reports', auth, (req, res) => {
  const { month = today().slice(0,7), classId = '', studentId = '' } = req.query;
  const user = req.session.user;
  if (user.role === 'guardian') {
    const rows = db.prepare(`SELECT s.id AS studentId,s.name,s.roll,c.name AS className,a.attendance_date AS date,a.status FROM attendance a JOIN students s ON s.id=a.student_id JOIN classes c ON c.id=s.class_id WHERE s.guardian_id=? AND a.attendance_date LIKE ? ORDER BY a.attendance_date DESC`).all(user.guardianId, `${month}%`);
    return res.json(rows);
  }
  let clauses = ['a.attendance_date LIKE ?'], params = [`${month}%`];
  if (classId) { clauses.push('s.class_id=?'); params.push(Number(classId)); }
  if (studentId) { clauses.push('s.id=?'); params.push(Number(studentId)); }
  let rows = db.prepare(`SELECT s.id AS studentId,s.name,s.roll,c.id AS classId,c.name AS className,a.attendance_date AS date,a.status FROM attendance a JOIN students s ON s.id=a.student_id JOIN classes c ON c.id=s.class_id WHERE ${clauses.join(' AND ')} ORDER BY c.grade,s.roll,a.attendance_date DESC`).all(...params);
  if (user.role === 'teacher') rows = rows.filter(r => canTeach(user, r.classId));
  res.json(rows);
});

db.exec(`
CREATE TABLE IF NOT EXISTS class_fees(class_id INTEGER PRIMARY KEY, amount INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS fee_payments(id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL, month TEXT NOT NULL, amount INTEGER NOT NULL, paid_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(student_id,month));
CREATE TABLE IF NOT EXISTS subjects(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, sort INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS results(id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL, exam TEXT NOT NULL, subject_id INTEGER NOT NULL, marks REAL NOT NULL, UNIQUE(student_id,exam,subject_id));
`);
if (count('subjects') === 0) {
  const addSub = db.prepare('INSERT INTO subjects(name,sort) VALUES(?,?)');
  ['বাংলা','ইংরেজি','গণিত','বিজ্ঞান','সমাজ','ধর্ম','আইসিটি','কৃষি','শারীরিক শিক্ষা','চারু ও কারুকলা'].forEach((n,i)=>addSub.run(n,i+1));
}
app.put('/api/classes/:id', auth, role('admin'), (req,res)=>{
  const name = String(req.body.name||'').trim();
  if(!name) return res.status(400).json({error:'নাম দাও'});
  try{ db.prepare('UPDATE classes SET name=? WHERE id=?').run(name,Number(req.params.id)); res.json({ok:true}); }
  catch(e){ res.status(409).json({error:'এই নামে আরেকটা ক্লাস আছে'}); }
});
app.delete('/api/students/:id', auth, role('admin'), (req,res)=>{
  const id = Number(req.params.id);
  const tx = db.transaction(()=>{
    db.prepare('DELETE FROM attendance WHERE student_id=?').run(id);
    db.prepare('DELETE FROM message_logs WHERE student_id=?').run(id);
    db.prepare('DELETE FROM fee_payments WHERE student_id=?').run(id);
    db.prepare('DELETE FROM results WHERE student_id=?').run(id);
    db.prepare('DELETE FROM students WHERE id=?').run(id);
  });
  tx(); res.json({ok:true});
});
app.get('/api/fees', auth, role('admin','teacher'), (req,res)=>{
  const classId=Number(req.query.classId), month=String(req.query.month||today().slice(0,7));
  if(classAccess(req,res,classId)) return;
  const fee=db.prepare('SELECT amount FROM class_fees WHERE class_id=?').get(classId);
  const students=db.prepare(`SELECT s.id,s.name,s.roll,EXISTS(SELECT 1 FROM fee_payments f WHERE f.student_id=s.id AND f.month=?) AS paid FROM students s WHERE s.class_id=? ORDER BY s.roll`).all(month,classId);
  res.json({amount:fee?fee.amount:0,month,students});
});
app.put('/api/fees/amount', auth, role('admin'), (req,res)=>{
  const classId=Number(req.body.classId), amount=Number(req.body.amount);
  if(!classId||!(amount>=0)) return res.status(400).json({error:'টাকার পরিমাণ ঠিক দাও'});
  db.prepare('INSERT INTO class_fees(class_id,amount) VALUES(?,?) ON CONFLICT(class_id) DO UPDATE SET amount=excluded.amount').run(classId,amount);
  res.json({ok:true});
});
app.post('/api/fees/toggle', auth, role('admin','teacher'), (req,res)=>{
  const studentId=Number(req.body.studentId), month=String(req.body.month||'');
  const st=db.prepare('SELECT class_id FROM students WHERE id=?').get(studentId);
  if(!st||!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({error:'তথ্য ঠিক নাই'});
  if(classAccess(req,res,st.class_id)) return;
  const old=db.prepare('SELECT id FROM fee_payments WHERE student_id=? AND month=?').get(studentId,month);
  if(old) db.prepare('DELETE FROM fee_payments WHERE id=?').run(old.id);
  else { const fee=db.prepare('SELECT amount FROM class_fees WHERE class_id=?').get(st.class_id); db.prepare('INSERT INTO fee_payments(student_id,month,amount) VALUES(?,?,?)').run(studentId,month,fee?fee.amount:0); }
  res.json({ok:true,paid:!old});
});
app.get('/api/subjects', auth, (req,res)=>res.json(db.prepare('SELECT * FROM subjects ORDER BY sort').all()));
app.put('/api/subjects', auth, role('admin'), (req,res)=>{
  const names=Array.isArray(req.body.names)?req.body.names.slice(0,10):[];
  const upd=db.prepare('UPDATE subjects SET name=? WHERE sort=?');
  names.forEach((n,i)=>{ if(String(n).trim()) upd.run(String(n).trim(),i+1); });
  res.json({ok:true});
});
app.get('/api/results', auth, role('admin','teacher'), (req,res)=>{
  const classId=Number(req.query.classId), exam=String(req.query.exam||'first');
  if(classAccess(req,res,classId)) return;
  const students=db.prepare('SELECT id,name,roll FROM students WHERE class_id=? ORDER BY roll').all(classId);
  const marks=db.prepare(`SELECT r.student_id AS studentId,r.subject_id AS subjectId,r.marks FROM results r JOIN students s ON s.id=r.student_id WHERE s.class_id=? AND r.exam=?`).all(classId,exam);
  res.json({students,marks});
});
app.post('/api/results', auth, role('admin','teacher'), (req,res)=>{
  const {classId,exam,records}=req.body||{};
  if(classAccess(req,res,Number(classId))) return;
  if(!['first','second','annual'].includes(exam)||!Array.isArray(records)) return res.status(400).json({error:'তথ্য ঠিক নাই'});
  const up=db.prepare('INSERT INTO results(student_id,exam,subject_id,marks) VALUES(?,?,?,?) ON CONFLICT(student_id,exam,subject_id) DO UPDATE SET marks=excluded.marks');
  const del=db.prepare('DELETE FROM results WHERE student_id=? AND exam=? AND subject_id=?');
  const tx=db.transaction(()=>records.forEach(r=>{
    if(r.marks===''||r.marks===null) del.run(Number(r.studentId),exam,Number(r.subjectId));
    else if(Number(r.marks)>=0&&Number(r.marks)<=100) up.run(Number(r.studentId),exam,Number(r.subjectId),Number(r.marks));
  }));
  tx(); res.json({ok:true});
});
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.listen(PORT, () => console.log(`Smart Attendance running at http://localhost:${PORT}`));
