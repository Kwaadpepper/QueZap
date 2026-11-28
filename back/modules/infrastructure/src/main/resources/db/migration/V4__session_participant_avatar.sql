ALTER TABLE session_participants
    ADD COLUMN IF NOT EXISTS avatar_id VARCHAR(50);
