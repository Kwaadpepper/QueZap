package com.quezap.infrastructure.adapter.services.moderation;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.quezap.infrastructure.adapter.persistence.jpa.entities.BlockedNicknameJpaEntity;
import com.quezap.infrastructure.adapter.persistence.jpa.repositories.BlockedNicknameJpaRepository;

import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Service
public class BlockedNicknameJpaStore implements BlockedNicknameStore {
  private static final Logger logger = LoggerFactory.getLogger(BlockedNicknameJpaStore.class);
  private static final int MAX_KEY_LENGTH = 120;
  private static final int MAX_SAMPLE_LENGTH = 100;
  private static final int MIN_COMPACT_KEY_LENGTH = 4;
  private static final int MIN_TOKEN_LOOKUP_LENGTH = 3;

  private final BlockedNicknameJpaRepository repository;
  private final Set<String> cachedNormalizedKeys = ConcurrentHashMap.newKeySet();
  private final Set<String> cachedCompactKeys = ConcurrentHashMap.newKeySet();

  public BlockedNicknameJpaStore(BlockedNicknameJpaRepository repository) {
    this.repository = repository;
  }

  @Override
  @Transactional(readOnly = true)
  public boolean isBlocked(
      String normalizedKey, @Nullable String compactKey, Collection<String> normalizedTokens) {
    final var key = truncate(normalizedKey, MAX_KEY_LENGTH);
    if (key.isEmpty()) {
      return false;
    }

    if (cachedNormalizedKeys.contains(key)) {
      return true;
    }

    final var effectiveCompact = normalizeCompactKey(compactKey);
    if (effectiveCompact != null && cachedCompactKeys.contains(effectiveCompact)) {
      return true;
    }

    for (final var token : normalizedTokens) {
      if (token.length() >= MIN_TOKEN_LOOKUP_LENGTH && cachedNormalizedKeys.contains(token)) {
        return true;
      }
    }

    if (repository.existsByNormalizedKey(key)) {
      cachedNormalizedKeys.add(key);
      return true;
    }

    if (effectiveCompact != null && repository.existsByCompactKey(effectiveCompact)) {
      cachedCompactKeys.add(effectiveCompact);
      return true;
    }

    for (final var token : normalizedTokens) {
      if (token.length() >= MIN_TOKEN_LOOKUP_LENGTH && !token.equals(key)) {
        final var tokenKey = truncate(token, MAX_KEY_LENGTH);
        if (repository.existsByNormalizedKey(tokenKey)) {
          cachedNormalizedKeys.add(tokenKey);
          return true;
        }
      }
    }

    return false;
  }

  @Override
  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void recordBlocked(
      String normalizedKey,
      @Nullable String compactKey,
      String sampleInput,
      String source,
      String category) {
    final var key = truncate(normalizedKey, MAX_KEY_LENGTH);
    if (key.isEmpty()) {
      return;
    }

    final var effectiveCompact = normalizeCompactKey(compactKey);
    cachedNormalizedKeys.add(key);
    if (effectiveCompact != null) {
      cachedCompactKeys.add(effectiveCompact);
    }

    if (repository.existsByNormalizedKey(key)) {
      return;
    }

    final var entity =
        new BlockedNicknameJpaEntity(
            key,
            effectiveCompact,
            truncate(sampleInput, MAX_SAMPLE_LENGTH),
            truncate(source, 32),
            truncate(category, 64),
            Instant.now());
    try {
      repository.saveAndFlush(entity);
    } catch (DataIntegrityViolationException e) {
      logger.debug("Blocked nickname '{}' was already recorded concurrently", key);
    }
  }

  @Override
  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public boolean removeBlocked(String normalizedKey) {
    final var key = truncate(normalizedKey, MAX_KEY_LENGTH);
    final var existing = repository.findById(key);
    if (existing.isEmpty()) {
      return false;
    }
    final var compact = existing.get().getCompactKey();
    repository.deleteById(key);
    cachedNormalizedKeys.remove(key);
    if (compact != null) {
      cachedCompactKeys.remove(compact);
    }
    return true;
  }

  @Override
  @Transactional(readOnly = true)
  public List<BlockedEntry> listAll() {
    return repository.findAllByOrderByCreatedAtDesc().stream()
        .map(
            e ->
                new BlockedEntry(
                    e.getNormalizedKey(),
                    e.getCompactKey(),
                    e.getSampleInput(),
                    e.getSource(),
                    e.getCategory(),
                    e.getCreatedAt()))
        .toList();
  }

  private static @Nullable String normalizeCompactKey(@Nullable String compactKey) {
    if (compactKey == null || compactKey.length() < MIN_COMPACT_KEY_LENGTH) {
      return null;
    }
    return truncate(compactKey, MAX_KEY_LENGTH);
  }

  private static String truncate(String value, int maxLength) {
    final var trimmed = value.trim();
    return trimmed.length() <= maxLength ? trimmed : trimmed.substring(0, maxLength);
  }
}
