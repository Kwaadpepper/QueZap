package com.quezap.domain.models.valueobjects.sessions;

public record SessionAnswerEvaluation(
    boolean isCorrect, int pointsAwarded, long elapsedMillis, int responseTimeMs) {

  public SessionAnswerEvaluation(boolean isCorrect, int pointsAwarded, long elapsedMillis) {
    this(isCorrect, pointsAwarded, elapsedMillis, (int) Math.max(0L, elapsedMillis));
  }
}
