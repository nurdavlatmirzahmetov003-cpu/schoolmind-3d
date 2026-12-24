CREATE TABLE rooms (
  code TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE notes (
  room_code TEXT NOT NULL REFERENCES rooms(code),
  id TEXT NOT NULL,
  lane INTEGER NOT NULL CHECK (lane BETWEEN 0 AND 3),
  team TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (room_code, id)
);
--> statement-breakpoint
CREATE TABLE feedback (
  room_code TEXT NOT NULL REFERENCES rooms(code),
  id TEXT NOT NULL,
  answers TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (room_code, id)
);
