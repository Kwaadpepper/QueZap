package com.quezap.api.v1.dto.request.sessions;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

public record RenameParticipantRequest(
    @NotBlank(message = N_REQ) @Size(min = 2, max = 50, message = N_LEN) String participantName,
    @Nullable @Size(max = 50, message = A_LEN) String avatarId) {

  private static final String N_REQ = "Participant name is required";
  private static final String N_LEN = "Participant name must be 2 to 50 chars";
  private static final String A_LEN = "Avatar identifier must be at most 50 chars";

  public RenameParticipantRequest(String participantName) {
    this(participantName, null);
  }
}
