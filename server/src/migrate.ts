const SQL = `
CREATE TABLE IF NOT EXISTS lh_progress (
  user_id      BIGINT       NOT NULL,
  course_slug  VARCHAR(40)  NOT NULL,
  lesson_slug  VARCHAR(100) NOT NULL,
  completed_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, course_slug, lesson_slug)
);

CREATE TABLE IF NOT EXISTS lh_questions (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_slug VARCHAR(40)  NOT NULL,
  user_id     BIGINT       NOT NULL,
  lesson_slug VARCHAR(100),
  title       VARCHAR(200) NOT NULL,
  body        TEXT         NOT NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  deleted_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS lh_questions_course_idx ON lh_questions (course_slug, created_at DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS lh_answers (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question_id BIGINT      NOT NULL REFERENCES lh_questions (id) ON DELETE CASCADE,
  user_id     BIGINT      NOT NULL,
  body        TEXT        NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS lh_answers_question_idx ON lh_answers (question_id, created_at) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS lh_documents (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_slug VARCHAR(40)  NOT NULL,
  user_id     BIGINT       NOT NULL,
  title       VARCHAR(200) NOT NULL,
  summary     VARCHAR(500) NOT NULL DEFAULT '',
  body        TEXT         NOT NULL DEFAULT '',
  category    VARCHAR(50)  NOT NULL DEFAULT '일반',
  tags        TEXT[]       NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  deleted_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS lh_documents_course_idx ON lh_documents (course_slug, created_at DESC) WHERE deleted_at IS NULL;
`;

export interface Queryable {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount?: number | null }>;
}

export async function migrateHub(pool: Queryable): Promise<void> {
  await pool.query(SQL);
}
