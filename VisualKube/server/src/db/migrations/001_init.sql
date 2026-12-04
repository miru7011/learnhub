-- VisualKube 초기 스키마. 공유 DB이므로 모든 객체는 vk_ 접두사를 쓴다.
-- 다른 테이블은 절대 변경하지 않는다.

CREATE TABLE IF NOT EXISTS vk_users (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  google_sub    VARCHAR(255) NOT NULL UNIQUE,
  email         VARCHAR(320) NOT NULL,
  name          VARCHAR(200) NOT NULL,
  picture       TEXT,
  role          VARCHAR(10)  NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS vk_users_email_idx ON vk_users (lower(email));

CREATE TABLE IF NOT EXISTS vk_progress (
  user_id      BIGINT       NOT NULL REFERENCES vk_users (id) ON DELETE CASCADE,
  lesson_slug  VARCHAR(100) NOT NULL,
  completed_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_slug)
);

CREATE TABLE IF NOT EXISTS vk_quiz_results (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     BIGINT       NOT NULL REFERENCES vk_users (id) ON DELETE CASCADE,
  lesson_slug VARCHAR(100) NOT NULL,
  score       INTEGER      NOT NULL CHECK (score >= 0),
  total       INTEGER      NOT NULL CHECK (total > 0),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CHECK (score <= total)
);
CREATE INDEX IF NOT EXISTS vk_quiz_results_user_idx ON vk_quiz_results (user_id, lesson_slug, created_at DESC);

CREATE TABLE IF NOT EXISTS vk_questions (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id            BIGINT       NOT NULL REFERENCES vk_users (id) ON DELETE CASCADE,
  lesson_slug        VARCHAR(100),
  title              VARCHAR(200) NOT NULL,
  body               TEXT         NOT NULL,
  accepted_answer_id BIGINT,
  view_count         INTEGER      NOT NULL DEFAULT 0,
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  deleted_at         TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS vk_questions_list_idx ON vk_questions (created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS vk_questions_lesson_idx ON vk_questions (lesson_slug, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS vk_questions_user_idx ON vk_questions (user_id);

CREATE TABLE IF NOT EXISTS vk_answers (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question_id BIGINT      NOT NULL REFERENCES vk_questions (id) ON DELETE CASCADE,
  user_id     BIGINT      NOT NULL REFERENCES vk_users (id) ON DELETE CASCADE,
  body        TEXT        NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS vk_answers_question_idx ON vk_answers (question_id, created_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS vk_answers_user_idx ON vk_answers (user_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vk_questions_accepted_answer_fk') THEN
    ALTER TABLE vk_questions
      ADD CONSTRAINT vk_questions_accepted_answer_fk
      FOREIGN KEY (accepted_answer_id) REFERENCES vk_answers (id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS vk_documents (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    BIGINT       NOT NULL REFERENCES vk_users (id) ON DELETE CASCADE,
  title      VARCHAR(200) NOT NULL,
  summary    VARCHAR(500) NOT NULL DEFAULT '',
  body       TEXT         NOT NULL DEFAULT '',
  category   VARCHAR(50)  NOT NULL,
  tags       TEXT[]       NOT NULL DEFAULT '{}',
  file_name  VARCHAR(255),
  file_path  VARCHAR(255),
  file_size  BIGINT,
  file_mime  VARCHAR(150),
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS vk_documents_list_idx ON vk_documents (created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS vk_documents_category_idx ON vk_documents (category, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS vk_documents_user_idx ON vk_documents (user_id);
CREATE INDEX IF NOT EXISTS vk_documents_tags_idx ON vk_documents USING GIN (tags);
