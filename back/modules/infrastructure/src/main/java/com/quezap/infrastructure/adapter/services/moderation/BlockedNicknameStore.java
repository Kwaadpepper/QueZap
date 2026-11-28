package com.quezap.infrastructure.adapter.services.moderation;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

import org.jspecify.annotations.Nullable;

public interface BlockedNicknameStore {

  record BlockedEntry(
      String normalizedKey,
      @Nullable String compactKey,
      String sampleInput,
      String source,
      String category,
      Instant createdAt) {}

  boolean isBlocked(
      String normalizedKey, @Nullable String compactKey, Collection<String> normalizedTokens);

  void recordBlocked(
      String normalizedKey,
      @Nullable String compactKey,
      String sampleInput,
      String source,
      String category);

  boolean removeBlocked(String normalizedKey);

  List<BlockedEntry> listAll();
}
