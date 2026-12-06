-- 실습 파일: labs/step08/verify-sales.sql
-- 1) 파일별 적재 행 수 (01: 8, 02: 6, 03-broken: 3)
SELECT source_file, count(*) AS rows, sum(qty) AS total_qty
  FROM dw.sales_csv
 GROUP BY source_file
 ORDER BY source_file;

-- 2) 깨진 행 (3행: 30002, 30003, 빈 sale_id)
SELECT id, flow, left(reason, 60) AS reason, payload
  FROM dw.etl_errors
 WHERE flow = 'file-to-db'
 ORDER BY id;

-- 3) 값 안의 쉼표가 보존되었는지
SELECT sale_id, store FROM dw.sales_csv WHERE store LIKE '%,%';
