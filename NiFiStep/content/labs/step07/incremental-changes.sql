-- 실습 파일: labs/step07/incremental-changes.sql
-- 새 주문 2건: 시드(1001~1050)와 겹치지 않는 9001, 9002
INSERT INTO src.orders (order_id, customer_id, amount, status, ordered_at, updated_at)
VALUES (9001, 3, 45000.00, 'NEW', now(), now()),
       (9002, 7, 12500.50, 'NEW', now(), now())
ON CONFLICT (order_id) DO NOTHING;

-- 기존 주문 1건 수정: updated_at도 함께 바꿔야 증분 조회에 잡힌다
UPDATE src.orders
   SET status = 'SHIPPED', updated_at = now()
 WHERE order_id = (SELECT min(order_id) FROM src.orders);

-- 방금 바뀐 행 확인
SELECT order_id, status, updated_at
  FROM src.orders
 ORDER BY updated_at DESC
 LIMIT 3;
