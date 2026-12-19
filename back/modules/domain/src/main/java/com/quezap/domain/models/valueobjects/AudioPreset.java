package com.quezap.domain.models.valueobjects;

import java.util.Locale;

import com.quezap.domain.models.valueobjects.sessions.SessionDomainException;

import org.jspecify.annotations.Nullable;

public enum AudioPreset {
  TV_QUIZ,
  CHILL,
  TENSION,
  ARCADE,
  NONE;

  public static AudioPreset parse(@Nullable String raw) {
    if (raw == null || raw.isBlank()) {
      return TV_QUIZ;
    }
    try {
      return AudioPreset.valueOf(raw.trim().toUpperCase(Locale.ROOT));
    } catch (IllegalArgumentException _) {
      throw SessionDomainException.badRequest("Invalid audio preset: " + raw);
    }
  }

  public static AudioPreset parseOrDefault(@Nullable String raw) {
    if (raw == null || raw.isBlank()) {
      return TV_QUIZ;
    }
    try {
      return AudioPreset.valueOf(raw.trim().toUpperCase(Locale.ROOT));
    } catch (IllegalArgumentException _) {
      return TV_QUIZ;
    }
  }
}
