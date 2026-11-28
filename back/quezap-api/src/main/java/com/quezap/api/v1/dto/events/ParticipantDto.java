package com.quezap.api.v1.dto.events;

import java.time.Instant;

import org.jspecify.annotations.Nullable;

public record ParticipantDto(String name, Instant joinedAt, @Nullable String avatarId) {

  public ParticipantDto(String name, Instant joinedAt) {
    this(name, joinedAt, null);
  }
}
