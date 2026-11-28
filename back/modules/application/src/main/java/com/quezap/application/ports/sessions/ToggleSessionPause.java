package com.quezap.application.ports.sessions;

import java.util.UUID;

import com.quezap.lib.ddd.usecases.UsecaseHandler;
import com.quezap.lib.ddd.usecases.UsecaseInput;
import com.quezap.lib.ddd.usecases.UsecaseOutput;

public interface ToggleSessionPause {
  record Input(UUID sessionId, UUID requesterId, boolean paused, boolean showJoinCode)
      implements UsecaseInput {
    public Input(UUID sessionId, UUID requesterId, boolean paused) {
      this(sessionId, requesterId, paused, false);
    }
  }

  record Output(UUID sessionId, boolean isPaused, boolean showJoinCode) implements UsecaseOutput {
    public Output(UUID sessionId, boolean isPaused) {
      this(sessionId, isPaused, false);
    }
  }

  interface ToggleSessionPauseUsecase extends UsecaseHandler<Input, Output> {}
}
