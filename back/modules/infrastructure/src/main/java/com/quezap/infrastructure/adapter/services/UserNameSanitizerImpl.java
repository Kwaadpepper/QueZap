package com.quezap.infrastructure.adapter.services;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.quezap.application.config.ProfanityConfig;
import com.quezap.domain.models.valueobjects.participations.NicknameModerationResult;
import com.quezap.domain.models.valueobjects.participations.NicknameModerationResult.RejectionReason;
import com.quezap.domain.ports.services.UserNameSanitizer;
import com.quezap.infrastructure.adapter.services.moderation.BlockedNicknameStore;
import com.quezap.infrastructure.adapter.services.moderation.ExternalNicknameModerator;
import com.quezap.infrastructure.adapter.services.moderation.LocalNicknameFilter;
import com.quezap.infrastructure.adapter.services.moderation.NicknameNormalizer;

import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Service
public class UserNameSanitizerImpl implements UserNameSanitizer {

  private static final Logger logger = LoggerFactory.getLogger(UserNameSanitizerImpl.class);
  private static final int ALLOWED_CACHE_MAX_SIZE = 4096;

  private final NicknameNormalizer normalizer;
  private final LocalNicknameFilter localFilter;
  private final @Nullable BlockedNicknameStore blockedNicknameStore;
  private final @Nullable ExternalNicknameModerator externalModerator;

  /**
   * Bounded LRU in-memory cache of nicknames already approved by Mistral AI so we do not re-query
   * the external API for repeated joins, without permanently storing students' names in database.
   */
  private final Map<String, Boolean> aiAllowedCache =
      Collections.synchronizedMap(
          new LinkedHashMap<>(256, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, Boolean> eldest) {
              return size() > ALLOWED_CACHE_MAX_SIZE;
            }
          });

  @Autowired
  public UserNameSanitizerImpl(
      ProfanityConfig profanityConfig,
      BlockedNicknameStore blockedNicknameStore,
      ExternalNicknameModerator externalModerator) {
    this(new NicknameNormalizer(), profanityConfig, blockedNicknameStore, externalModerator, true);
  }

  /** Convenience constructor for unit tests without DB/external dependencies. */
  public UserNameSanitizerImpl(ProfanityConfig profanityConfig) {
    this(new NicknameNormalizer(), profanityConfig, null, null, false);
  }

  private UserNameSanitizerImpl(
      NicknameNormalizer normalizer,
      ProfanityConfig profanityConfig,
      @Nullable BlockedNicknameStore blockedNicknameStore,
      @Nullable ExternalNicknameModerator externalModerator,
      boolean unusedMarker) {
    this.normalizer = normalizer;
    this.localFilter =
        new LocalNicknameFilter(this.normalizer, profanityConfig.getForbiddenWords());
    this.blockedNicknameStore = blockedNicknameStore;
    this.externalModerator = externalModerator;
  }

  @Override
  public String sanitize(String userName) {
    return switch (moderate(userName)) {
      case NicknameModerationResult.Accepted(var displayName) -> displayName;
      case NicknameModerationResult.Rejected(_) -> "";
    };
  }

  @Override
  public NicknameModerationResult moderate(String userName) {
    final var analyzed = normalizer.analyze(userName);

    if (analyzed.hasForbiddenSymbols()) {
      return NicknameModerationResult.rejected(RejectionReason.INAPPROPRIATE_CONTENT);
    }

    if (analyzed.hasInvalidCharacters()) {
      return NicknameModerationResult.rejected(RejectionReason.INVALID_CHARACTERS);
    }

    if (analyzed.displayName().isBlank()) {
      return NicknameModerationResult.rejected(RejectionReason.EMPTY);
    }

    // 1. Check permanent blocklist (memory cache + PostgreSQL) first.
    if (blockedNicknameStore != null
        && blockedNicknameStore.isBlocked(
            analyzed.normalizedKey(), analyzed.compactKey(), analyzed.allTokenVariants())) {
      logger.debug("Nickname rejected via permanent blocklist: key={}", analyzed.normalizedKey());
      return NicknameModerationResult.rejected(RejectionReason.INAPPROPRIATE_CONTENT);
    }

    // 2. Local deterministic filter (Option B): fast, offline, Scunthorpe-safe.
    final var localEval = localFilter.evaluate(analyzed);
    if (localEval.status() == LocalNicknameFilter.LocalEvaluation.Status.BLOCKED) {
      logger.debug(
          "Nickname rejected via local moderation rule [{}]: key={}",
          localEval.matchedCategory(),
          analyzed.normalizedKey());
      return NicknameModerationResult.rejected(RejectionReason.INAPPROPRIATE_CONTENT);
    }
    if (localEval.status() == LocalNicknameFilter.LocalEvaluation.Status.ALLOWLISTED) {
      return NicknameModerationResult.accepted(analyzed.displayName());
    }

    // 3. Optional Mistral Moderation API (Option C) with permanent persistence of blocked hits.
    if (externalModerator != null && externalModerator.isEnabled()) {
      final var cacheKey = analyzed.normalizedKey();
      if (!Boolean.TRUE.equals(aiAllowedCache.get(cacheKey))) {
        final var verdict = externalModerator.evaluate(analyzed.displayName());
        switch (verdict) {
          case ExternalNicknameModerator.Verdict.Blocked(var source, var category) -> {
            logger.info(
                "Nickname blocked by {} (category={}) and persisted permanently: key={}",
                source,
                category,
                analyzed.normalizedKey());
            if (blockedNicknameStore != null) {
              try {
                blockedNicknameStore.recordBlocked(
                    analyzed.normalizedKey(),
                    analyzed.compactKey(),
                    analyzed.displayName(),
                    source,
                    category);
              } catch (RuntimeException ex) {
                logger.warn(
                    "Unable to persist blocked nickname '{}': {}",
                    analyzed.normalizedKey(),
                    ex.getMessage());
              }
            }
            return NicknameModerationResult.rejected(RejectionReason.INAPPROPRIATE_CONTENT);
          }
          case ExternalNicknameModerator.Verdict.Allowed() ->
              aiAllowedCache.put(cacheKey, Boolean.TRUE);
          case ExternalNicknameModerator.Verdict.Unavailable() -> {
            // Fail-open on external outage; do not cache so future joins can still be checked.
          }
        }
      }
    }

    return NicknameModerationResult.accepted(analyzed.displayName());
  }

  @Override
  public void blockPermanently(String userName, String source, String category) {
    final var analyzed = normalizer.analyze(userName);
    if (analyzed.normalizedKey().isBlank()) {
      return;
    }

    aiAllowedCache.remove(analyzed.normalizedKey());

    if (blockedNicknameStore == null) {
      return;
    }

    blockedNicknameStore.recordBlocked(
        analyzed.normalizedKey(), analyzed.compactKey(), analyzed.displayName(), source, category);
    logger.info(
        "Nickname permanently blocked by {} (category={}): key={}",
        source,
        category,
        analyzed.normalizedKey());
  }
}
