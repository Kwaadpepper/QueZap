package com.quezap.domain.models.valueobjects.participations;

public sealed interface NicknameModerationResult {

  record Accepted(String displayName) implements NicknameModerationResult {}

  record Rejected(RejectionReason reason) implements NicknameModerationResult {}

  enum RejectionReason {
    EMPTY,
    INVALID_CHARACTERS,
    INAPPROPRIATE_CONTENT
  }

  static Accepted accepted(String displayName) {
    return new Accepted(displayName);
  }

  static Rejected rejected(RejectionReason reason) {
    return new Rejected(reason);
  }
}
