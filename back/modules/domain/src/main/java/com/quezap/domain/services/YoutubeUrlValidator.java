package com.quezap.domain.services;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import org.jspecify.annotations.NullMarked;
import org.jspecify.annotations.Nullable;

@NullMarked
public final class YoutubeUrlValidator {

  public static final int MAX_URL_LENGTH = 512;
  private static final Pattern VIDEO_ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{11}$");
  private static final Set<String> YOUTUBE_HOSTS =
      Set.of("youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com");
  private static final Set<String> YOUTUBE_NOCOOKIE_HOSTS =
      Set.of("youtube-nocookie.com", "www.youtube-nocookie.com");
  private static final Set<String> SHORT_HOSTS = Set.of("youtu.be", "www.youtu.be");

  private YoutubeUrlValidator() {}

  /**
   * Validates a YouTube URL and extracts the 11-character video ID.
   *
   * @return the 11-char video ID, or {@code null} if {@code rawUrl} is null or blank
   * @throws IllegalArgumentException if the URL is not a supported YouTube URL
   */
  public static @Nullable String extractVideoId(@Nullable String rawUrl) {
    if (rawUrl == null || rawUrl.isBlank()) {
      return null;
    }
    final var trimmed = rawUrl.trim();
    if (trimmed.length() > MAX_URL_LENGTH) {
      throw new IllegalArgumentException(
          "L'URL YouTube ne doit pas dépasser " + MAX_URL_LENGTH + " caractères");
    }

    final URI uri;
    try {
      uri = new URI(trimmed);
    } catch (URISyntaxException _) {
      throw new IllegalArgumentException("URL YouTube invalide");
    }

    final var scheme = uri.getScheme();
    if (scheme == null || (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme))) {
      throw new IllegalArgumentException("L'URL YouTube doit utiliser le protocole HTTP ou HTTPS");
    }
    if (uri.getUserInfo() != null) {
      throw new IllegalArgumentException("URL YouTube invalide");
    }

    final var rawHost = uri.getHost();
    if (rawHost == null || rawHost.isBlank()) {
      throw new IllegalArgumentException("URL YouTube invalide");
    }
    final var host = rawHost.toLowerCase(Locale.ROOT);
    final var rawPath = uri.getRawPath() != null ? uri.getRawPath() : "";

    final @Nullable String candidateId;
    if (YOUTUBE_HOSTS.contains(host)) {
      candidateId = extractFromYoutubeHost(rawPath, uri.getRawQuery());
    } else if (SHORT_HOSTS.contains(host)) {
      candidateId = extractSingleSegmentId(rawPath);
    } else if (YOUTUBE_NOCOOKIE_HOSTS.contains(host)) {
      candidateId = extractEmbedId(rawPath);
    } else {
      throw new IllegalArgumentException("Domaine YouTube non autorisé");
    }

    if (candidateId == null || !VIDEO_ID_PATTERN.matcher(candidateId).matches()) {
      throw new IllegalArgumentException("Identifiant vidéo YouTube invalide");
    }
    return candidateId;
  }

  /**
   * Validates a YouTube URL and normalizes it to a canonical watch URL.
   *
   * @return normalized URL ({@code https://www.youtube.com/watch?v=<id>}), or {@code null} if blank
   * @throws IllegalArgumentException if the URL is invalid or not a supported YouTube URL
   */
  public static @Nullable String validateAndNormalize(@Nullable String rawUrl) {
    final var videoId = extractVideoId(rawUrl);
    if (videoId == null) {
      return null;
    }
    return "https://www.youtube.com/watch?v=" + videoId;
  }

  /** Non-throwing variant for reading persisted URLs safely. */
  public static @Nullable String tryExtractVideoId(@Nullable String rawUrl) {
    try {
      return extractVideoId(rawUrl);
    } catch (IllegalArgumentException _) {
      return null;
    }
  }

  private static @Nullable String extractFromYoutubeHost(
      String rawPath, @Nullable String rawQuery) {
    final var normalizedPath = stripTrailingSlash(rawPath);
    if ("/watch".equals(normalizedPath)) {
      return extractQueryParam(rawQuery, "v");
    }
    if (normalizedPath.startsWith("/shorts/")) {
      return extractSingleSegmentId(normalizedPath.substring("/shorts".length()));
    }
    if (normalizedPath.startsWith("/embed/")) {
      return extractSingleSegmentId(normalizedPath.substring("/embed".length()));
    }
    return null;
  }

  private static @Nullable String extractEmbedId(String rawPath) {
    final var normalizedPath = stripTrailingSlash(rawPath);
    if (!normalizedPath.startsWith("/embed/")) {
      return null;
    }
    return extractSingleSegmentId(normalizedPath.substring("/embed".length()));
  }

  private static @Nullable String extractSingleSegmentId(String rawPath) {
    final var normalizedPath = stripTrailingSlash(rawPath);
    if (!normalizedPath.startsWith("/") || normalizedPath.length() <= 1) {
      return null;
    }
    final var segment = normalizedPath.substring(1);
    if (segment.contains("/")) {
      return null;
    }
    return segment;
  }

  private static String stripTrailingSlash(String path) {
    if (path.length() > 1 && path.endsWith("/")) {
      return path.substring(0, path.length() - 1);
    }
    return path;
  }

  private static @Nullable String extractQueryParam(@Nullable String rawQuery, String paramName) {
    if (rawQuery == null || rawQuery.isBlank()) {
      return null;
    }
    final var pairs = rawQuery.split("&", -1);
    for (final var pair : pairs) {
      final var eqIdx = pair.indexOf('=');
      if (eqIdx > 0) {
        final var key = pair.substring(0, eqIdx);
        if (paramName.equals(key)) {
          return pair.substring(eqIdx + 1);
        }
      }
    }
    return null;
  }
}
