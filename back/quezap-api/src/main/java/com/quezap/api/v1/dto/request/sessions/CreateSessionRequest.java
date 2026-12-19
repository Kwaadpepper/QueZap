package com.quezap.api.v1.dto.request.sessions;

import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

public record CreateSessionRequest(
    @NotBlank(message = MSG_REQUIRED) @Size(max = 100, message = MSG_MAX_LENGTH) String name,
    @Nullable UUID quezapId,
    @Nullable String progressionMode,
    @Nullable Integer explanationDurationSeconds,
    @Nullable String audioPreset,
    @Nullable @Size(max = 512, message = MSG_YOUTUBE_MAX_LENGTH) String lobbyYoutubeUrl) {
  private static final String MSG_REQUIRED = "Session name is required";
  private static final String MSG_MAX_LENGTH = "Session name cannot exceed 100 characters";
  private static final String MSG_YOUTUBE_MAX_LENGTH = "YouTube URL cannot exceed 512 characters";

  public CreateSessionRequest(String name, @Nullable UUID quezapId) {
    this(name, quezapId, null, null, null, null);
  }

  public CreateSessionRequest(
      String name,
      @Nullable UUID quezapId,
      @Nullable String progressionMode,
      @Nullable Integer explanationDurationSeconds) {
    this(name, quezapId, progressionMode, explanationDurationSeconds, null, null);
  }
}
