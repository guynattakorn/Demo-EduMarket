const fs = require('fs');
const crypto = require('crypto');
const os = require('os');
const path = require('path');
const { sb } = require('./supabase');
// v78: ข้อมูลของแอปอ่าน/แก้ผ่าน db/store.js ที่เดียว (ไม่เขียนทับทั้งฐานข้อมูลเองอีก)
const store = require('./store');
const session = require('./session'); // v146: token เข้าสู่ระบบแบบเซ็นจริง (เดิม token_<id>_<เวลา> ปลอมได้)
const getState = async () => (await store.snapshot()).state;

const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL ? path.join(os.tmpdir(), 'edumarket-data') : path.join(__dirname, '..', 'data');
const AUTH_FILE = path.join(DATA_DIR, 'auth-credentials.json');

const DEFAULT_EMAILS = {
  student1: 'mint.student1@example.test',
  student2: 'pun.student2@example.test',
  student3: 'fah.student3@example.test',
  student4: 'ton.student4@example.test',
  student5: 'namfon.student5@example.test',
  student6: 'karn.student6@example.test',
  student7: 'praew.student7@example.test',
  student8: 'peem.student8@example.test',
  student9: 'khaohom.student9@example.test',
  student10: 'new.student10@example.test',
  student11: 'bella.student11@example.test',
  student12: 'joe.student12@example.test',
  teacher1: 'ploy.teacher@example.test',
  teacher2: 'nont.teacher@example.test',
  teacher3: 'may.teacher@example.test',
  teacher4: 'ek.teacher@example.test',
  admin1: 'admin@example.test',
};

// Default credentials for existing users
const DEFAULT_ACCOUNTS = [
  // Students
  { id: 'student1', username: 'mint', password: 'password123', name: 'มินต์', role: 'student', avatar: '👩🏻', classId: 'c1' },
  { id: 'student2', username: 'pun', password: 'password123', name: 'ปัน', role: 'student', avatar: '👦🏻', classId: 'c1' },
  { id: 'student3', username: 'fah', password: 'password123', name: 'ฟ้า', role: 'student', avatar: '👩🏽', classId: 'c1' },
  { id: 'student4', username: 'ton', password: 'password123', name: 'ต้น', role: 'student', avatar: '👨🏻', classId: 'c2' },
  { id: 'student5', username: 'namfon', password: 'password123', name: 'น้ำฝน', role: 'student', avatar: '👧🏻', classId: 'c2' },
  { id: 'student6', username: 'karn', password: 'password123', name: 'กานต์', role: 'student', avatar: '👦🏼', classId: 'c2' },
  { id: 'student7', username: 'praew', password: 'password123', name: 'แพรว', role: 'student', avatar: '👩🏼', classId: 'c3' },
  { id: 'student8', username: 'peem', password: 'password123', name: 'ภีม', role: 'student', avatar: '🧑🏻', classId: 'c3' },
  { id: 'student9', username: 'khaohom', password: 'password123', name: 'ข้าวหอม', role: 'student', avatar: '👧🏼', classId: 'c3' },
  { id: 'student10', username: 'new', password: 'password123', name: 'นิว', role: 'student', avatar: '👦🏽', classId: 'c4' },
  { id: 'student11', username: 'bella', password: 'password123', name: 'เบลล่า', role: 'student', avatar: '👩🏻', classId: 'c4' },
  { id: 'student12', username: 'joe', password: 'password123', name: 'โจ้', role: 'student', avatar: '🧑🏽', classId: 'c4' },
  // Teachers
  { id: 'teacher1', username: 'ploy', password: 'password123', name: 'ครูพลอย', role: 'teacher', avatar: '👩🏻‍🏫', classId: 'c1' },
  { id: 'teacher2', username: 'nont', password: 'password123', name: 'ครูนนท์', role: 'teacher', avatar: '👨🏻‍🏫', classId: 'c2' },
  { id: 'teacher3', username: 'may', password: 'password123', name: 'ครูเมย์', role: 'teacher', avatar: '👩🏼‍🏫', classId: 'c3' },
  { id: 'teacher4', username: 'ek', password: 'password123', name: 'ครูเอก', role: 'teacher', avatar: '👨🏽‍🏫', classId: 'c4' },
  // Admin
  { id: 'admin1', username: 'admin', password: 'admin123', name: 'ผู้ดูแลระบบ', role: 'admin', avatar: '🧑🏻‍💻', classId: null },
];

// v111: รหัสผ่านเก็บใน state.users[].authPassword (ซิงก์ลง users.extra ใน Supabase) ไม่พึ่งไฟล์ใน /tmp ที่หายหลัง Cold Start บน Vercel
// เก็บเป็นค่าแฮช scrypt ไม่เก็บรหัสจริง · server.js ตัด authPassword ออกก่อนส่งข้อมูลให้เบราว์เซอร์
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(stored, password) {
  if (!stored || !password) return false;
  const [kind, salt, hash] = String(stored).split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const test = crypto.scryptSync(String(password), salt, 32);
  const want = Buffer.from(hash, 'hex');
  return want.length === test.length && crypto.timingSafeEqual(want, test);
}

/** บันทึกรหัสผ่าน (แฮช) และชื่อผู้ใช้ลงในรายชื่อผู้ใช้ของแอป */
async function savePasswordToState(id, password, username = null, profile = null) {
  if (!id || !password) return;
  const authPassword = hashPassword(password);
  await store.mutate((state) => {
    if (!Array.isArray(state.users)) return false;
    let row = state.users.find((u) => u.id === id);
    // แอดมินเพิ่มบัญชีใหม่: บัญชีถูกสร้างก่อนรายชื่อในแอป ใส่แถวไว้ก่อน แล้ว action USER จะเติมข้อมูลที่เหลือ
    if (!row && profile) {
      row = { id, name: profile.name, role: profile.role, avatar: '', classId: profile.classId ?? null };
      state.users.push(row);
      if (state.progress && typeof state.progress === 'object' && !state.progress[id]) state.progress[id] = [];
    }
    if (!row) return false;
    row.authPassword = authPassword;
    if (username) row.authUsername = String(username).trim().toLowerCase();
  });
}

/** หาบัญชีจากรายชื่อผู้ใช้ของแอป (อีเมล ชื่อผู้ใช้ หรือ id) ที่รหัสผ่านตรง */
function matchStateUser(state, cleanEmail, cleanPass) {
  const row = (state?.users || []).find(
    (u) =>
      u.authPassword &&
      (String(u.email || '').toLowerCase() === cleanEmail ||
        String(u.authUsername || '').toLowerCase() === cleanEmail ||
        String(u.id || '').toLowerCase() === cleanEmail),
  );
  return row && verifyPassword(row.authPassword, cleanPass) ? row : null;
}

function loadCredentials() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(AUTH_FILE)) {
    const accounts = withDefaultEmails(DEFAULT_ACCOUNTS);
    fs.writeFileSync(AUTH_FILE, JSON.stringify(accounts, null, 2), 'utf8');
    return accounts;
  }
  try {
    return withDefaultEmails(JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8')));
  } catch (e) {
    return withDefaultEmails(DEFAULT_ACCOUNTS);
  }
}

function withDefaultEmails(credentials) {
  return credentials.map((credential) => ({
    ...credential,
    email: credential.email || DEFAULT_EMAILS[credential.id],
  }));
}

function saveCredentials(creds) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(AUTH_FILE, JSON.stringify(creds, null, 2), 'utf8');
  } catch (err) {
    if (!IS_VERCEL) throw err;
  }
}

/**
 * Perform login check
 */
async function login(email, password) {
  if (!email || !password) {
    return { success: false, error: 'กรุณากรอกอีเมลและรหัสผ่าน' };
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const cleanPass = password.trim();

  // v112: รหัสลัดสำหรับเดโม/ทดสอบ — 1/1 = เข้าเป็นมินต์, 2/2 = เข้าเป็นครูพลอย (ตรงไปที่บัญชีจริงในข้อมูลแอป)
  // v146: ใช้ได้เฉพาะตอนพัฒนาในเครื่อง · เว็บจริง (Vercel) ปิด ไม่งั้นใครพิมพ์ 2/2 ก็เข้าบัญชีครูได้
  const SHORTCUTS = { '1': 'student1', '2': 'teacher1', '3': 'student10' };
  if (!IS_VERCEL && process.env.NODE_ENV !== 'production' && cleanEmail === cleanPass && SHORTCUTS[cleanEmail]) {
    const state = await getState();
    const row = (state?.users || []).find((u) => u.id === SHORTCUTS[cleanEmail]);
    if (row) {
      return {
        success: true,
        user: {
          id: row.id,
          name: row.name,
          role: row.role,
          avatar: row.avatar,
          classId: row.classId ?? null,
          email: row.email || null,
          ...(row.phone ? { phone: row.phone } : {}),
          ...(row.supervisingTeacherId ? { supervisingTeacherId: row.supervisingTeacherId } : {}),
        },
        token: session.sign(row.id),
      };
    }
  }

  // 1. Check local credential registry
  const creds = loadCredentials();
  let state = null;
  let matched = creds.find(
    (c) =>
      (String(c.email || '').toLowerCase() === cleanEmail ||
        String(c.username || '').toLowerCase() === cleanEmail ||
        String(c.id || '').toLowerCase() === cleanEmail) &&
      c.password === cleanPass
  );

  if (!matched) {
    state = await getState();
    const profile = (state?.users || []).find(
      (user) => String(user.email || '').toLowerCase() === cleanEmail
    );
    if (profile) {
      matched = creds.find((credential) => credential.id === profile.id && credential.password === cleanPass);
      if (matched && !matched.email) matched.email = cleanEmail;
    }
  }

  // v146: รหัสผ่านที่เก็บในข้อมูลแอป (แฮช) เป็นตัวตัดสิน · รายชื่อบัญชีตั้งต้นในโค้ด (DEFAULT_ACCOUNTS ซึ่งบน Vercel
  //       ถูกสร้างใหม่ทุกครั้งที่ฟังก์ชันเริ่ม) ใช้ได้เฉพาะบัญชีที่ยังไม่มีแฮช ไม่งั้นเปลี่ยนรหัสแล้วรหัสตัวอย่างเดิมก็ยังเข้าได้
  if (!state) state = await getState();
  const hashSaysNo = (id) => {
    const row = (state?.users || []).find((u) => u.id === id);
    return Boolean(row?.authPassword) && !verifyPassword(row.authPassword, cleanPass);
  };
  if (matched && hashSaysNo(matched.id)) matched = null;

  if (!matched) {
    const row = matchStateUser(state, cleanEmail, cleanPass);
    if (row) {
      matched = {
        id: row.id,
        name: row.name,
        role: row.role,
        avatar: row.avatar,
        classId: row.classId ?? null,
        email: row.email || cleanEmail,
        ...(row.role === 'teacher' && row.approval && row.approval !== 'approved' ? { status: row.approval } : {}),
      };
    }
  }

  if (!matched) {
    // Also check Supabase users table if columns exist
    if (sb) {
      try {
        const { data: su } = await sb
          .from('users')
          .select('*')
          .or(`email.eq.${cleanEmail},username.eq.${cleanEmail},id.eq.${cleanEmail}`)
          .single();
        if (su && su.password && su.password === cleanPass && !hashSaysNo(su.id)) {
          return {
            success: true,
            user: {
              id: su.id,
              name: su.name,
              role: su.role,
              avatar: su.avatar,
              classId: su.class_id,
            },
            token: session.sign(su.id)
          };
        }
      } catch (e) {}
    }
    return { success: false, error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' };
  }

  // v55: ครูที่สมัครเองต้องรอแอดมินอนุมัติก่อนเข้าแอป (แอดมินกดอนุมัติในแอป -> users[].approval ใน state)
  if (matched.role === 'teacher' && matched.status && matched.status !== 'approved') {
    const gate = await teacherGate(matched, creds);
    if (gate) return gate;
  }

  // Fetch full user record from database to get latest classId / avatar
  let userRecord = {
    id: matched.id,
    name: matched.name,
    role: matched.role,
    avatar: matched.avatar,
    classId: matched.classId,
    email: matched.email || cleanEmail,
    ...(matched.phone ? { phone: matched.phone } : {}),
  };

  // v73: บัญชีที่แอดมินลบแล้ว / ชื่อ-ห้องที่แอดมินแก้ ใช้ข้อมูลล่าสุดของแอป
  // v78: ข้อมูลของแอป (db/store.js) คือตัวจริงเสมอ ทั้งโหมดไฟล์และ Supabase
  if (!state) state = await getState();
  const row = (state?.users || []).find((u) => u.id === matched.id);
  if (!row) return { success: false, error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' };
  userRecord = {
    ...userRecord,
    name: row.name,
    role: row.role,
    avatar: row.avatar ?? userRecord.avatar,
    classId: row.classId ?? null,
    email: row.email || userRecord.email,
    ...(row.supervisingTeacherId ? { supervisingTeacherId: row.supervisingTeacherId } : {}),
    ...(row.phone ? { phone: row.phone } : {}),
  };

  return {
    success: true,
    user: userRecord,
    token: session.sign(userRecord.id)
  };
}

/** ข้อมูลครูที่รออนุมัติ ในรายชื่อผู้ใช้ของแอป (แอดมินเห็นในแท็บคุณครู) */
const pendingTeacherRow = (c) => ({
  id: c.id,
  name: c.name,
  role: 'teacher',
  avatar: c.avatar || '',
  classId: null,
  ...(c.email ? { email: c.email } : {}),
  ...(c.phone ? { phone: c.phone } : {}),
  approval: 'pending',
  registeredAt: c.registeredAt || new Date().toISOString(),
});

/** ใส่ครูที่รออนุมัติลงในข้อมูลของแอป (ถ้ายังไม่มี) */
async function addPendingTeacher(c) {
  await store.mutate((state) => {
    if (!Array.isArray(state.users) || state.users.some((u) => u.id === c.id)) return false;
    state.users.push(pendingTeacherRow(c));
  });
}

/** ครูสมัครเอง: คืนข้อความถ้ายังเข้าไม่ได้ · คืน null ถ้าแอดมินอนุมัติแล้ว */
async function teacherGate(matched, creds) {
  let state = null;
  try {
    state = await getState();
  } catch (e) {}
  const row = state?.users?.find((u) => u.id === matched.id);
  if (row?.approval === 'approved') {
    matched.status = 'approved';
    const cred = (creds || []).find((c) => c.id === matched.id);
    if (cred) {
      cred.status = 'approved';
      saveCredentials(creds);
    }
    return null;
  }
  if (row?.approval === 'rejected') {
    return { success: false, rejected: true, error: 'แอดมินไม่อนุมัติบัญชีครูนี้ ติดต่อแอดมินของโรงเรียน' };
  }
  if (!row) await addPendingTeacher(matched).catch(() => {}); // รายชื่อหายไป (เช่น ข้อมูลถูกรีเซต): ใส่กลับให้แอดมินเห็น
  return { success: false, pending: true, error: 'บัญชีครูนี้รอแอดมินอนุมัติ เข้าใช้ได้เมื่อแอดมินกดอนุมัติแล้ว' };
}

/**
 * Register a new user
 * v55: สมัครได้แค่นักเรียนกับครู · นักเรียนเข้าแอปได้ทันที ยังไม่ต้องมีห้องเรียน
 *      ครูต้องรอแอดมินอนุมัติก่อน (คืน pending: true ไม่ล็อกอินให้)
 */
async function register({ name, email, password, phone = '', role = 'student', avatar = '' }) {
  if (!name || !email || !password) {
    return { success: false, error: 'กรุณากรอกข้อมูลให้ครบถ้วน' };
  }
  const cleanEmail = String(email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, error: 'กรุณากรอกอีเมลให้ถูกต้อง' };
  }
  const cleanPass = String(password).trim();
  if (cleanPass.length < 6) {
    return { success: false, error: 'รหัสผ่านอย่างน้อย 6 ตัว' };
  }
  // v63: เบอร์โทรใช้กับปุ่มโทรในแชท
  const cleanPhone = String(phone || '').replace(/\D/g, '');
  if (!/^0\d{8,9}$/.test(cleanPhone)) {
    return { success: false, error: 'กรอกเบอร์โทรศัพท์ 9–10 หลัก ขึ้นต้นด้วย 0' };
  }
  if (role !== 'student' && role !== 'teacher') {
    return { success: false, error: 'สมัครได้เฉพาะนักเรียนหรือครู' };
  }

  const creds = loadCredentials();
  const existingState = await getState().catch(() => null);
  if (
    creds.some((c) => String(c.email || '').toLowerCase() === cleanEmail) ||
    (existingState?.users || []).some((u) => String(u.email || '').toLowerCase() === cleanEmail)
  ) {
    return { success: false, error: 'อีเมลนี้มีบัญชีผู้ใช้แล้ว กรุณาเข้าสู่ระบบ' };
  }

  const newId = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const teacher = role === 'teacher';
  const newUser = {
    id: newId,
    name: name.trim(),
    role,
    avatar: avatar || '',
    classId: null,
    email: cleanEmail,
    phone: cleanPhone,
  };
  const cred = { ...newUser, username: cleanEmail, password: cleanPass };
  if (teacher) {
    cred.status = 'pending';
    cred.registeredAt = new Date().toISOString();
  }

  // 1. Save credentials
  creds.push(cred);
  saveCredentials(creds);

  // 2. ครู: ใส่ในรายชื่อของแอปแบบรออนุมัติ แล้วจบตรงนี้ (ยังไม่ล็อกอิน)
  if (teacher) {
    try {
      await addPendingTeacher(cred);
      await savePasswordToState(newId, cleanPass, cleanEmail);
    } catch (err) {
      console.error('Error adding pending teacher:', err.message);
    }
    return { success: true, pending: true, user: { name: newUser.name, role: 'teacher' } };
  }

  // 3. ใส่นักเรียนใหม่ลงในข้อมูลของแอป (Supabase บันทึกต่อให้ใน db/store.js)
  //    เดิมรอให้เครื่องของนักเรียนส่งข้อมูลทั้งระบบขึ้นมาเอง
  const authPassword = hashPassword(cleanPass);
  await store.mutate((state) => {
    if (!Array.isArray(state.users) || state.users.some((u) => u.id === newUser.id)) return false;
    state.users.push({ ...newUser, authPassword, authUsername: cleanEmail });
  });

  return {
    success: true,
    user: newUser,
    token: session.sign(newUser.id)
  };
}

/**
 * v73: แอดมิน/ครูเพิ่มบัญชีในแอป -> สร้างบัญชีเข้าสู่ระบบด้วย (เดิมเพิ่มแค่ในรายชื่อ เข้าสู่ระบบไม่ได้)
 * แก้ไขบัญชีเดิม: อัปเดตชื่อ/ห้อง และเปลี่ยนรหัสผ่านเมื่อส่งมา
 */
async function upsertAccount({ id, username, password, name, role, classId = null }) {
  if (!id || !name || !role) return { success: false, error: 'ข้อมูลบัญชีไม่ครบ' };
  const creds = loadCredentials();
  const cleanUser = String(username || id).trim().toLowerCase();
  const cleanPass = String(password || '').trim();
  const existing = creds.find((c) => c.id === id);
  if (creds.some((c) => c.id !== id && (c.username.toLowerCase() === cleanUser || c.id.toLowerCase() === cleanUser))) {
    return { success: false, error: 'ชื่อผู้ใช้นี้มีคนใช้แล้ว' };
  }
  if (!existing && cleanPass.length < 6) return { success: false, error: 'รหัสผ่านอย่างน้อย 6 ตัว' };
  if (existing) {
    Object.assign(existing, { name, role, classId });
    if (cleanPass) existing.password = cleanPass;
  } else {
    creds.push({ id, username: cleanUser, password: cleanPass, name, role, avatar: '', classId });
  }
  saveCredentials(creds);
  if (cleanPass) await savePasswordToState(id, cleanPass, cleanUser, { name, role, classId }).catch(() => {});
  return { success: true };
}

/** บัญชีที่ถูกลบในแอป เข้าสู่ระบบไม่ได้อีก */
function removeAccounts(ids) {
  if (!Array.isArray(ids) || !ids.length) return;
  const creds = loadCredentials();
  const left = creds.filter((c) => !ids.includes(c.id) || c.id === 'admin1');
  if (left.length !== creds.length) saveCredentials(left);
}

/**
 * List sample quick login accounts
 */
function getQuickAccounts() {
  return [
    { username: 'mint', password: 'password123', name: 'มินต์', role: 'student', label: 'นักเรียน ม.4/1 (ร้านมินต์กับเพื่อน)', avatar: '👩🏻' },
    { username: 'fah', password: 'password123', name: 'ฟ้า', role: 'student', label: 'นักเรียน ม.4/1 (ร้านฟ้าทำเอง)', avatar: '👩🏽' },
    { username: 'ton', password: 'password123', name: 'ต้น', role: 'student', label: 'นักเรียน ม.4/2 (ชมรมวันดีดี Bakery)', avatar: '👨🏻' },
    { username: 'karn', password: 'password123', name: 'กานต์', role: 'student', label: 'นักเรียน ม.4/2 (Craft & Clay)', avatar: '👦🏼' },
    { username: 'ploy', password: 'password123', name: 'ครูพลอย', role: 'teacher', label: 'คุณครูประจำชั้น ม.4/1', avatar: '👩🏻‍🏫' },
    { username: 'admin', password: 'admin123', name: 'ผู้ดูแลระบบ', role: 'admin', label: 'ผู้ดูแลระบบ (Admin)', avatar: '🧑🏻‍💻' },
  ];
}

module.exports = {
  upsertAccount,
  removeAccounts,
  login,
  register,
  getQuickAccounts,
  loadCredentials,
  hashPassword,
  verifyPassword,
};

