package com.quezap.api.v1.dto.sessions;

import org.jspecify.annotations.Nullable;

public record SessionPauseRequestDto(boolean paused, @Nullable Boolean showJoinCode) {
  public SessionPauseRequestDto(boolean paused) {
    this(paused, false);
  }

  public boolean effectiveShowJoinCode() {
    return paused && Boolean.TRUE.equals(showJoinCode);
  }
}
