/** Domain types and repository contracts. pg and in-memory implementations both satisfy these. */

export type Role = 'user' | 'admin';

export interface User {
  id: number;
  googleSub: string;
  email: string;
  name: string;
  picture: string | null;
  role: Role;
  createdAt: Date;
  lastLoginAt: Date;
}

export interface Author {
  id: number;
  name: string;
  picture: string | null;
}

export interface ProgressItem {
  lessonSlug: string;
  completedAt: Date;
}

export interface QuizResult {
  id: number;
  lessonSlug: string;
  score: number;
  total: number;
  createdAt: Date;
}

export interface Question {
  id: number;
  userId: number;
  author: Author;
  lessonSlug: string | null;
  title: string;
  body: string;
  acceptedAnswerId: number | null;
  viewCount: number;
  answerCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Answer {
  id: number;
  questionId: number;
  userId: number;
  author: Author;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AttachedFile {
  fileName: string;
  filePath: string; // stored file name inside the upload dir (UUID based), never a full path
  fileSize: number;
  fileMime: string;
}

export interface DocumentRec {
  id: number;
  userId: number;
  author: Author;
  title: string;
  summary: string;
  body: string;
  category: string;
  tags: string[];
  file: AttachedFile | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Page<T> {
  items: T[];
  total: number;
}

export interface UpsertGoogleUser {
  googleSub: string;
  email: string;
  name: string;
  picture: string | null;
  role: Role;
}

export interface UserRepo {
  upsertByGoogleSub(input: UpsertGoogleUser): Promise<User>;
  findById(id: number): Promise<User | null>;
}

export interface ProgressRepo {
  list(userId: number): Promise<ProgressItem[]>;
  complete(userId: number, lessonSlug: string, completedAt?: Date): Promise<ProgressItem>;
  remove(userId: number, lessonSlug: string): Promise<boolean>;
  /** Inserts missing items; for existing ones keeps the earliest completedAt. */
  merge(userId: number, items: ProgressItem[]): Promise<ProgressItem[]>;
  addQuizResult(userId: number, input: { lessonSlug: string; score: number; total: number }): Promise<QuizResult>;
  listQuizResults(userId: number): Promise<QuizResult[]>;
}

export interface QuestionListQuery {
  lessonSlug?: string;
  q?: string;
  userId?: number;
  offset: number;
  limit: number;
}

export interface QuestionRepo {
  list(query: QuestionListQuery): Promise<Page<Question>>;
  get(id: number): Promise<Question | null>;
  incrementView(id: number): Promise<void>;
  create(input: { userId: number; lessonSlug: string | null; title: string; body: string }): Promise<Question>;
  update(id: number, patch: { title?: string; body?: string; lessonSlug?: string | null }): Promise<Question | null>;
  softDelete(id: number): Promise<boolean>;
  setAccepted(id: number, answerId: number | null): Promise<Question | null>;
}

export interface AnswerRepo {
  listByQuestion(questionId: number): Promise<Answer[]>;
  listByUser(userId: number, limit: number): Promise<(Answer & { questionTitle: string })[]>;
  get(id: number): Promise<Answer | null>;
  create(input: { questionId: number; userId: number; body: string }): Promise<Answer>;
  update(id: number, body: string): Promise<Answer | null>;
  softDelete(id: number): Promise<boolean>;
}

export interface DocumentListQuery {
  category?: string;
  q?: string;
  userId?: number;
  offset: number;
  limit: number;
}

export interface DocumentInput {
  userId: number;
  title: string;
  summary: string;
  body: string;
  category: string;
  tags: string[];
  file: AttachedFile | null;
}

export interface DocumentRepo {
  list(query: DocumentListQuery): Promise<Page<DocumentRec>>;
  get(id: number): Promise<DocumentRec | null>;
  create(input: DocumentInput): Promise<DocumentRec>;
  update(
    id: number,
    patch: Partial<Omit<DocumentInput, 'userId' | 'file'>> & { file?: AttachedFile | null },
  ): Promise<DocumentRec | null>;
  softDelete(id: number): Promise<boolean>;
  categories(): Promise<{ category: string; count: number }[]>;
}

export interface Repositories {
  users: UserRepo;
  progress: ProgressRepo;
  questions: QuestionRepo;
  answers: AnswerRepo;
  documents: DocumentRepo;
  /** Throws if the backing store is unreachable. */
  ping(): Promise<void>;
}
