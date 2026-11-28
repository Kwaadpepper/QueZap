package com.quezap.api.v1.dto.response.sessions;

import java.util.UUID;

import org.jspecify.annotations.Nullable;

public record JoinSessionResponseDto(
    UUID sessionId, String participationToken, String participantName, @Nullable String avatarId) {

  public JoinSessionResponseDto(UUID sessionId, String participationToken, String participantName) {
    this(sessionId, participationToken, participantName, null);
  }
}
