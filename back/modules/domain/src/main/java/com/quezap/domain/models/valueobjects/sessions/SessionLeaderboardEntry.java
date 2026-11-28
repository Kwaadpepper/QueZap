package com.quezap.domain.models.valueobjects.sessions;

import org.jspecify.annotations.Nullable;

public record SessionLeaderboardEntry(
    int rank,
    String participantName,
    int score,
    int delta,
    int streak,
    int correctCount,
    @Nullable String avatarId) {

  public SessionLeaderboardEntry(
      int rank, String participantName, int score, int delta, int streak, int correctCount) {
    this(rank, participantName, score, delta, streak, correctCount, null);
  }
}
