-- 실습 파일: labs/step09/verify-products.sql
-- 1) 상품 수 10, 가격 합계 1406900
SELECT count(*) AS products, sum(price) AS total_price FROM dw.products_api;

-- 2) default가 채운 분류 (104, 106)
SELECT id, name, category FROM dw.products_api
 WHERE category = 'uncategorized' ORDER BY id;

-- 3) 분류별 개수
SELECT category, count(*) FROM dw.products_api GROUP BY category ORDER BY category;
