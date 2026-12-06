-- 실습 파일: labs/step07/reset-target.sql
-- 대상 비우기: 처음부터 다시 적재해 볼 때만 실행한다
TRUNCATE TABLE dw.orders;
SELECT count(*) AS dw_rows FROM dw.orders;
