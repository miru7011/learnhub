-- 실습 파일: labs/step07/verify-orders.sql
-- 1) 원본과 대상 행 수 (같아야 한다)
SELECT (SELECT count(*) FROM src.orders) AS src_rows,
       (SELECT count(*) FROM dw.orders)  AS dw_rows;

-- 2) 같은 order_id가 두 번 이상 들어간 행 (0행이어야 한다)
SELECT order_id, count(*) AS copies
  FROM dw.orders
 GROUP BY order_id
HAVING count(*) > 1;

-- 3) 원본과 값이 다른 행 수 (0이어야 한다)
--    Avro timestamp-millis는 밀리초까지만 담으므로 밀리초로 잘라 비교한다
SELECT count(*) AS mismatched FROM (
  SELECT order_id, customer_id, amount, status,
         date_trunc('milliseconds', ordered_at), date_trunc('milliseconds', updated_at)
    FROM src.orders
  EXCEPT
  SELECT order_id, customer_id, amount, status,
         date_trunc('milliseconds', ordered_at), date_trunc('milliseconds', updated_at)
    FROM dw.orders
) AS diff;

-- 4) 방금 적재된 행 수
SELECT count(*) FILTER (WHERE loaded_at > now() - interval '10 minutes') AS loaded_recently,
       max(loaded_at) AS last_loaded
  FROM dw.orders;
