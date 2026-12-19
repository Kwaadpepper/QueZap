ALTER TABLE questions
    ADD COLUMN IF NOT EXISTS secondary_picture_filename VARCHAR(255);

ALTER TABLE sessions
    ADD COLUMN IF NOT EXISTS lobby_youtube_url VARCHAR(512);

ALTER TABLE sessions
    ADD COLUMN IF NOT EXISTS audio_preset VARCHAR(32) NOT NULL DEFAULT 'TV_QUIZ';

ALTER TABLE session_answers
    ADD COLUMN IF NOT EXISTS response_time_ms INTEGER;
