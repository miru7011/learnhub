-- 실습 파일: labs/step08/query-valid.sql
-- QueryRecord 동적 속성 "sales"의 값. 관계 이름도 sales가 된다
SELECT sale_id, store, sku, qty, price, sold_at,
       '${filename}' AS source_file
  FROM FLOWFILE
