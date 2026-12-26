CREATE TABLE comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  video TEXT NOT NULL,
  name TEXT NOT NULL,
  body TEXT NOT NULL,
  sender TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE INDEX comments_by_video ON comments (video, id);
CREATE INDEX comments_by_sender ON comments (sender, created);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO settings VALUES ('open', '1');
