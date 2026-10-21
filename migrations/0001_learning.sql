CREATE TABLE learning_attempts (
  learner TEXT NOT NULL,
  id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('recall', 'mission', 'exam')),
  rating TEXT NOT NULL CHECK (rating IN ('again', 'help', 'remembered')),
  attempted_at INTEGER NOT NULL,
  PRIMARY KEY (learner, id)
);
CREATE INDEX learning_attempts_history ON learning_attempts(learner, attempted_at, id);
CREATE TABLE learner_state (
  learner TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1
);
