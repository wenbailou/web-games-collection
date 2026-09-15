-- Run this SQL in your Supabase SQL Editor to create the juggle_leaderboard table
-- Execute after connecting to your Supabase project

-- Create the table
CREATE TABLE IF NOT EXISTS juggle_leaderboard (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index on score for faster leaderboard queries
CREATE INDEX IF NOT EXISTS idx_juggle_leaderboard_score ON juggle_leaderboard(score DESC);

-- Enable Row Level Security (optional, but recommended)
ALTER TABLE juggle_leaderboard ENABLE ROW LEVEL SECURITY;

-- Create policy to allow public read (for leaderboard display)
CREATE POLICY "Allow public read" ON juggle_leaderboard
  FOR SELECT USING (true);

-- Create policy to allow public insert (for score submission)
CREATE POLICY "Allow public insert" ON juggle_leaderboard
  FOR INSERT WITH CHECK (true);

-- Grant permissions to anon role (for anonymous access via API key)
GRANT SELECT ON juggle_leaderboard TO anon;
GRANT INSERT ON juggle_leaderboard TO anon;

-- Verify table structure
SELECT * FROM juggle_leaderboard LIMIT 5;