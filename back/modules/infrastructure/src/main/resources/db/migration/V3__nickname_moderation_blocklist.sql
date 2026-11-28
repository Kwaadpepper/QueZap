-- =============================================================================
-- QueZap — V3 Nickname Moderation Permanent Blocklist & Cache
-- =============================================================================
-- Persists permanently blocked nicknames (e.g. detected by Mistral Moderation
-- API or added manually by an administrator) so they are rejected immediately
-- without re-querying external APIs, even across restarts or API outages.
-- =============================================================================

CREATE TABLE blocked_nicknames (
    normalized_key VARCHAR(120)                NOT NULL,
    compact_key    VARCHAR(120)                NULL,
    sample_input   VARCHAR(100)                NOT NULL,
    source         VARCHAR(32)                 NOT NULL,
    category       VARCHAR(64)                 NOT NULL,
    created_at     TIMESTAMP(6) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_blocked_nicknames PRIMARY KEY (normalized_key)
);

CREATE INDEX idx_blocked_nicknames_compact_key
    ON blocked_nicknames (compact_key);
