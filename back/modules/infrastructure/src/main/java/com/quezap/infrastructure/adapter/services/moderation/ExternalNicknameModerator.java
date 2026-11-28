package com.quezap.infrastructure.adapter.services.moderation;

/**
 * External AI moderation port (Option C), invoked only for nicknames that are neither already in
 * the permanent blocklist nor resolved by the local deterministic engine.
 */
public interface ExternalNicknameModerator {

  sealed interface Verdict {
    record Allowed() implements Verdict {}

    record Blocked(String source, String category) implements Verdict {}

    record Unavailable() implements Verdict {}
  }

  boolean isEnabled();

  Verdict evaluate(String rawNickname);
}
