package com.quezap.api.v1.dto.request.quezaps;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.jspecify.annotations.Nullable;

public record InlineQuestionRequest(
    @Nullable UUID id,
    @NotBlank(message = "Question label cannot be blank") String label,
    @Nullable String type,
    @Nullable String pictureFilename,
    @Nullable String secondaryPictureFilename,
    @Nullable String backgroundPictureFilename,
    @Nullable UUID themeId,
    @Nullable String themeName,
    @Nullable List<@Valid InlineAnswerRequest> answers) {
  public InlineQuestionRequest(
      @Nullable UUID id,
      String label,
      @Nullable String type,
      @Nullable String pictureFilename,
      @Nullable UUID themeId,
      @Nullable String themeName,
      @Nullable List<@Valid InlineAnswerRequest> answers) {
    this(id, label, type, pictureFilename, null, null, themeId, themeName, answers);
  }

  public InlineQuestionRequest(
      @Nullable UUID id,
      String label,
      @Nullable String type,
      @Nullable String pictureFilename,
      @Nullable String backgroundPictureFilename,
      @Nullable UUID themeId,
      @Nullable String themeName,
      @Nullable List<@Valid InlineAnswerRequest> answers) {
    this(
        id,
        label,
        type,
        pictureFilename,
        null,
        backgroundPictureFilename,
        themeId,
        themeName,
        answers);
  }
}
