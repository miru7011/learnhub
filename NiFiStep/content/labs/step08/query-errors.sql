-- 실습 파일: labs/step08/query-errors.sql
-- QueryRecord 동적 속성 "errors"의 값. 깨진 행 하나가 dw.etl_errors 한 행이 된다
SELECT 'file-to-db' AS flow,
       '${filename}: ${validation.details:replace("'", "''")}' AS reason,
       COALESCE(CAST(sale_id AS VARCHAR), '') || ',' ||
       COALESCE(CAST(store AS VARCHAR), '')   || ',' ||
       COALESCE(CAST(sku AS VARCHAR), '')     || ',' ||
       COALESCE(CAST(qty AS VARCHAR), '')     || ',' ||
       COALESCE(CAST(price AS VARCHAR), '')   || ',' ||
       COALESCE(CAST(sold_at AS VARCHAR), '') AS payload
  FROM FLOWFILE
