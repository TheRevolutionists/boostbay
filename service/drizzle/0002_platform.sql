CREATE TABLE journal_posts (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  body TEXT NOT NULL,
  url TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX journal_publication ON journal_posts(published_at DESC);

CREATE TABLE coach_listings (
  owner_id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  bio TEXT NOT NULL,
  rank TEXT NOT NULL,
  language TEXT NOT NULL,
  region TEXT NOT NULL,
  specialty TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'declined'))
);

CREATE TABLE coaching_requests (
  id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL,
  coach_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  requested_at TEXT NOT NULL,
  note TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('requested', 'accepted', 'declined', 'cancelled'))
);
CREATE INDEX coaching_student ON coaching_requests(student_id, requested_at);
CREATE INDEX coaching_coach ON coaching_requests(coach_id, requested_at);
CREATE UNIQUE INDEX coaches_one_slot ON coaching_requests(coach_id, requested_at) WHERE status = 'accepted';
CREATE UNIQUE INDEX students_one_slot ON coaching_requests(student_id, requested_at) WHERE status = 'accepted';
CREATE UNIQUE INDEX one_active_request ON coaching_requests(student_id, coach_id, requested_at) WHERE status IN ('accepted', 'requested');

CREATE TABLE community_posts (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL,
  author TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('discussion', 'teammate', 'challenge')),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden'))
);
CREATE INDEX community_visible ON community_posts(status, created_at DESC);
CREATE TABLE community_reports (
  post_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  PRIMARY KEY (post_id, owner_id)
);
CREATE TABLE community_blocks (
  owner_id TEXT NOT NULL,
  blocked_id TEXT NOT NULL,
  PRIMARY KEY (owner_id, blocked_id)
);

CREATE TABLE assistant_usage (
  owner_id TEXT NOT NULL,
  day TEXT NOT NULL,
  calls INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (owner_id, day)
);
