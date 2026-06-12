/*
  # Fix Search History for User-Based Access

  1. Changes
    - Add user_id column to search_history
    - Remove session_id dependency
    - Update RLS policies for user-specific history
  
  2. Security
    - Enable RLS with proper user-based policies
    - Users can only access their own search history
*/

-- Add user_id column if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'search_history' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE search_history ADD COLUMN user_id uuid REFERENCES profiles(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Drop existing policies
DROP POLICY IF EXISTS "Users can read own search history" ON search_history;
DROP POLICY IF EXISTS "Users can insert own search history" ON search_history;
DROP POLICY IF EXISTS "Users can delete own search history" ON search_history;

-- Create new policies for authenticated users
CREATE POLICY "Users can read own search history"
  ON search_history FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own search history"
  ON search_history FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own search history"
  ON search_history FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Create index for faster user queries
CREATE INDEX IF NOT EXISTS idx_search_history_user_id ON search_history(user_id);
