-- =============================================================================
-- QueZap — V2 Session Pause Join Code & Strict Points Scale (1000 / 2000 / 3000)
-- =============================================================================
-- 1. Persists whether an active session pause should display the join PIN + QR
--    code on participant screens (`sessions.pause_show_join_code`).
-- 2. Removes 0-point slides by normalizing existing 0-point (or negative)
--    `quezap_questions.points` rows to 1000 and updating the column default.
-- =============================================================================

ALTER TABLE sessions
    ADD COLUMN pause_show_join_code BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE quezap_questions
SET points = 1000
WHERE points <= 0;

ALTER TABLE quezap_questions
    ALTER COLUMN points SET DEFAULT 1000;
