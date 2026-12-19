package com.quezap.api.v1.dto.response.sessions;

import java.util.List;

import org.jspecify.annotations.Nullable;

public record QuestionReportDto(
    int questionOrder,
    String questionLabel,
    String questionType,
    @Nullable String pictureUrl,
    @Nullable String secondaryPictureUrl,
    int totalAnswers,
    int correctAnswers,
    double successRate,
    @Nullable Integer averageResponseTimeMs,
    List<QuestionAnswerStatDto> answers) {

  public QuestionReportDto(
      int questionOrder,
      String questionLabel,
      String questionType,
      @Nullable String pictureUrl,
      int totalAnswers,
      int correctAnswers,
      double successRate,
      List<QuestionAnswerStatDto> answers) {
    this(
        questionOrder,
        questionLabel,
        questionType,
        pictureUrl,
        null,
        totalAnswers,
        correctAnswers,
        successRate,
        null,
        answers);
  }
}
