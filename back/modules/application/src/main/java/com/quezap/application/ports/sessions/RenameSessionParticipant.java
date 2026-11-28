package com.quezap.application.ports.sessions;

import java.util.UUID;

import com.quezap.lib.ddd.usecases.UsecaseHandler;
import com.quezap.lib.ddd.usecases.UsecaseInput;
import com.quezap.lib.ddd.usecases.UsecaseOutput;

import org.jspecify.annotations.Nullable;

public interface RenameSessionParticipant {
  record Input(
      UUID sessionId,
      @Nullable String participationToken,
      String newParticipantName,
      @Nullable String avatarId)
      implements UsecaseInput {
    public Input(UUID sessionId, @Nullable String participationToken, String newParticipantName) {
      this(sessionId, participationToken, newParticipantName, null);
    }
  }

  record Output(UUID sessionId, String participantName, @Nullable String avatarId)
      implements UsecaseOutput {
    public Output(UUID sessionId, String participantName) {
      this(sessionId, participantName, null);
    }
  }

  interface RenameSessionParticipantUsecase extends UsecaseHandler<Input, Output> {}
}
