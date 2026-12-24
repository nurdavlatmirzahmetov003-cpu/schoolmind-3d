CREATE TABLE rooms (
  code TEXT PRIMARY KEY,
  host_token TEXT NOT NULL,
  opened_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  finished_at INTEGER
);
--> statement-breakpoint
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  name TEXT NOT NULL,
  joined_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX players_room ON players(room_code);
--> statement-breakpoint
CREATE TABLE answers (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  question INTEGER NOT NULL,
  correct INTEGER NOT NULL,
  answered_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, question)
);
