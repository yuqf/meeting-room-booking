const express = require('express');
const Database = require('better-sqlite3');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3456;

// Middleware
app.use(cors());
app.use(express.json());

// Mobile redirect: before static so it can intercept / for mobile UA
const mobileRedirect = (req, res, next) => {
  if (req.path === '/') {
    const ua = (req.headers['user-agent'] || '').toLowerCase();
    if (/mobile|android|iphone|ipad|ipod|phone/i.test(ua)) {
      const mobilePath = path.join(__dirname, 'mobile.html');
      return res.sendFile(mobilePath);
    }
  }
  next();
};
app.use(mobileRedirect);

app.use(express.static(__dirname));

// Database setup
const db = new Database(path.join(__dirname, 'bookings.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      UNIQUE(name, phone)
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      start_minutes INTEGER NOT NULL CHECK (start_minutes >= 0 AND start_minutes <= 1439),
      end_minutes INTEGER NOT NULL CHECK (end_minutes >= 0 AND end_minutes <= 1439),
      title TEXT,
      online_url TEXT,
      recurring TEXT CHECK (recurring IN (NULL, 'weekly', 'biweekly')),
      recurring_group_id TEXT,
      FOREIGN KEY (room_id) REFERENCES rooms(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);

  // Seed rooms if empty
  const roomCount = db.prepare('SELECT COUNT(*) AS cnt FROM rooms').get().cnt;
  if (roomCount === 0) {
    const insertRoom = db.prepare('INSERT INTO rooms (name) VALUES (?)');
    for (const name of ['第一会议室', '第二会议室', '4003B', '4005']) {
      insertRoom.run(name);
    }
  }

  // Seed sample users if empty
  const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (userCount === 0) {
    const insertUser = db.prepare('INSERT INTO users (name, phone) VALUES (?, ?)');
    insertUser.run('张三', '13800138001');
    insertUser.run('李四', '13800138002');
    insertUser.run('王五', '13800138003');
  }

  // Seed sample bookings if empty
  const bookingCount = db.prepare('SELECT COUNT(*) AS cnt FROM bookings').get().cnt;
  if (bookingCount === 0) {
    const today = todayStr();
    const tomorrow = dateStr(new Date(Date.now() + 86400000));
    const insertBooking = db.prepare(
      'INSERT INTO bookings (room_id, user_id, date, start_minutes, end_minutes, title, online_url, recurring, recurring_group_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );

    insertBooking.run(1, 1, today, 540, 600, '项目周会', 'https://meeting.example.com/123', 'weekly', 'group-1');
    insertBooking.run(1, 2, today, 600, 660, '产品评审', null, null, null);
    insertBooking.run(2, 3, today, 540, 630, '技术分享', 'https://meeting.example.com/456', null, null);
    insertBooking.run(3, 1, today, 840, 930, '客户沟通', null, null, null);
    insertBooking.run(4, 2, today, 600, 720, '团队建设讨论', null, 'biweekly', 'group-2');

    insertBooking.run(1, 2, tomorrow, 540, 600, '站会', null, null, null);
    insertBooking.run(2, 1, tomorrow, 540, 660, '架构评审', 'https://meeting.example.com/789', null, null);
    insertBooking.run(3, 3, tomorrow, 600, 720, '培训', null, null, null);
    // Short bookings to test compact display
    insertBooking.run(4, 1, today, 720, 750, '快速沟通', null, null, null);
  }
}

function todayStr() {
  return dateStr(new Date());
}

function dateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

initDb();

// --- API routes ---

// Get all rooms
app.get('/api/rooms', (_req, res) => {
  const rooms = db.prepare('SELECT * FROM rooms ORDER BY id').all();
  res.json(rooms);
});

// Get bookings for a date
app.get('/api/bookings', (req, res) => {
  const date = req.query.date || todayStr();
  const bookings = db.prepare(`
    SELECT b.*, r.name AS room_name, u.name AS user_name, u.phone AS user_phone
    FROM bookings b
    JOIN rooms r ON b.room_id = r.id
    JOIN users u ON b.user_id = u.id
    WHERE b.date = ?
    ORDER BY b.start_minutes
  `).all(date);
  res.json(bookings);
});

// Create a booking
app.post('/api/bookings', (req, res) => {
  const { room_id, user_name, user_phone, date, start_minutes, end_minutes, title, online_url, recurring } = req.body;

  // Validate required fields
  if (!room_id || !user_name || !user_phone || !date || start_minutes == null || end_minutes == null) {
    return res.status(400).json({ error: '缺少必填字段' });
  }
  if (start_minutes < 0 || start_minutes > 1439 || end_minutes < 0 || end_minutes > 1439) {
    return res.status(400).json({ error: '时间范围无效' });
  }
  if (start_minutes >= end_minutes) {
    return res.status(400).json({ error: '开始时间必须早于结束时间' });
  }

  // Upsert user
  let user = db.prepare('SELECT id FROM users WHERE name = ? AND phone = ?').get(user_name, user_phone);
  if (!user) {
    const result = db.prepare('INSERT INTO users (name, phone) VALUES (?, ?)').run(user_name, user_phone);
    user = { id: result.lastInsertRowid };
  }

  // Check for conflicts
  const conflict = db.prepare(`
    SELECT id FROM bookings
    WHERE room_id = ? AND date = ? AND start_minutes < ? AND end_minutes > ?
  `).get(room_id, date, end_minutes, start_minutes);

  if (conflict) {
    return res.status(409).json({ error: '该时间段已被预订' });
  }

  const recurring_group_id = recurring ? `rg-${Date.now()}` : null;

  const result = db.prepare(`
    INSERT INTO bookings (room_id, user_id, date, start_minutes, end_minutes, title, online_url, recurring, recurring_group_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(room_id, user.id, date, start_minutes, end_minutes, title || null, online_url || null, recurring || null, recurring_group_id);

  // If recurring, create future occurrences (up to 2 more for demo purposes)
  if (recurring === 'weekly' || recurring === 'biweekly') {
    const intervalDays = recurring === 'weekly' ? 7 : 14;
    const baseDate = new Date(date);
    for (let i = 1; i <= 3; i++) {
      const futureDate = new Date(baseDate);
      futureDate.setDate(futureDate.getDate() + intervalDays * i);
      db.prepare(`
        INSERT INTO bookings (room_id, user_id, date, start_minutes, end_minutes, title, online_url, recurring, recurring_group_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(room_id, user.id, dateStr(futureDate), start_minutes, end_minutes, title || null, online_url || null, recurring, recurring_group_id);
    }
  }

  const booking = db.prepare(`
    SELECT b.*, r.name AS room_name, u.name AS user_name, u.phone AS user_phone
    FROM bookings b
    JOIN rooms r ON b.room_id = r.id
    JOIN users u ON b.user_id = u.id
    WHERE b.id = ?
  `).get(result.lastInsertRowid);

  res.status(201).json(booking);
});

// Delete a booking
app.delete('/api/bookings/:id', (req, res) => {
  const scope = req.query.scope || 'single';
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!booking) {
    return res.status(404).json({ error: '预订不存在' });
  }

  if (scope === 'series' && booking.recurring_group_id) {
    db.prepare('DELETE FROM bookings WHERE recurring_group_id = ?').run(booking.recurring_group_id);
  } else {
    db.prepare('DELETE FROM bookings WHERE id = ?').run(req.params.id);
  }

  res.json({ success: true });
});

// Update a booking
app.put('/api/bookings/:id', (req, res) => {
  const { title, online_url, start_minutes, end_minutes, date } = req.body;
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!booking) {
    return res.status(404).json({ error: '预订不存在' });
  }

  db.prepare(`
    UPDATE bookings SET title = ?, online_url = ?, start_minutes = ?, end_minutes = ?, date = ?
    WHERE id = ?
  `).run(
    title ?? booking.title,
    online_url ?? booking.online_url,
    start_minutes ?? booking.start_minutes,
    end_minutes ?? booking.end_minutes,
    date ?? booking.date,
    req.params.id
  );

  const updated = db.prepare(`
    SELECT b.*, r.name AS room_name, u.name AS user_name, u.phone AS user_phone
    FROM bookings b
    JOIN rooms r ON b.room_id = r.id
    JOIN users u ON b.user_id = u.id
    WHERE b.id = ?
  `).get(req.params.id);

  res.json(updated);
});

// Get all bookings (admin)
app.get('/api/bookings/all', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;
  const offset = (page - 1) * limit;

  let where = '';
  const params = [];
  if (req.query.room_id) {
    where += ' WHERE b.room_id = ?';
    params.push(req.query.room_id);
  }
  if (req.query.date_from) {
    where += where ? ' AND' : ' WHERE';
    where += ' b.date >= ?';
    params.push(req.query.date_from);
  }
  if (req.query.date_to) {
    where += where ? ' AND' : ' WHERE';
    where += ' b.date <= ?';
    params.push(req.query.date_to);
  }

  const total = db.prepare(`SELECT COUNT(*) AS cnt FROM bookings b${where}`).get(...params).cnt;
  const bookings = db.prepare(`
    SELECT b.*, r.name AS room_name, u.name AS user_name, u.phone AS user_phone
    FROM bookings b
    JOIN rooms r ON b.room_id = r.id
    JOIN users u ON b.user_id = u.id
    ${where}
    ORDER BY b.date DESC, b.start_minutes
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset);

  res.json({ bookings, total, page, limit });
});

// Get all users (admin)
app.get('/api/users', (req, res) => {
  const users = db.prepare(`
    SELECT u.*, COUNT(b.id) AS booking_count
    FROM users u
    LEFT JOIN bookings b ON u.id = b.user_id
    GROUP BY u.id
    ORDER BY u.name
  `).all();
  res.json(users);
});

// Search/upsert users
app.post('/api/users', (req, res) => {
  const { name, phone } = req.body;
  if (!name || !phone) {
    return res.status(400).json({ error: '姓名和电话不能为空' });
  }

  let user = db.prepare('SELECT * FROM users WHERE name = ? AND phone = ?').get(name, phone);
  if (!user) {
    const result = db.prepare('INSERT INTO users (name, phone) VALUES (?, ?)').run(name, phone);
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  }

  res.json(user);
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
