package com.quezap.api.v1.dto.response.sessions;

import java.util.UUID;

import org.jspecify.annotations.Nullable;

public record RenameParticipantResponseDto(
    UUID sessionId, String participantName, @Nullable String avatarId) {

  public RenameParticipantResponseDto(UUID sessionId, String participantName) {
    this(sessionId, participantName, null);
  }
}
