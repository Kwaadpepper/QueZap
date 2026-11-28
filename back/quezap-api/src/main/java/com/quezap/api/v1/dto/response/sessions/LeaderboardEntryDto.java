package com.quezap.api.v1.dto.response.sessions;

import org.jspecify.annotations.Nullable;

public record LeaderboardEntryDto(
    int rank, String participantName, int score, int delta, int streak, @Nullable String avatarId) {

  public LeaderboardEntryDto(int rank, String participantName, int score, int delta, int streak) {
    this(rank, participantName, score, delta, streak, null);
  }
}
