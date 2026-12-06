-- 실습 파일: labs/step07/check-source.sql
-- 원본 행 수와 updated_at 범위
SELECT count(*) AS src_rows,
       min(updated_at) AS first_updated,
       max(updated_at) AS last_updated
  FROM src.orders;

-- 대상은 비어 있어야 한다 (처음 실습할 때)
SELECT count(*) AS dw_rows FROM dw.orders;

-- UPSERT에 필요한 기본키가 대상에 있는지 확인
SELECT conname, pg_get_constraintdef(oid) AS definition
  FROM pg_constraint
 WHERE conrelid = 'dw.orders'::regclass AND contype IN ('p', 'u');
