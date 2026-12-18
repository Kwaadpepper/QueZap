ALTER TABLE quezaps
    ADD COLUMN IF NOT EXISTS background_picture_filename VARCHAR(255);

ALTER TABLE questions
    ADD COLUMN IF NOT EXISTS background_picture_filename VARCHAR(255);
