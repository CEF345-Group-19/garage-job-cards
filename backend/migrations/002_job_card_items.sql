-- Parts and labour lines on a job card; total cost is the sum of these.
CREATE TABLE job_card_items (
  id SERIAL PRIMARY KEY,
  job_card_id INT NOT NULL REFERENCES job_cards(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('part','labour')),
  description TEXT NOT NULL,
  quantity NUMERIC(10,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0)
);

CREATE INDEX idx_job_card_items_job ON job_card_items(job_card_id);
