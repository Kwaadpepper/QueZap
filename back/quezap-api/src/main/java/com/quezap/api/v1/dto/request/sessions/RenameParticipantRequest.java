package com.quezap.api.v1.dto.request.sessions;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RenameParticipantRequest(
    @NotBlank(message = "Participant name is required") @Size(min = 2, max = 50, message = "Participant name must be 2 to 50 chars") String participantName) {}
