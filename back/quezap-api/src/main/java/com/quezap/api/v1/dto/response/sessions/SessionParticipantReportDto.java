package com.quezap.api.v1.dto.response.sessions;

import org.jspecify.annotations.Nullable;

public record SessionParticipantReportDto(
    int rank,
    String participantName,
    int totalScore,
    int correctCount,
    int totalQuestions,
    double accuracyRate,
    @Nullable String avatarId,
    @Nullable Integer averageResponseTimeMs) {

  public SessionParticipantReportDto(
      int rank,
      String participantName,
      int totalScore,
      int correctCount,
      int totalQuestions,
      double accuracyRate) {
    this(rank, participantName, totalScore, correctCount, totalQuestions, accuracyRate, null, null);
  }

  public SessionParticipantReportDto(
      int rank,
      String participantName,
      int totalScore,
      int correctCount,
      int totalQuestions,
      double accuracyRate,
      @Nullable String avatarId) {
    this(
        rank,
        participantName,
        totalScore,
        correctCount,
        totalQuestions,
        accuracyRate,
        avatarId,
        null);
  }
}
