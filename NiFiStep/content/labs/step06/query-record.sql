-- 실습 파일: labs/step06/query-record.sql
-- QueryRecord 동적 속성 두 개. 속성 이름이 Relationship 이름이 된다. 테이블 이름은 FLOWFILE
-- [big_sales] 금액(qty * price)이 10만 원 이상인 판매
SELECT sale_id, store, sku, qty, price, qty * price AS amount
FROM FLOWFILE
WHERE qty * price >= 100000
-- [by_store] 매장별 판매 건수·수량·매출
SELECT store, COUNT(*) AS cnt, SUM(qty) AS total_qty, SUM(qty * price) AS revenue
FROM FLOWFILE
GROUP BY store
ORDER BY revenue DESC
