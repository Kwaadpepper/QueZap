package com.quezap.application.ports.sessions;

import java.util.UUID;

import com.quezap.lib.ddd.usecases.UsecaseHandler;
import com.quezap.lib.ddd.usecases.UsecaseInput;
import com.quezap.lib.ddd.usecases.UsecaseOutput;

import org.jspecify.annotations.Nullable;

public interface CreateSession {
  record Input(
      UUID authorId,
      String name,
      @Nullable UUID quezapId,
      @Nullable String progressionMode,
      @Nullable Integer explanationDurationSeconds,
      @Nullable String audioPreset,
      @Nullable String lobbyYoutubeUrl)
      implements UsecaseInput {
    public Input(UUID authorId, String name, @Nullable UUID quezapId) {
      this(authorId, name, quezapId, null, null, null, null);
    }

    public Input(
        UUID authorId,
        String name,
        @Nullable UUID quezapId,
        @Nullable String progressionMode,
        @Nullable Integer explanationDurationSeconds) {
      this(authorId, name, quezapId, progressionMode, explanationDurationSeconds, null, null);
    }
  }

  record Output(UUID id, long number, String code) implements UsecaseOutput {}

  interface CreateSessionUsecase extends UsecaseHandler<Input, Output> {}
}
