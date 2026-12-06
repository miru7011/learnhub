-- 실습 파일: labs/step10/fix-and-reprocess.sql
-- 규칙 수정: 환불(REFUND)은 음수 금액 허용
ALTER TABLE dw.orders DROP CONSTRAINT IF EXISTS orders_amount_positive;
ALTER TABLE dw.orders
  ADD CONSTRAINT orders_amount_positive CHECK (amount > 0 OR status = 'REFUND');

-- updated_at을 갱신해 증분 조회가 이 행을 다시 가져가게 한다
UPDATE src.orders SET updated_at = now() WHERE order_id = 9100;
