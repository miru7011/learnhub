-- 실습 파일: labs/step10/make-permanent-failure.sql
-- 대상에 "금액은 0보다 커야 한다" 제약을 추가하고, 이를 어기는 주문을 원본에 넣는다
ALTER TABLE dw.orders
  ADD CONSTRAINT orders_amount_positive CHECK (amount > 0);

INSERT INTO src.orders (order_id, customer_id, amount, status, ordered_at, updated_at)
VALUES (9100, 5, -500.00, 'REFUND', now(), now())
ON CONFLICT (order_id) DO NOTHING;
