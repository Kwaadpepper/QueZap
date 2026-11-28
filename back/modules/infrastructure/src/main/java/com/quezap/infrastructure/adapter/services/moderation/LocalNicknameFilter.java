package com.quezap.infrastructure.adapter.services.moderation;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.jspecify.annotations.Nullable;

/**
 * Deterministic, offline, GraalVM-native-safe nickname moderation engine (Option B).
 *
 * <p>Combines:
 *
 * <ul>
 *   <li>A curated allowlist of common first names to prevent Scunthorpe false positives.
 *   <li>Whole-token matching for short/ambiguous profanities, acronyms, and slurs.
 *   <li>Substring matching on de-obfuscated compacted forms for unambiguous strong roots and hate
 *       speech (including extremism such as nazi/hitler).
 *   <li>Support for administrator-configured custom words.
 * </ul>
 */
public final class LocalNicknameFilter {

  private static final String ALLOWLIST_RESOURCE = "moderation/allowlist-firstnames.txt";
  private static final String EXACT_BLOCKLIST_RESOURCE = "moderation/blocklist-exact.txt";
  private static final String ROOT_BLOCKLIST_RESOURCE = "moderation/blocklist-roots.txt";
  private static final int MIN_CUSTOM_ROOT_LENGTH = 4;

  private final Set<String> allowlistedFirstNames;
  private final Set<String> exactBlockedTokens;
  private final List<String> rootBlockedSubstrings;

  public record LocalEvaluation(Status status, @Nullable String matchedCategory) {
    public enum Status {
      ALLOWLISTED,
      BLOCKED,
      NEEDS_FURTHER_CHECK
    }

    public static LocalEvaluation allowlisted() {
      return new LocalEvaluation(Status.ALLOWLISTED, null);
    }

    public static LocalEvaluation blocked(String category) {
      return new LocalEvaluation(Status.BLOCKED, category);
    }

    public static LocalEvaluation needsFurtherCheck() {
      return new LocalEvaluation(Status.NEEDS_FURTHER_CHECK, null);
    }
  }

  public LocalNicknameFilter(NicknameNormalizer normalizer, Set<String> customForbiddenWords) {
    this.allowlistedFirstNames = loadWordSet(ALLOWLIST_RESOURCE);

    final var exact = new LinkedHashSet<>(loadWordSet(EXACT_BLOCKLIST_RESOURCE));
    final var roots = new LinkedHashSet<>(loadWordSet(ROOT_BLOCKLIST_RESOURCE));

    for (final var customWord : customForbiddenWords) {
      if (customWord == null || customWord.isBlank()) {
        continue;
      }
      final var analyzed = normalizer.analyze(customWord);
      if (!analyzed.normalizedKey().isBlank()) {
        exact.add(analyzed.normalizedKey());
        for (final var token : analyzed.allTokenVariants()) {
          if (token.length() >= 2) {
            exact.add(token);
          }
        }
      }
      final var compact = analyzed.compactKey();
      if (compact != null && compact.length() >= MIN_CUSTOM_ROOT_LENGTH) {
        roots.add(compact);
      }
    }

    this.exactBlockedTokens = Set.copyOf(exact);
    this.rootBlockedSubstrings = List.copyOf(roots);
  }

  public LocalEvaluation evaluate(NicknameNormalizer.NormalizedNickname analyzed) {
    if (analyzed.hasForbiddenSymbols()) {
      return LocalEvaluation.blocked("hate_symbol");
    }

    // Check whether every meaningful token is a known safe first name (or 1-letter initial).
    if (!analyzed.tokens().isEmpty() && allTokensAreAllowlistedFirstNames(analyzed.tokens())) {
      return LocalEvaluation.allowlisted();
    }

    // 1. Exact whole-token checks (avoids Scunthorpe false positives on short terms).
    final var nonAllowlistedTokens = new ArrayList<NicknameNormalizer.TokenAnalysis>();
    for (final var token : analyzed.tokens()) {
      if (isAllowlistedToken(token)) {
        continue;
      }
      nonAllowlistedTokens.add(token);

      for (final var variant : token.variants()) {
        if (exactBlockedTokens.contains(variant)) {
          return LocalEvaluation.blocked("local_exact");
        }
      }
    }

    // 2. Root substring checks on each non-allowlisted token's variants.
    for (final var token : nonAllowlistedTokens) {
      for (final var variant : token.variants()) {
        if (containsBlockedRoot(variant)) {
          return LocalEvaluation.blocked("local_root");
        }
      }
    }

    // 3. Root substring checks on compacted full input (catches spaced/punctuated obfuscations
    // such as "n.a.z.i", "p u t a i n", "f_u_c_k"), skipping when a single allowlisted token was
    // the only word.
    if (!nonAllowlistedTokens.isEmpty()) {
      for (final var compact : analyzed.fullCompactVariants()) {
        if (containsBlockedRoot(compact)) {
          return LocalEvaluation.blocked("local_compact_root");
        }
      }
    }

    return LocalEvaluation.needsFurtherCheck();
  }

  private boolean allTokensAreAllowlistedFirstNames(List<NicknameNormalizer.TokenAnalysis> tokens) {
    boolean hasRealFirstName = false;
    int singleLetterCount = 0;
    for (final var token : tokens) {
      if (isAllowlistedToken(token)) {
        hasRealFirstName = true;
      } else if (token.primaryLetters().length() == 1) {
        // Allow at most one single-letter initial like "Constance M" or "J. Alice",
        // preventing bypasses such as "Alice n a z i".
        singleLetterCount++;
        if (singleLetterCount > 1) {
          return false;
        }
      } else if (!token.pureNumeric()) {
        // Allow trailing/leading numeric suffixes on known safe first names (e.g. "Léa_01").
        return false;
      }
    }
    return hasRealFirstName;
  }

  private boolean isAllowlistedToken(NicknameNormalizer.TokenAnalysis token) {
    for (final var variant : token.variants()) {
      if (allowlistedFirstNames.contains(variant)) {
        return true;
      }
    }
    return false;
  }

  private boolean containsBlockedRoot(String candidate) {
    if (candidate.length() < 4) {
      return false;
    }
    for (final var root : rootBlockedSubstrings) {
      if (candidate.contains(root)) {
        return true;
      }
    }
    return false;
  }

  private static Set<String> loadWordSet(String resourcePath) {
    final var classLoader = LocalNicknameFilter.class.getClassLoader();
    if (classLoader == null) {
      throw new IllegalStateException("ClassLoader unavailable for moderation resource");
    }
    final var stream = classLoader.getResourceAsStream(resourcePath);
    if (stream == null) {
      throw new IllegalStateException("Moderation dictionary resource not found: " + resourcePath);
    }

    final var words = new LinkedHashSet<String>();
    try (var reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
      String line;
      while ((line = reader.readLine()) != null) {
        final var trimmed = line.trim();
        if (trimmed.isEmpty() || trimmed.startsWith("#")) {
          continue;
        }
        words.add(trimmed);
      }
    } catch (IOException ex) {
      throw new IllegalStateException("Failed to read moderation dictionary: " + resourcePath, ex);
    }
    return Set.copyOf(words);
  }
}
