const fs = require('fs');
const path = require('path');
const { sb, getState, syncFullState } = require('./supabase');

const DATA_DIR = path.join(__dirname, '..', 'data');
const AUTH_FILE = path.join(DATA_DIR, 'auth-credentials.json');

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

function loadCredentials() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(AUTH_FILE)) {
    fs.writeFileSync(AUTH_FILE, JSON.stringify(DEFAULT_ACCOUNTS, null, 2), 'utf8');
    return DEFAULT_ACCOUNTS;
  }
  try {
    return JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
  } catch (e) {
    return DEFAULT_ACCOUNTS;
  }
}

function saveCredentials(creds) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(AUTH_FILE, JSON.stringify(creds, null, 2), 'utf8');
}

/**
 * Perform login check
 */
async function login(username, password) {
  if (!username || !password) {
    return { success: false, error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' };
  }

  const cleanUser = username.trim().toLowerCase();
  const cleanPass = password.trim();

  // 1. Check local credential registry
  const creds = loadCredentials();
  const matched = creds.find(
    c => (c.username.toLowerCase() === cleanUser || c.id.toLowerCase() === cleanUser) && c.password === cleanPass
  );

  if (!matched) {
    // Also check Supabase users table if columns exist
    if (sb) {
      try {
        const { data: su } = await sb.from('users').select('*').or(`username.eq.${cleanUser},id.eq.${cleanUser}`).single();
        if (su && su.password && su.password === cleanPass) {
          return {
            success: true,
            user: {
              id: su.id,
              name: su.name,
              role: su.role,
              avatar: su.avatar,
              classId: su.class_id,
            },
            token: `token_${su.id}_${Date.now()}`
          };
        }
      } catch (e) {}
    }
    return { success: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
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
    ...(matched.phone ? { phone: matched.phone } : {}),
  };

  // v73: บัญชีที่แอดมินลบแล้ว / ชื่อ-ห้องที่แอดมินแก้ ใช้ข้อมูลล่าสุดของแอป
  try {
    const state = await getState();
    if (Array.isArray(state?.users) && state.users.length) {
      const row = state.users.find((u) => u.id === matched.id);
      if (!row) return { success: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
      userRecord = { ...userRecord, name: row.name, role: row.role, classId: row.classId ?? null, ...(row.phone ? { phone: row.phone } : {}) };
    }
  } catch (e) {}

  if (sb) {
    try {
      const { data: dbUser } = await sb.from('users').select('*').eq('id', matched.id).single();
      if (dbUser) {
        userRecord = {
          id: dbUser.id,
          name: dbUser.name,
          role: dbUser.role,
          avatar: dbUser.avatar,
          classId: dbUser.class_id,
          ...(dbUser.phone || matched.phone ? { phone: dbUser.phone || matched.phone } : {}),
        };
      }
    } catch (e) {}
  }

  return {
    success: true,
    user: userRecord,
    token: `token_${userRecord.id}_${Date.now()}`
  };
}

/** ข้อมูลครูที่รออนุมัติ ในรายชื่อผู้ใช้ของแอป (แอดมินเห็นในแท็บคุณครู) */
const pendingTeacherRow = (c) => ({
  id: c.id,
  name: c.name,
  role: 'teacher',
  avatar: c.avatar || '',
  classId: null,
  ...(c.phone ? { phone: c.phone } : {}),
  approval: 'pending',
  registeredAt: c.registeredAt || new Date().toISOString(),
});

/** ใส่ครูที่รออนุมัติลงในข้อมูลของแอป (ถ้ายังไม่มี) */
async function addPendingTeacher(c) {
  const state = await getState();
  if (!state || !Array.isArray(state.users)) return;
  if (state.users.some((u) => u.id === c.id)) return;
  state.users.push(pendingTeacherRow(c));
  state.progress = state.progress || {};
  await syncFullState(state);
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
    saveCredentials(creds);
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
async function register({ name, username, password, phone = '', role = 'student', avatar = '' }) {
  if (!name || !username || !password) {
    return { success: false, error: 'กรุณากรอกข้อมูลให้ครบถ้วน' };
  }
  // v63: เบอร์โทรใช้กับปุ่มโทรในแชท
  const cleanPhone = String(phone || '').replace(/\D/g, '');
  if (!/^0\d{8,9}$/.test(cleanPhone)) {
    return { success: false, error: 'กรอกเบอร์โทรศัพท์ 9–10 หลัก ขึ้นต้นด้วย 0' };
  }
  if (role !== 'student' && role !== 'teacher') {
    return { success: false, error: 'สมัครได้เฉพาะนักเรียนหรือครู' };
  }

  const cleanUser = username.trim().toLowerCase();
  const cleanPass = password.trim();

  const creds = loadCredentials();
  if (creds.some(c => c.username.toLowerCase() === cleanUser || c.id.toLowerCase() === cleanUser)) {
    return { success: false, error: 'ชื่อผู้ใช้นี้มีคนใช้แล้ว กรุณาเลือกชื่ออื่น' };
  }

  const newId = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const teacher = role === 'teacher';
  const newUser = {
    id: newId,
    name: name.trim(),
    role,
    avatar: avatar || '',
    classId: null,
    phone: cleanPhone,
  };
  const cred = { ...newUser, username: cleanUser, password: cleanPass };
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
    } catch (err) {
      console.error('Error adding pending teacher:', err.message);
    }
    return { success: true, pending: true, user: { name: newUser.name, role: 'teacher' } };
  }

  // 3. Insert into Supabase users table
  if (sb) {
    try {
      const row = { id: newUser.id, name: newUser.name, role: newUser.role, avatar: newUser.avatar, class_id: null, phone: newUser.phone };
      let { error } = await sb.from('users').insert(row);
      // ยังไม่ได้รัน supabase/upgrade-v60-posts.sql (ไม่มีคอลัมน์ phone): บันทึกแบบไม่มีเบอร์ไปก่อน
      if (error && /phone/.test(error.message || '')) {
        delete row.phone;
        ({ error } = await sb.from('users').insert(row));
      }
      if (error) throw error;
      console.log('✅ Registered new user in Supabase:', newUser.name, `(${cleanUser})`);
    } catch (err) {
      console.error('Error inserting user into Supabase:', err.message);
    }
  }

  return {
    success: true,
    user: newUser,
    token: `token_${newUser.id}_${Date.now()}`
  };
}

/**
 * v73: แอดมิน/ครูเพิ่มบัญชีในแอป -> สร้างบัญชีเข้าสู่ระบบด้วย (เดิมเพิ่มแค่ในรายชื่อ เข้าสู่ระบบไม่ได้)
 * แก้ไขบัญชีเดิม: อัปเดตชื่อ/ห้อง และเปลี่ยนรหัสผ่านเมื่อส่งมา
 */
function upsertAccount({ id, username, password, name, role, classId = null }) {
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
};

