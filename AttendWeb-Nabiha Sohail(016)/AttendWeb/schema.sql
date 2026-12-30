CREATE TABLE IF NOT EXISTS departments(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','teacher','student')), reg_no TEXT, dept_id INTEGER REFERENCES departments(id), active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS courses(id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  teacher_id INTEGER NOT NULL REFERENCES users(id), dept_id INTEGER REFERENCES departments(id), schedule TEXT);
CREATE TABLE IF NOT EXISTS enrollments(course_id INTEGER REFERENCES courses(id), student_id INTEGER REFERENCES users(id), PRIMARY KEY(course_id,student_id));
CREATE TABLE IF NOT EXISTS sessions(id INTEGER PRIMARY KEY, course_id INTEGER NOT NULL REFERENCES courses(id), session_date TEXT NOT NULL,
  token TEXT, window_min INTEGER DEFAULT 15, started_at TEXT DEFAULT CURRENT_TIMESTAMP, status TEXT DEFAULT 'open' CHECK(status IN ('open','closed')), closed_at TEXT);
CREATE TABLE IF NOT EXISTS attendance(session_id INTEGER REFERENCES sessions(id), student_id INTEGER REFERENCES users(id),
  status TEXT NOT NULL CHECK(status IN ('Present','Late','Absent')), marked_by TEXT DEFAULT 'qr', marked_at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(session_id,student_id));
CREATE TABLE IF NOT EXISTS leave_requests(id INTEGER PRIMARY KEY, student_id INTEGER REFERENCES users(id), course_id INTEGER REFERENCES courses(id),
  reason TEXT, leave_date TEXT, status TEXT DEFAULT 'Pending' CHECK(status IN ('Pending','Approved','Rejected')));
CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY, action TEXT NOT NULL, actor TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
