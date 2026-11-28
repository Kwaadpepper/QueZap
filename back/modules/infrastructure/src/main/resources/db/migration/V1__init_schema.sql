-- =============================================================================
-- QueZap — V1 Initial Schema (v2.0.0 baseline)
-- =============================================================================
-- Represents the complete relational schema matching the 12 JPA entities in
-- com.quezap.infrastructure.adapter.persistence.jpa.entities at release v2.0.0.
--
-- IMPORTANT:
--   - On existing production databases upgraded from v2.0.0, Flyway baselines
--     at version 1 (`baseline-on-migrate=true`, `baseline-version=1`) and skips
--     this script without altering existing data.
--   - On fresh databases (new deployments, dev, CI/tests), Flyway executes this
--     script in full, then Hibernate validates the schema (`ddl-auto=validate`).
--   - NEVER edit this file once released; add V2__<description>.sql instead.
-- =============================================================================

-- 1. Credentials
CREATE TABLE credentials (
    id                 UUID                     NOT NULL,
    hashed_identifier  VARCHAR(255)             NOT NULL,
    hashed_password    VARCHAR(255)             NOT NULL,
    last_connection_at TIMESTAMP(6) WITH TIME ZONE,
    activated          BOOLEAN                  NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at         TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_credentials PRIMARY KEY (id)
);

CREATE UNIQUE INDEX idx_credentials_hashed_identifier
    ON credentials (hashed_identifier);

-- 2. Users
CREATE TABLE users (
    id            UUID                     NOT NULL,
    name          VARCHAR(65)              NOT NULL,
    credential_id UUID                     NOT NULL,
    created_at    TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at    TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_users PRIMARY KEY (id),
    CONSTRAINT uk_users_credential_id UNIQUE (credential_id),
    CONSTRAINT fk_users_credential FOREIGN KEY (credential_id) REFERENCES credentials (id)
);

CREATE UNIQUE INDEX idx_users_name
    ON users (name);

-- 3. Revoked Refresh Tokens
CREATE TABLE revoked_refresh_tokens (
    token_hash VARCHAR(64)              NOT NULL,
    expires_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_revoked_refresh_tokens PRIMARY KEY (token_hash)
);

CREATE INDEX idx_revoked_refresh_tokens_expires_at
    ON revoked_refresh_tokens (expires_at);

-- 4. Themes
CREATE TABLE themes (
    id         UUID                     NOT NULL,
    name       VARCHAR(100)             NOT NULL,
    created_by UUID,
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_themes PRIMARY KEY (id)
);

CREATE UNIQUE INDEX idx_themes_name
    ON themes (name);

CREATE INDEX idx_themes_created_by
    ON themes (created_by);

-- 5. Questions
CREATE TABLE questions (
    id               UUID                     NOT NULL,
    type             VARCHAR(20)              NOT NULL,
    label            VARCHAR(255)             NOT NULL,
    picture_filename VARCHAR(255),
    theme_id         UUID                     NOT NULL,
    author_id        UUID,
    created_at       TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at       TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_questions PRIMARY KEY (id),
    CONSTRAINT fk_questions_theme FOREIGN KEY (theme_id) REFERENCES themes (id)
);

CREATE INDEX idx_questions_theme_id
    ON questions (theme_id);

CREATE INDEX idx_questions_author_id
    ON questions (author_id);

CREATE INDEX idx_questions_created_at
    ON questions (created_at);

-- 6. Answers
CREATE TABLE answers (
    id               UUID         NOT NULL,
    question_id      UUID         NOT NULL,
    label            VARCHAR(255),
    picture_filename VARCHAR(255),
    is_correct       BOOLEAN      NOT NULL DEFAULT FALSE,
    answer_order     INTEGER      NOT NULL,
    CONSTRAINT pk_answers PRIMARY KEY (id),
    CONSTRAINT fk_answers_question FOREIGN KEY (question_id) REFERENCES questions (id)
);

CREATE INDEX idx_answers_question_id
    ON answers (question_id);

-- 7. Quezaps (Quizzes)
CREATE TABLE quezaps (
    id          UUID                     NOT NULL,
    title       VARCHAR(100)             NOT NULL,
    description TEXT,
    author_id   UUID                     NOT NULL,
    is_public   BOOLEAN                  NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_quezaps PRIMARY KEY (id),
    CONSTRAINT fk_quezaps_author FOREIGN KEY (author_id) REFERENCES users (id)
);

CREATE INDEX idx_quezaps_author_id
    ON quezaps (author_id);

CREATE INDEX idx_quezaps_is_public
    ON quezaps (is_public);

CREATE INDEX idx_quezaps_title
    ON quezaps (title);

-- 8. Quezap Questions (Quiz slides join table)
CREATE TABLE quezap_questions (
    id             UUID    NOT NULL,
    quezap_id      UUID    NOT NULL,
    question_id    UUID    NOT NULL,
    timer_seconds  INTEGER NOT NULL DEFAULT 30,
    points         INTEGER NOT NULL DEFAULT 100,
    question_order INTEGER NOT NULL,
    CONSTRAINT pk_quezap_questions PRIMARY KEY (id),
    CONSTRAINT fk_quezap_questions_quezap FOREIGN KEY (quezap_id) REFERENCES quezaps (id),
    CONSTRAINT fk_quezap_questions_question FOREIGN KEY (question_id) REFERENCES questions (id)
);

CREATE INDEX idx_qq_quezap_id
    ON quezap_questions (quezap_id);

CREATE INDEX idx_qq_question_id
    ON quezap_questions (question_id);

-- 9. Sessions
CREATE TABLE sessions (
    id                           UUID                     NOT NULL,
    number                       BIGINT                   NOT NULL,
    name                         VARCHAR(100)             NOT NULL,
    current_slide_index          INTEGER                  NOT NULL DEFAULT 0,
    author_id                    UUID                     NOT NULL,
    quezap_id                    UUID,
    quezap_title                 VARCHAR(100),
    started_at                   TIMESTAMP(6) WITH TIME ZONE,
    current_slide_started_at     TIMESTAMP(6) WITH TIME ZONE,
    paused_at                    TIMESTAMP(6) WITH TIME ZONE,
    ended_at                     TIMESTAMP(6) WITH TIME ZONE,
    last_revealed_slide_index    INTEGER                  DEFAULT 0,
    progression_mode             VARCHAR(20)              NOT NULL DEFAULT 'MANUAL',
    is_paused                    BOOLEAN                  NOT NULL DEFAULT FALSE,
    explanation_duration_seconds INTEGER                  NOT NULL DEFAULT 15,
    mobile_correction_enabled    BOOLEAN                  NOT NULL DEFAULT FALSE,
    created_at                   TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    version                      BIGINT                   NOT NULL DEFAULT 0,
    CONSTRAINT pk_sessions PRIMARY KEY (id),
    CONSTRAINT fk_sessions_quezap FOREIGN KEY (quezap_id) REFERENCES quezaps (id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX idx_sessions_number
    ON sessions (number);

CREATE INDEX idx_sessions_author_id
    ON sessions (author_id);

-- 10. Session Participants
CREATE TABLE session_participants (
    id                          UUID                     NOT NULL,
    session_id                  UUID                     NOT NULL,
    name                        VARCHAR(65)              NOT NULL,
    score                       INTEGER                  NOT NULL DEFAULT 0,
    participation_token         VARCHAR(255)             NOT NULL,
    is_kicked                   BOOLEAN                  NOT NULL DEFAULT FALSE,
    joined_at                   TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    total_response_time_ms      BIGINT                   NOT NULL DEFAULT 0,
    last_answered_slide_index   INTEGER                  NOT NULL DEFAULT 0,
    last_slide_response_time_ms BIGINT                   NOT NULL DEFAULT 0,
    version                     BIGINT                   NOT NULL DEFAULT 0,
    CONSTRAINT pk_session_participants PRIMARY KEY (id),
    CONSTRAINT fk_session_participants_session FOREIGN KEY (session_id) REFERENCES sessions (id)
);

CREATE INDEX idx_sp_session_id
    ON session_participants (session_id);

CREATE UNIQUE INDEX idx_sp_token
    ON session_participants (participation_token);

-- 11. Session Answers
CREATE TABLE session_answers (
    id               UUID                     NOT NULL,
    session_id       UUID                     NOT NULL,
    participant_name VARCHAR(65)              NOT NULL,
    slide_index      INTEGER                  NOT NULL,
    answer_index     INTEGER                  NOT NULL DEFAULT 0,
    text_answer      VARCHAR(255),
    points_awarded   INTEGER                  NOT NULL DEFAULT 0,
    is_correct       BOOLEAN                  NOT NULL DEFAULT FALSE,
    answered_at      TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_session_answers PRIMARY KEY (id),
    CONSTRAINT uk_session_participant_slide UNIQUE (session_id, participant_name, slide_index),
    CONSTRAINT fk_session_answers_session FOREIGN KEY (session_id) REFERENCES sessions (id)
);

CREATE INDEX idx_sa_session_slide
    ON session_answers (session_id, slide_index);

CREATE INDEX idx_sa_session_participant
    ON session_answers (session_id, participant_name);

-- 12. Staged Pictures
CREATE TABLE staged_pictures (
    id          UUID                     NOT NULL,
    object_key  VARCHAR(255)             NOT NULL,
    picture_url VARCHAR(255)             NOT NULL,
    uploader_id UUID                     NOT NULL,
    created_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    expires_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_staged_pictures PRIMARY KEY (id)
);

CREATE INDEX idx_staged_pictures_expires_at
    ON staged_pictures (expires_at);

CREATE UNIQUE INDEX idx_staged_pictures_object_key
    ON staged_pictures (object_key);

CREATE UNIQUE INDEX idx_staged_pictures_picture_url
    ON staged_pictures (picture_url);
