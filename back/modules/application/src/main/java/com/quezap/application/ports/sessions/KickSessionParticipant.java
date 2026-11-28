package com.quezap.application.ports.sessions;

import java.util.UUID;

import com.quezap.lib.ddd.usecases.UsecaseHandler;
import com.quezap.lib.ddd.usecases.UsecaseInput;
import com.quezap.lib.ddd.usecases.UsecaseOutput;

public interface KickSessionParticipant {
  record Input(UUID sessionId, UUID requesterId, String participantName, boolean banNickname)
      implements UsecaseInput {
    public Input(UUID sessionId, UUID requesterId, String participantName) {
      this(sessionId, requesterId, participantName, false);
    }
  }

  record Output() implements UsecaseOutput {}

  interface KickSessionParticipantUsecase extends UsecaseHandler<Input, Output> {}
}
