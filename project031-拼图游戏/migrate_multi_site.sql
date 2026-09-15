-- Migrate to multi-site support
-- Execute this in Supabase SQL Editor

-- Step 1: Modify puzzle_level_config table
ALTER TABLE puzzle_level_config DROP CONSTRAINT IF EXISTS single_row;
ALTER TABLE puzzle_level_config DROP CONSTRAINT IF EXISTS puzzle_level_config_pkey;
DELETE FROM puzzle_level_config WHERE id = 1;
ALTER TABLE puzzle_level_config ALTER COLUMN id TYPE TEXT;
ALTER TABLE puzzle_level_config ADD PRIMARY KEY (id);

INSERT INTO puzzle_level_config (id, level1, level2, level3, updated_at)
VALUES
  ('site_a', NULL, NULL, NULL, now() AT TIME ZONE 'Asia/Shanghai'),
  ('site_b', NULL, NULL, NULL, now() AT TIME ZONE 'Asia/Shanghai')
ON CONFLICT (id) DO NOTHING;

-- Step 2: Add site column to puzzle_images
ALTER TABLE puzzle_images ADD COLUMN IF NOT EXISTS site TEXT DEFAULT 'site_a';
DROP INDEX IF EXISTS idx_puzzle_images_site;
CREATE INDEX idx_puzzle_images_site ON puzzle_images(site, created_at DESC);