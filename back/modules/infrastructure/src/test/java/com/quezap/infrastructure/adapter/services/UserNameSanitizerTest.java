package com.quezap.infrastructure.adapter.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import com.quezap.application.config.ProfanityConfig;
import com.quezap.domain.models.valueobjects.participations.NicknameModerationResult;
import com.quezap.domain.models.valueobjects.participations.NicknameModerationResult.RejectionReason;
import com.quezap.infrastructure.adapter.services.moderation.BlockedNicknameStore;
import com.quezap.infrastructure.adapter.services.moderation.ExternalNicknameModerator;
import com.quezap.infrastructure.adapter.services.moderation.ExternalNicknameModerator.Verdict;

import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class UserNameSanitizerTest {

  private final Set<String> customWords = Set.of("crotte");
  private final UserNameSanitizerImpl offlineSanitizer =
      new UserNameSanitizerImpl(new ProfanityConfig(customWords));

  @ParameterizedTest
  @CsvSource({
    "'John Doe','John Doe'",
    "'  John   Doe  ','John Doe'",
    "'AlicePro','AlicePro'",
    "'Léa_01','Léa_01'",
    "'Jean-Édouard','Jean-Édouard'",
    "'Constance','Constance'",
    "'Constance M','Constance M'",
    "'Conrad','Conrad'",
    "'Fanny','Fanny'",
    "'Cassie','Cassie'",
    "'Nassim','Nassim'",
    "'Titouan','Titouan'",
    "'Benoît','Benoît'",
    "'Hassan','Hassan'",
    "'Pascal','Pascal'",
    "'Analia','Analia'",
  })
  void acceptsLegitimateAndScunthorpeProneNicknamesWithoutMutilation(
      String input, String expectedDisplay) {
    final var result = offlineSanitizer.moderate(input);
    assertThat(result).isEqualTo(NicknameModerationResult.accepted(expectedDisplay));
    assertThat(offlineSanitizer.sanitize(input)).isEqualTo(expectedDisplay);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "nazi",
        "NAZI",
        "N4z1",
        "N.a.z.i",
        "N a z i",
        "N_a_z_i",
        "naaaaziii",
        "Nàzî",
        "Νаzі",
        "𝓷𝓪𝔃𝓲",
        "supernazi",
        "Alice n a z i",
        "Constance nazi",
        "hitler",
        "H1tl3r",
        "Adolf",
        "gestapo",
        "auschwitz",
        "卐",
        "Fuck",
        "fuck",
        "f0ck",
        "sh1t",
        "sh1t f0ck Alice",
        "shit john doe",
        "shitjohnshitdoeshit",
        "crotte",
        "fdp",
        "ntm",
        "tg",
        "pd",
        "s4l0pe",
        "c0nn4rd",
        "p u t a i n",
        "c.o.n.n.a.r.d",
        "b0ugn0ule",
      })
  void rejectsOffensiveHateSpeechAndObfuscatedNicknamesExplicitly(String offensiveInput) {
    final var result = offlineSanitizer.moderate(offensiveInput);
    assertThat(result)
        .isEqualTo(NicknameModerationResult.rejected(RejectionReason.INAPPROPRIATE_CONTENT));
    assertThat(offlineSanitizer.sanitize(offensiveInput)).isEmpty();
  }

  @Test
  void rejectsBlankHtmlAndZalgoInputs() {
    assertThat(offlineSanitizer.moderate("   "))
        .isEqualTo(NicknameModerationResult.rejected(RejectionReason.EMPTY));
    assertThat(offlineSanitizer.moderate(""))
        .isEqualTo(NicknameModerationResult.rejected(RejectionReason.EMPTY));
    assertThat(offlineSanitizer.moderate("<script>alert(1)</script>"))
        .isEqualTo(NicknameModerationResult.rejected(RejectionReason.INVALID_CHARACTERS));
    assertThat(offlineSanitizer.moderate("<b>Bob</b>"))
        .isEqualTo(NicknameModerationResult.rejected(RejectionReason.INVALID_CHARACTERS));
    final var zalgo =
        new StringBuilder("A")
            .appendCodePoint(0x0301)
            .appendCodePoint(0x0302)
            .appendCodePoint(0x0303)
            .appendCodePoint(0x0304)
            .append("lice")
            .toString();
    assertThat(offlineSanitizer.moderate(zalgo))
        .isEqualTo(NicknameModerationResult.rejected(RejectionReason.INVALID_CHARACTERS));
  }

  @Test
  void skipsExternalModerationForAllowlistedFirstNames() {
    final var store = new InMemoryBlockedNicknameStore();
    final var mistral = mock(ExternalNicknameModerator.class);
    when(mistral.isEnabled()).thenReturn(true);

    final var moderator = new UserNameSanitizerImpl(new ProfanityConfig(Set.of()), store, mistral);

    assertThat(moderator.moderate("Constance"))
        .isEqualTo(NicknameModerationResult.accepted("Constance"));
    assertThat(moderator.moderate("Alice M"))
        .isEqualTo(NicknameModerationResult.accepted("Alice M"));

    verifyNoInteractions(mistral);
  }

  @Test
  void permanentlyMemorizesMistralBlockedNicknamesAndNeverRequeriesExternalApi() {
    final var store = new InMemoryBlockedNicknameStore();
    final var mistral = mock(ExternalNicknameModerator.class);
    when(mistral.isEnabled()).thenReturn(true);
    when(mistral.evaluate("Je vais tout cramer"))
        .thenReturn(new Verdict.Blocked("MISTRAL_AI", "violence_and_threats"));

    final var moderator = new UserNameSanitizerImpl(new ProfanityConfig(Set.of()), store, mistral);

    // 1st attempt: calls Mistral, gets blocked, and persists permanently in store.
    assertThat(moderator.moderate("Je vais tout cramer"))
        .isEqualTo(NicknameModerationResult.rejected(RejectionReason.INAPPROPRIATE_CONTENT));
    verify(mistral, times(1)).evaluate("Je vais tout cramer");
    assertThat(store.listAll()).hasSize(1);
    assertThat(store.listAll().getFirst().source()).isEqualTo("MISTRAL_AI");
    assertThat(store.listAll().getFirst().category()).isEqualTo("violence_and_threats");

    // 2nd attempt with obfuscated variation: blocked immediately from permanent store.
    assertThat(moderator.moderate("J3  v41s   t0ut  cr4m3r!!"))
        .isEqualTo(NicknameModerationResult.rejected(RejectionReason.INAPPROPRIATE_CONTENT));
    verify(mistral, times(1)).evaluate(anyString());

    // Even if Mistral is later disabled, the memorized nickname remains permanently blocked.
    when(mistral.isEnabled()).thenReturn(false);
    assertThat(moderator.moderate("Je vais tout cramer"))
        .isEqualTo(NicknameModerationResult.rejected(RejectionReason.INAPPROPRIATE_CONTENT));
  }

  @Test
  void cachesMistralAllowedDecisionInMemoryAndFailsOpenWhenUnavailable() {
    final var store = new InMemoryBlockedNicknameStore();
    final var mistral = mock(ExternalNicknameModerator.class);
    when(mistral.isEnabled()).thenReturn(true);
    when(mistral.evaluate("PixelWizard42")).thenReturn(new Verdict.Allowed());
    when(mistral.evaluate("TimeoutPlayer")).thenReturn(new Verdict.Unavailable());

    final var moderator = new UserNameSanitizerImpl(new ProfanityConfig(Set.of()), store, mistral);

    // Allowed verdict is cached in memory (Mistral called only once).
    assertThat(moderator.moderate("PixelWizard42"))
        .isEqualTo(NicknameModerationResult.accepted("PixelWizard42"));
    assertThat(moderator.moderate("PixelWizard42"))
        .isEqualTo(NicknameModerationResult.accepted("PixelWizard42"));
    verify(mistral, times(1)).evaluate("PixelWizard42");
    assertThat(store.listAll()).isEmpty();

    // Unavailable verdict fails open without caching as allowed, so next call retries Mistral.
    assertThat(moderator.moderate("TimeoutPlayer"))
        .isEqualTo(NicknameModerationResult.accepted("TimeoutPlayer"));
    assertThat(moderator.moderate("TimeoutPlayer"))
        .isEqualTo(NicknameModerationResult.accepted("TimeoutPlayer"));
    verify(mistral, times(2)).evaluate("TimeoutPlayer");
  }

  @Test
  void permanentlyBlocksNicknameAndItsVariantsWhenBannedByHost() {
    final var store = new InMemoryBlockedNicknameStore();
    final var mistral = mock(ExternalNicknameModerator.class);
    when(mistral.isEnabled()).thenReturn(true);
    when(mistral.evaluate("BlagueLimite")).thenReturn(new Verdict.Allowed());

    final var moderator = new UserNameSanitizerImpl(new ProfanityConfig(Set.of()), store, mistral);

    // Initially allowed and cached in memory.
    assertThat(moderator.moderate("BlagueLimite"))
        .isEqualTo(NicknameModerationResult.accepted("BlagueLimite"));

    // Host kicks and permanently bans the nickname.
    moderator.blockPermanently("BlagueLimite", "HOST_BAN", "host_kick");

    assertThat(store.listAll()).hasSize(1);
    assertThat(store.listAll().getFirst().source()).isEqualTo("HOST_BAN");
    assertThat(store.listAll().getFirst().category()).isEqualTo("host_kick");

    // Exact match and obfuscated variants are now rejected immediately without querying Mistral.
    assertThat(moderator.moderate("BlagueLimite"))
        .isEqualTo(NicknameModerationResult.rejected(RejectionReason.INAPPROPRIATE_CONTENT));
    assertThat(moderator.moderate("Bl4gu3  L1m1t3"))
        .isEqualTo(NicknameModerationResult.rejected(RejectionReason.INAPPROPRIATE_CONTENT));
    verify(mistral, times(1)).evaluate("BlagueLimite");

    // Blank input is ignored safely.
    moderator.blockPermanently("   ", "HOST_BAN", "host_kick");
    assertThat(store.listAll()).hasSize(1);
  }

  private static final class InMemoryBlockedNicknameStore implements BlockedNicknameStore {
    private final Map<String, BlockedEntry> entries = new ConcurrentHashMap<>();

    @Override
    public boolean isBlocked(
        String normalizedKey, @Nullable String compactKey, Collection<String> candidateTokens) {
      if (entries.containsKey(normalizedKey)) {
        return true;
      }
      for (final var entry : entries.values()) {
        if (compactKey != null
            && compactKey.length() >= 4
            && compactKey.equals(entry.compactKey())) {
          return true;
        }
        for (final var token : candidateTokens) {
          if (token.length() >= 4
              && (token.equals(entry.normalizedKey()) || token.equals(entry.compactKey()))) {
            return true;
          }
        }
      }
      return false;
    }

    @Override
    public void recordBlocked(
        String normalizedKey,
        @Nullable String compactKey,
        String sampleInput,
        String source,
        String category) {
      entries.putIfAbsent(
          normalizedKey,
          new BlockedEntry(
              normalizedKey, compactKey, sampleInput, source, category, Instant.now()));
    }

    @Override
    public boolean removeBlocked(String normalizedKey) {
      return entries.remove(normalizedKey) != null;
    }

    @Override
    public List<BlockedEntry> listAll() {
      return List.copyOf(entries.values());
    }
  }
}
