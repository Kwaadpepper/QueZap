package com.quezap.application.ports.sessions;

import java.util.UUID;

import com.quezap.lib.ddd.usecases.UsecaseHandler;
import com.quezap.lib.ddd.usecases.UsecaseInput;
import com.quezap.lib.ddd.usecases.UsecaseOutput;

import org.jspecify.annotations.Nullable;

public interface RenameSessionParticipant {
  record Input(UUID sessionId, @Nullable String participationToken, String newParticipantName)
      implements UsecaseInput {}

  record Output(UUID sessionId, String participantName) implements UsecaseOutput {}

  interface RenameSessionParticipantUsecase extends UsecaseHandler<Input, Output> {}
}
