-- 실습 파일: labs/step05/verify-connection.sql
-- ExecuteSQL 의 SQL select query 에 한 줄씩 넣어 Run Once 로 확인한다
-- 1) 연결과 버전
select 1 as ok, current_database() as db, version() as ver;
-- 2) 시드 행 수 (customers 20, orders 50)
select (select count(*) from src.customers) as customers, (select count(*) from src.orders) as orders;
-- 3) 등급별 고객 수
select grade, count(*) as cnt from src.customers group by grade order by grade;
-- 4) 상태별 주문 금액 합계
select status, count(*) as cnt, sum(amount) as total from src.orders group by status order by total desc;
-- 5) 현재 이 DB에 열린 연결 (NiFi 풀이 몇 개 열었는지)
select application_name, state, count(*) from pg_stat_activity where datname = 'nifilab' group by 1, 2;
