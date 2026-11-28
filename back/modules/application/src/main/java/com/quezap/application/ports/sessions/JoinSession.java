package com.quezap.application.ports.sessions;

import java.util.UUID;

import com.quezap.lib.ddd.usecases.UsecaseHandler;
import com.quezap.lib.ddd.usecases.UsecaseInput;
import com.quezap.lib.ddd.usecases.UsecaseOutput;

import org.jspecify.annotations.Nullable;

public interface JoinSession {
  record Input(
      String code,
      String participantName,
      @Nullable String existingToken,
      @Nullable String avatarId)
      implements UsecaseInput {
    public Input(String code, String participantName, @Nullable String existingToken) {
      this(code, participantName, existingToken, null);
    }
  }

  record Output(
      UUID sessionId, String participationToken, String participantName, @Nullable String avatarId)
      implements UsecaseOutput {
    public Output(UUID sessionId, String participationToken, String participantName) {
      this(sessionId, participationToken, participantName, null);
    }
  }

  interface JoinSessionUsecase extends UsecaseHandler<Input, Output> {}
}
