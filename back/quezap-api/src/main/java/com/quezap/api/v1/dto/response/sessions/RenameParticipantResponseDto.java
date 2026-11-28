package com.quezap.api.v1.dto.response.sessions;

import java.util.UUID;

public record RenameParticipantResponseDto(UUID sessionId, String participantName) {}
