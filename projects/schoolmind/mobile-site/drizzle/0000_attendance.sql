CREATE TABLE lesson_tokens (
  token_hash TEXT PRIMARY KEY, lesson_id INTEGER NOT NULL, subject TEXT NOT NULL,
  room TEXT NOT NULL, expires_at INTEGER NOT NULL, active INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE students (
  student_no INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, digest TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE attendance (
  lesson_id INTEGER NOT NULL, student_no INTEGER NOT NULL REFERENCES students(student_no),
  marked_at INTEGER NOT NULL, synced_at INTEGER, PRIMARY KEY (lesson_id, student_no)
);
--> statement-breakpoint
CREATE TABLE login_limits (
  scope TEXT PRIMARY KEY, period INTEGER NOT NULL, attempts INTEGER NOT NULL
);