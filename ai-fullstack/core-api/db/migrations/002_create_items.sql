-- Up Migration
CREATE TABLE IF NOT EXISTS items (
  id SMALLSERIAL PRIMARY KEY,
  code VARCHAR(30) UNIQUE NOT NULL,
  name VARCHAR(40) UNIQUE NOT NULL,
  category VARCHAR(20) NOT NULL DEFAULT 'ayam' CHECK (category = 'ayam'),
  unit VARCHAR(10) NOT NULL DEFAULT 'potong',
  sort_order SMALLINT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- Down Migration
DROP TABLE IF EXISTS items;
