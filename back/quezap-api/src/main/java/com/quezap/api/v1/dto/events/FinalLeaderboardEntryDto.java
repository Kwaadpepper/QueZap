package com.quezap.api.v1.dto.events;

import org.jspecify.annotations.Nullable;

public record FinalLeaderboardEntryDto(
    int rank, String participantName, int totalScore, int correctCount, @Nullable String avatarId) {

  public FinalLeaderboardEntryDto(
      int rank, String participantName, int totalScore, int correctCount) {
    this(rank, participantName, totalScore, correctCount, null);
  }
}
