package com.quezap.domain.ports.services;

import com.quezap.domain.models.valueobjects.participations.NicknameModerationResult;

public interface UserNameSanitizer {
  String sanitize(String userName);

  default NicknameModerationResult moderate(String userName) {
    final var sanitized = sanitize(userName);
    if (sanitized.isBlank()) {
      return NicknameModerationResult.rejected(
          NicknameModerationResult.RejectionReason.INAPPROPRIATE_CONTENT);
    }
    return NicknameModerationResult.accepted(sanitized);
  }

  default void blockPermanently(String userName, String source, String category) {}
}
