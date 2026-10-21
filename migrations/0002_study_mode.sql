-- Keep previous learning history while introducing objectively graded quiz practice.
ALTER TABLE learning_attempts RENAME TO learning_attempts_legacy;
CREATE TABLE learning_attempts (
  learner TEXT NOT NULL,
  id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('recall', 'mission', 'exam', 'study')),
  rating TEXT NOT NULL CHECK (rating IN ('again', 'help', 'remembered')),
  attempted_at INTEGER NOT NULL,
  answer TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (learner, id)
);
INSERT INTO learning_attempts (learner, id, item_id, mode, rating, attempted_at)
  SELECT learner, id, item_id, mode, rating, attempted_at FROM learning_attempts_legacy;
DROP TABLE learning_attempts_legacy;
CREATE INDEX learning_attempts_history ON learning_attempts(learner, attempted_at, id);
