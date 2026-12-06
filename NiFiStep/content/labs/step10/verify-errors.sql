-- 실습 파일: labs/step10/verify-errors.sql
-- 흐름별 오류 건수와 최근 오류
SELECT flow, count(*) AS errors, max(created_at) AS last_error
  FROM dw.etl_errors
 GROUP BY flow
 ORDER BY flow;

SELECT id, flow, left(reason, 90) AS reason, payload
  FROM dw.etl_errors
 ORDER BY id DESC
 LIMIT 5;
