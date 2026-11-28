package com.quezap.infrastructure.adapter.services.moderation;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.jspecify.annotations.Nullable;

public final class NicknameNormalizer {

  private static final Set<Integer> FORBIDDEN_HATE_SYMBOLS =
      Set.of(
          0x5350, // 卐
          0x534D, // 卍
          0x0FD5, // ࿕
          0x0FD6, // ࿖
          0x0FD7, // ࿗
          0x0FD8 // ࿘
          );

  private static final Map<Character, String> CONFUSABLES =
      Map.ofEntries(
          // Cyrillic homoglyphs
          Map.entry('а', "a"),
          Map.entry('е', "e"),
          Map.entry('ё', "e"),
          Map.entry('і', "i"),
          Map.entry('ї', "i"),
          Map.entry('о', "o"),
          Map.entry('р', "p"),
          Map.entry('с', "c"),
          Map.entry('у', "y"),
          Map.entry('х', "x"),
          Map.entry('ѕ', "s"),
          Map.entry('ј', "j"),
          Map.entry('к', "k"),
          Map.entry('м', "m"),
          Map.entry('н', "h"),
          Map.entry('т', "t"),
          Map.entry('в', "b"),
          Map.entry('з', "3"),
          Map.entry('п', "n"),
          // Greek homoglyphs
          Map.entry('α', "a"),
          Map.entry('β', "b"),
          Map.entry('ε', "e"),
          Map.entry('η', "n"),
          Map.entry('ι', "i"),
          Map.entry('κ', "k"),
          Map.entry('μ', "m"),
          Map.entry('ν', "v"),
          Map.entry('ο', "o"),
          Map.entry('ρ', "p"),
          Map.entry('σ', "s"),
          Map.entry('ς', "s"),
          Map.entry('τ', "t"),
          Map.entry('υ', "u"),
          Map.entry('χ', "x"),
          // Special Latin letters & ligatures
          Map.entry('ß', "ss"),
          Map.entry('æ', "ae"),
          Map.entry('œ', "oe"),
          Map.entry('ø', "o"),
          Map.entry('đ', "d"),
          Map.entry('ł', "l"),
          Map.entry('ı', "i"));

  public record NormalizedNickname(
      String displayName,
      String normalizedKey,
      @Nullable String compactKey,
      List<TokenAnalysis> tokens,
      Set<String> allTokenVariants,
      Set<String> fullCompactVariants,
      boolean hasInvalidCharacters,
      boolean hasForbiddenSymbols) {}

  public record TokenAnalysis(String primaryLetters, boolean pureNumeric, Set<String> variants) {}

  public NormalizedNickname analyze(String rawInput) {
    final var hasHtmlAngleBrackets = rawInput.indexOf('<') >= 0 || rawInput.indexOf('>') >= 0;
    var hasForbiddenSymbols = false;
    var hasExcessiveCombining = false;
    var consecutiveCombining = 0;

    final var cleanedDisplay = new StringBuilder(rawInput.length());
    for (int i = 0; i < rawInput.length(); ) {
      final int cp = rawInput.codePointAt(i);
      i += Character.charCount(cp);

      if (FORBIDDEN_HATE_SYMBOLS.contains(cp)) {
        hasForbiddenSymbols = true;
        continue;
      }

      final int type = Character.getType(cp);
      if (type == Character.FORMAT
          || (type == Character.CONTROL && !Character.isWhitespace(cp))
          || cp == 0x00AD) {
        continue;
      }

      if (type == Character.NON_SPACING_MARK
          || type == Character.COMBINING_SPACING_MARK
          || type == Character.ENCLOSING_MARK) {
        consecutiveCombining++;
        if (consecutiveCombining > 2) {
          hasExcessiveCombining = true;
          continue;
        }
      } else {
        consecutiveCombining = 0;
      }

      cleanedDisplay.appendCodePoint(cp);
    }

    final var displayName = normalizeWhitespace(cleanedDisplay.toString());
    final var hasInvalidCharacters = hasHtmlAngleBrackets || hasExcessiveCombining;

    if (displayName.isEmpty()) {
      return new NormalizedNickname(
          "", "", null, List.of(), Set.of(), Set.of(), hasInvalidCharacters, hasForbiddenSymbols);
    }

    final var preFolded = foldUnicodePreservingCase(displayName);
    final var rawTokens = splitTokens(preFolded);

    final var tokenAnalyses = new ArrayList<TokenAnalysis>(rawTokens.size());
    final var allTokenVariants = new LinkedHashSet<String>();
    final var keyParts = new ArrayList<String>(rawTokens.size());

    for (final var rawToken : rawTokens) {
      final var lower = rawToken.toLowerCase(Locale.ROOT);
      final var variants = expandTokenVariants(lower);
      final var lettersOnly = extractAsciiLetters(lower);
      final var primaryDecoded = decodeLeet(lower, false);
      final var primaryLetters =
          lettersOnly.isEmpty() ? extractAsciiLetters(primaryDecoded) : lettersOnly;

      final var pureNumeric = lettersOnly.isEmpty() && isAllAsciiDigits(lower);
      if (!variants.isEmpty()) {
        tokenAnalyses.add(new TokenAnalysis(primaryLetters, pureNumeric, Set.copyOf(variants)));
        allTokenVariants.addAll(variants);
      }

      final var keyPart = buildKeyPart(lower);
      if (!keyPart.isEmpty()) {
        keyParts.add(keyPart);
      }
    }

    final var fullLower = preFolded.toLowerCase(Locale.ROOT);
    final var fullCompactVariants = buildCompactVariants(fullLower);

    final var normalizedKey = String.join(" ", keyParts).trim();
    final var primaryCompact =
        collapseRepeatedChars(
            extractAsciiLetters(decodeLeet(stripTrailingExclamations(fullLower), false)), 1);
    final @Nullable String compactKey = primaryCompact.length() >= 4 ? primaryCompact : null;

    return new NormalizedNickname(
        displayName,
        normalizedKey.isEmpty() ? displayName.toLowerCase(Locale.ROOT) : normalizedKey,
        compactKey,
        List.copyOf(tokenAnalyses),
        Set.copyOf(allTokenVariants),
        Set.copyOf(fullCompactVariants),
        hasInvalidCharacters,
        hasForbiddenSymbols);
  }

  public String normalizeSingleWord(String word) {
    final var folded = foldUnicodePreservingCase(word).toLowerCase(Locale.ROOT);
    return extractAsciiLetters(decodeLeet(folded, false));
  }

  private static String buildKeyPart(String lowerToken) {
    final var stripped = stripTrailingExclamations(lowerToken);
    final var decoded = decodeLeet(stripped, false);
    final var hasLetter = hasAsciiLetter(stripped);
    final var hasDigit = hasAsciiDigit(stripped);
    if (hasLetter && hasDigit) {
      final var decodedLetters = extractAsciiLetters(decoded);
      if (!decodedLetters.isEmpty()) {
        return collapseRepeatedChars(decodedLetters, 2);
      }
    }
    final var alnum = extractAsciiAlnum(stripped);
    return alnum.isEmpty() ? "" : collapseRepeatedChars(alnum, 2);
  }

  private static String stripTrailingExclamations(String input) {
    var end = input.length();
    while (end > 0 && (input.charAt(end - 1) == '!' || input.charAt(end - 1) == '¡')) {
      end--;
    }
    return end == input.length() ? input : input.substring(0, end);
  }

  private static Set<String> expandTokenVariants(String lowerToken) {
    final var variants = new LinkedHashSet<String>();
    addCollapsedForms(variants, extractAsciiLetters(lowerToken));
    addCollapsedForms(variants, extractAsciiLetters(decodeLeet(lowerToken, false)));
    addCollapsedForms(variants, extractAsciiLetters(decodeLeet(lowerToken, true)));
    final var alnum = extractAsciiAlnum(lowerToken);
    if (!alnum.isEmpty()) {
      variants.add(alnum);
    }
    return variants;
  }

  private static Set<String> buildCompactVariants(String fullLower) {
    final var variants = new LinkedHashSet<String>();
    addCollapsedForms(variants, extractAsciiLetters(fullLower));
    addCollapsedForms(variants, extractAsciiLetters(decodeLeet(fullLower, false)));
    addCollapsedForms(variants, extractAsciiLetters(decodeLeet(fullLower, true)));
    return variants;
  }

  private static void addCollapsedForms(Set<String> target, String candidate) {
    if (candidate.isEmpty()) {
      return;
    }
    target.add(candidate);
    target.add(collapseRepeatedChars(candidate, 2));
    target.add(collapseRepeatedChars(candidate, 1));
  }

  private static String foldUnicodePreservingCase(String input) {
    final var nfkc = Normalizer.normalize(input, Normalizer.Form.NFKC);
    final var mapped = new StringBuilder(nfkc.length());
    for (int i = 0; i < nfkc.length(); i++) {
      final char c = nfkc.charAt(i);
      if (c == 'Ν') {
        mapped.append('N');
        continue;
      }
      if (c == 'Η') {
        mapped.append('H');
        continue;
      }
      if (c == 'Ζ') {
        mapped.append('Z');
        continue;
      }
      final char lower = Character.toLowerCase(c);
      final var replacement = CONFUSABLES.get(lower);
      if (replacement != null) {
        mapped.append(
            Character.isUpperCase(c) ? replacement.toUpperCase(Locale.ROOT) : replacement);
      } else {
        mapped.append(c);
      }
    }

    final var nfkd = Normalizer.normalize(mapped.toString(), Normalizer.Form.NFKD);
    final var stripped = new StringBuilder(nfkd.length());
    for (int i = 0; i < nfkd.length(); ) {
      final int cp = nfkd.codePointAt(i);
      i += Character.charCount(cp);
      final int type = Character.getType(cp);
      if (type != Character.NON_SPACING_MARK
          && type != Character.COMBINING_SPACING_MARK
          && type != Character.ENCLOSING_MARK) {
        stripped.appendCodePoint(cp);
      }
    }
    return stripped.toString();
  }

  private static List<String> splitTokens(String input) {
    final var tokens = new ArrayList<String>();
    final var current = new StringBuilder();

    for (int i = 0; i < input.length(); i++) {
      final char c = input.charAt(i);
      final boolean isWordChar = isTokenChar(c);

      if (!isWordChar) {
        if (!current.isEmpty()) {
          tokens.add(current.toString());
          current.setLength(0);
        }
        continue;
      }

      if (!current.isEmpty()
          && Character.isUpperCase(c)
          && Character.isLowerCase(current.charAt(current.length() - 1))) {
        tokens.add(current.toString());
        current.setLength(0);
      }
      current.append(c);
    }

    if (!current.isEmpty()) {
      tokens.add(current.toString());
    }
    return tokens;
  }

  private static boolean isTokenChar(char c) {
    return (c >= 'a' && c <= 'z')
        || (c >= 'A' && c <= 'Z')
        || (c >= '0' && c <= '9')
        || c == '@'
        || c == '$'
        || c == '!'
        || c == '|'
        || c == '+'
        || c == '€'
        || c == '£'
        || c == '¡';
  }

  private static String decodeLeet(String input, boolean altOneAsL) {
    final var sb = new StringBuilder(input.length());
    for (int i = 0; i < input.length(); i++) {
      final char c = input.charAt(i);
      switch (c) {
        case '0' -> sb.append('o');
        case '1', '|' -> sb.append(altOneAsL ? 'l' : 'i');
        case '2' -> sb.append('z');
        case '!', '¡' -> sb.append('i');
        case '3', '€' -> sb.append('e');
        case '4', '@' -> sb.append('a');
        case '5', '$' -> sb.append('s');
        case '6', '9' -> sb.append('g');
        case '7', '+' -> sb.append('t');
        case '8' -> sb.append('b');
        case '£' -> sb.append('l');
        default -> sb.append(c);
      }
    }
    return sb.toString();
  }

  private static String extractAsciiLetters(String input) {
    final var sb = new StringBuilder(input.length());
    for (int i = 0; i < input.length(); i++) {
      final char c = input.charAt(i);
      if (c >= 'a' && c <= 'z') {
        sb.append(c);
      }
    }
    return sb.toString();
  }

  private static String extractAsciiAlnum(String input) {
    final var sb = new StringBuilder(input.length());
    for (int i = 0; i < input.length(); i++) {
      final char c = input.charAt(i);
      if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')) {
        sb.append(c);
      }
    }
    return sb.toString();
  }

  private static boolean hasAsciiLetter(String input) {
    for (int i = 0; i < input.length(); i++) {
      final char c = input.charAt(i);
      if (c >= 'a' && c <= 'z') {
        return true;
      }
    }
    return false;
  }

  private static boolean hasAsciiDigit(String input) {
    for (int i = 0; i < input.length(); i++) {
      final char c = input.charAt(i);
      if (c >= '0' && c <= '9') {
        return true;
      }
    }
    return false;
  }

  private static boolean isAllAsciiDigits(String input) {
    if (input.isEmpty()) {
      return false;
    }
    for (int i = 0; i < input.length(); i++) {
      final char c = input.charAt(i);
      if (c < '0' || c > '9') {
        return false;
      }
    }
    return true;
  }

  public static String collapseRepeatedChars(String input, int maxConsecutive) {
    if (input.length() <= maxConsecutive) {
      return input;
    }
    final var sb = new StringBuilder(input.length());
    char previous = 0;
    int runLength = 0;
    for (int i = 0; i < input.length(); i++) {
      final char c = input.charAt(i);
      if (c == previous) {
        runLength++;
        if (runLength <= maxConsecutive) {
          sb.append(c);
        }
      } else {
        previous = c;
        runLength = 1;
        sb.append(c);
      }
    }
    return sb.toString();
  }

  private static String normalizeWhitespace(String input) {
    return input.trim().replaceAll("\\s+", " ");
  }
}
