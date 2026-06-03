const Database = require('better-sqlite3');
const db = new Database('bookings.db');
const rows = db.prepare(`
  SELECT b.id, r.name as room, b.date, b.start_minutes, b.end_minutes, 
         (b.end_minutes - b.start_minutes) as duration, b.title
  FROM bookings b JOIN rooms r ON b.room_id = r.id
  WHERE r.name = '第一会议室'
  ORDER BY b.date, b.start_minutes
`).all();
console.log(JSON.stringify(rows, null, 2));
db.close();
