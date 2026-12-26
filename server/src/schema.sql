CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'fan' CHECK (role IN ('fan','admin'))
);

CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  cycle INT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS balls (
  match_id TEXT NOT NULL REFERENCES matches(id),
  seq INT NOT NULL,
  cycle INT NOT NULL,
  innings INT NOT NULL,
  over_no INT NOT NULL,
  ball_no INT NOT NULL,
  batter TEXT NOT NULL,
  bowler TEXT NOT NULL,
  runs INT NOT NULL DEFAULT 0,
  extras INT NOT NULL DEFAULT 0,
  extra_type TEXT,
  wicket BOOLEAN NOT NULL DEFAULT false,
  commentary TEXT,
  PRIMARY KEY (match_id, seq)
);

CREATE TABLE IF NOT EXISTS predictions (
  user_id INT NOT NULL REFERENCES users(id),
  match_id TEXT NOT NULL REFERENCES matches(id),
  cycle INT NOT NULL,
  innings INT NOT NULL,
  over_no INT NOT NULL,
  bucket TEXT NOT NULL CHECK (bucket IN ('0-5','6-10','11+')),
  points INT,
  PRIMARY KEY (user_id, match_id, cycle, innings, over_no)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id SERIAL PRIMARY KEY,
  match_id TEXT NOT NULL REFERENCES matches(id),
  user_id INT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO matches (id, title)
VALUES ('demo', 'Demo XI vs Challengers')
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS innings_summaries (
  match_id TEXT NOT NULL REFERENCES matches(id),
  cycle INT NOT NULL,
  innings INT NOT NULL,
  headline TEXT NOT NULL,
  highlights JSONB NOT NULL,
  PRIMARY KEY (match_id, cycle, innings)
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  match_id TEXT NOT NULL REFERENCES matches(id),
  subscription JSONB NOT NULL
);