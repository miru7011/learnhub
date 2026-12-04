"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { useAuth } from "./Auth";

interface Author {
  name: string;
}
interface Question {
  id: number;
  title: string;
  body: string;
  lessonSlug: string | null;
  answerCount: number;
  author: Author;
  createdAt: string;
}
interface Answer {
  id: number;
  body: string;
  author: Author;
  createdAt: string;
}
interface Doc {
  id: number;
  title: string;
  summary: string;
  body: string;
  category: string;
  tags: string[];
  author: Author;
  createdAt: string;
}

function when(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function QnaList({ course }: { course: string }) {
  const [items, setItems] = useState<Question[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<{ items: Question[] }>(`/c/${course}/questions`)
      .then((r) => setItems(r.items))
      .catch((err) => setError(errorText(err)));
  }, [course]);
  return (
    <section className="container-page">
      <div className="page-head section-head">
        <div>
          <h1>Q&amp;A</h1>
          <p>강의를 따라가다 막힌 부분을 묻고 답합니다. 로그인한 뒤 이 강좌에만 저장됩니다.</p>
        </div>
        <Link className="btn btn-primary" href={`/${course}/qna/new`}>
          질문하기
        </Link>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {items && items.length === 0 ? <p>아직 질문이 없습니다.</p> : null}
      <ul className="q-list">
        {items?.map((item) => (
          <li key={item.id}>
            <Link href={`/${course}/qna/${item.id}`}>
              <strong>{item.title}</strong>
              <span className="meta">
                {" "}
                · {item.author.name} · 답변 {item.answerCount} · {when(item.createdAt)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function QnaForm({ course, lesson }: { course: string; lesson?: string }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  if (!loading && !user) return <section className="board"><h1>질문 등록</h1><p>오른쪽 위의 Google 로그인 후 질문을 저장할 수 있습니다.</p></section>;
  return (
    <section className="board">
      <h1>질문 등록</h1>
      <form
        className="stack"
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setError(null);
          try {
            const res = await api<{ question: Question }>(`/c/${course}/questions`, {
              method: "POST",
              json: {
                title: String(data.get("title") ?? ""),
                body: String(data.get("body") ?? ""),
                lessonSlug: String(data.get("lesson") ?? "") || null,
              },
            });
            router.push(`/${course}/qna/${res.question.id}`);
          } catch (err) {
            setError(errorText(err));
          }
        }}
      >
        <label>
          제목
          <input name="title" required minLength={2} maxLength={200} />
        </label>
        <label>
          관련 단계 주소 (선택)
          <input name="lesson" defaultValue={lesson ?? ""} placeholder="overview" />
        </label>
        <label>
          내용
          <textarea name="body" required minLength={2} />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button className="btn btn-primary" type="submit">
          저장
        </button>
      </form>
    </section>
  );
}

export function QnaDetail({ course, id }: { course: string; id: string }) {
  const { user } = useAuth();
  const [data, setData] = useState<{ question: Question; answers: Answer[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<{ question: Question; answers: Answer[] }>(`/c/${course}/questions/${id}`)
      .then(setData)
      .catch((err) => setError(errorText(err)));
  }, [course, id]);
  if (error) return <section className="board"><p className="error">{error}</p></section>;
  if (!data) return <section className="board"><p>불러오는 중…</p></section>;
  return (
    <article className="board">
      <p className="meta">
        <Link href={`/${course}/qna`}>질문 목록</Link>
      </p>
      <h1>{data.question.title}</h1>
      <p className="meta">
        {data.question.author.name} · {when(data.question.createdAt)}
        {data.question.lessonSlug ? ` · ${data.question.lessonSlug}` : ""}
      </p>
      <p style={{ whiteSpace: "pre-wrap" }}>{data.question.body}</p>
      <h2>답변</h2>
      {data.answers.length === 0 ? <p>아직 답변이 없습니다.</p> : null}
      {data.answers.map((answer) => (
        <div key={answer.id} className="answer">
          <p className="meta">
            {answer.author.name} · {when(answer.createdAt)}
          </p>
          <p style={{ whiteSpace: "pre-wrap" }}>{answer.body}</p>
        </div>
      ))}
      {user ? (
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const body = String(new FormData(form).get("body") ?? "");
            setError(null);
            try {
              await api(`/c/${course}/questions/${id}/answers`, { method: "POST", json: { body } });
              form.reset();
              const next = await api<{ question: Question; answers: Answer[] }>(`/c/${course}/questions/${id}`);
              setData(next);
            } catch (err) {
              setError(errorText(err));
            }
          }}
        >
          <label>
            답변 남기기
            <textarea name="body" required />
          </label>
          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn-primary" type="submit">
            등록
          </button>
        </form>
      ) : (
        <p>답변은 로그인 후 등록됩니다.</p>
      )}
    </article>
  );
}

export function DocList({ course }: { course: string }) {
  const [items, setItems] = useState<Doc[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<{ items: Doc[] }>(`/c/${course}/documents`)
      .then((r) => setItems(r.items))
      .catch((err) => setError(errorText(err)));
  }, [course]);
  return (
    <section className="container-page">
      <div className="page-head section-head">
        <div>
          <h1>자료실</h1>
          <p>실습 메모, 사내 경로, 드라이버 버전처럼 강의 밖에 두고 싶은 내용을 등록합니다.</p>
        </div>
        <Link className="btn btn-primary" href={`/${course}/documents/new`}>
          문서 등록
        </Link>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {items && items.length === 0 ? <p>등록된 문서가 없습니다.</p> : null}
      <ul className="q-list">
        {items?.map((item) => (
          <li key={item.id}>
            <Link href={`/${course}/documents/${item.id}`}>
              <strong>{item.title}</strong>
              <span className="meta">
                {" "}
                · {item.category} · {item.author.name}
              </span>
              {item.summary ? <span style={{ display: "block" }}>{item.summary}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DocForm({ course }: { course: string }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  if (!loading && !user) return <section className="board"><h1>문서 등록</h1><p>로그인 후 문서를 저장할 수 있습니다.</p></section>;
  return (
    <section className="board">
      <h1>문서 등록</h1>
      <form
        className="stack"
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setError(null);
          try {
            const res = await api<{ document: Doc }>(`/c/${course}/documents`, {
              method: "POST",
              json: {
                title: String(data.get("title") ?? ""),
                summary: String(data.get("summary") ?? ""),
                category: String(data.get("category") ?? "일반"),
                tags: String(data.get("tags") ?? ""),
                body: String(data.get("body") ?? ""),
              },
            });
            router.push(`/${course}/documents/${res.document.id}`);
          } catch (err) {
            setError(errorText(err));
          }
        }}
      >
        <label>
          제목
          <input name="title" required minLength={2} />
        </label>
        <label>
          한 줄 요약
          <input name="summary" maxLength={500} />
        </label>
        <label>
          분류
          <input name="category" defaultValue="실습 메모" />
        </label>
        <label>
          태그 (쉼표로 구분)
          <input name="tags" placeholder="postgresql, jdbc" />
        </label>
        <label>
          본문
          <textarea name="body" required minLength={2} />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button className="btn btn-primary" type="submit">
          저장
        </button>
      </form>
    </section>
  );
}

export function DocDetail({ course, id }: { course: string; id: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<{ document: Doc }>(`/c/${course}/documents/${id}`)
      .then((r) => setDoc(r.document))
      .catch((err) => setError(errorText(err)));
  }, [course, id]);
  if (error) return <section className="board"><p className="error">{error}</p></section>;
  if (!doc) return <section className="board"><p>불러오는 중…</p></section>;
  return (
    <article className="board">
      <p className="meta">
        <Link href={`/${course}/documents`}>문서 목록</Link>
      </p>
      <h1>{doc.title}</h1>
      <p className="meta">
        {doc.category} · {doc.author.name} · {when(doc.createdAt)}
        {doc.tags.length ? ` · ${doc.tags.join(", ")}` : ""}
      </p>
      {doc.summary ? <p>{doc.summary}</p> : null}
      <p style={{ whiteSpace: "pre-wrap" }}>{doc.body}</p>
      {user ? (
        <button
          type="button"
          className="btn btn-ghost"
          onClick={async () => {
            if (!confirm("이 문서를 삭제할까요?")) return;
            try {
              await api(`/c/${course}/documents/${id}`, { method: "DELETE" });
              router.push(`/${course}/documents`);
            } catch (err) {
              setError(errorText(err));
            }
          }}
        >
          삭제
        </button>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
    </article>
  );
}
