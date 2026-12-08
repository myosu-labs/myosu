-- DB 볼륨이 처음 만들어질 때 한 번만 실행된다.
-- 이후 스키마 변경은 Flyway 마이그레이션으로 한다.
CREATE EXTENSION IF NOT EXISTS timescaledb;
CREATE EXTENSION IF NOT EXISTS vector;
