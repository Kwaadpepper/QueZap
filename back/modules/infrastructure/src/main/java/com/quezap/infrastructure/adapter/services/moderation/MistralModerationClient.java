package com.quezap.infrastructure.adapter.services.moderation;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Mistral AI Moderation API client ({@code POST /v1/moderations}, model {@code
 * mistral-moderation-latest}).
 *
 * <p>Uses standard JDK {@link HttpClient} + Jackson {@link ObjectMapper} for minimal footprint and
 * full GraalVM Native Image compatibility. Fails open on network errors or timeouts so live
 * classroom sessions are never disrupted.
 */
@Component
public class MistralModerationClient implements ExternalNicknameModerator {
  private static final Logger logger = LoggerFactory.getLogger(MistralModerationClient.class);
  private static final String SOURCE_NAME = "MISTRAL_AI";

  /**
   * Only enforce offensive/harmful categories for student nicknames. Categories like {@code pii},
   * {@code health}, {@code financial}, and {@code law} are intentionally ignored so legitimate
   * student names are never blocked as PII.
   */
  private static final Set<String> ENFORCED_CATEGORIES =
      Set.of(
          "sexual",
          "hate_and_discrimination",
          "violence_and_threats",
          "dangerous_and_criminal_content",
          "self_harm");

  private final boolean enabled;
  private final String apiKey;
  private final String apiUrl;
  private final String model;
  private final Duration timeout;
  private final double scoreThreshold;
  private final HttpClient httpClient;
  private final ObjectMapper objectMapper;

  @Autowired
  public MistralModerationClient(
      @Value("${app.moderation.mistral.enabled:false}") boolean enabled,
      @Value("${app.moderation.mistral.api-key:}") String apiKey,
      @Value("${app.moderation.mistral.api-url:https://api.mistral.ai/v1/moderations}")
          String apiUrl,
      @Value("${app.moderation.mistral.model:mistral-moderation-latest}") String model,
      @Value("${app.moderation.mistral.timeout-ms:1500}") long timeoutMs,
      @Value("${app.moderation.mistral.score-threshold:0.35}") double scoreThreshold) {
    this(
        enabled,
        apiKey,
        apiUrl,
        model,
        Duration.ofMillis(Math.max(200L, timeoutMs)),
        scoreThreshold,
        HttpClient.newBuilder()
            .connectTimeout(Duration.ofMillis(Math.max(200L, timeoutMs)))
            .build(),
        new ObjectMapper());
  }

  public MistralModerationClient(
      boolean enabled,
      String apiKey,
      String apiUrl,
      String model,
      Duration timeout,
      double scoreThreshold,
      HttpClient httpClient,
      ObjectMapper objectMapper) {
    this.enabled = enabled;
    this.apiKey = apiKey.trim();
    this.apiUrl = apiUrl.trim();
    this.model = model.trim();
    this.timeout = timeout;
    this.scoreThreshold = scoreThreshold;
    this.httpClient = httpClient;
    this.objectMapper = objectMapper;
  }

  @Override
  public boolean isEnabled() {
    return enabled && !apiKey.isBlank() && !apiUrl.isBlank();
  }

  @Override
  public Verdict evaluate(String rawNickname) {
    if (!isEnabled()) {
      return new Verdict.Unavailable();
    }

    try {
      final var payload =
          objectMapper.writeValueAsString(
              new MistralModerationRequest(model, List.of(rawNickname)));

      final var request =
          HttpRequest.newBuilder()
              .uri(URI.create(apiUrl))
              .timeout(timeout)
              .header("Authorization", "Bearer " + apiKey)
              .header("Content-Type", "application/json")
              .header("Accept", "application/json")
              .POST(HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8))
              .build();

      final var response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() < 200 || response.statusCode() >= 300) {
        logger.warn(
            "Mistral Moderation API returned HTTP {} — failing open", response.statusCode());
        return new Verdict.Unavailable();
      }

      final var body = objectMapper.readValue(response.body(), MistralModerationResponse.class);
      if (body == null || body.results() == null || body.results().isEmpty()) {
        logger.warn("Mistral Moderation API returned empty results — failing open");
        return new Verdict.Unavailable();
      }

      return interpretResult(body.results().getFirst());
    } catch (InterruptedException ex) {
      Thread.currentThread().interrupt();
      logger.warn("Mistral Moderation API request interrupted — failing open");
      return new Verdict.Unavailable();
    } catch (IOException | IllegalArgumentException ex) {
      logger.warn("Mistral Moderation API unavailable ({}) — failing open", ex.getMessage());
      return new Verdict.Unavailable();
    }
  }

  private Verdict interpretResult(@Nullable MistralModerationResult result) {
    if (result == null) {
      return new Verdict.Unavailable();
    }

    final var categories = result.categories();
    if (categories != null) {
      for (final var entry : categories.entrySet()) {
        if (ENFORCED_CATEGORIES.contains(entry.getKey()) && Boolean.TRUE.equals(entry.getValue())) {
          return new Verdict.Blocked(SOURCE_NAME, entry.getKey());
        }
      }
    }

    final var scores = result.categoryScores();
    if (scores != null) {
      String highestCategory = null;
      double highestScore = -1.0;
      for (final var entry : scores.entrySet()) {
        final var score = entry.getValue();
        if (ENFORCED_CATEGORIES.contains(entry.getKey())
            && score != null
            && score >= scoreThreshold
            && score > highestScore) {
          highestScore = score;
          highestCategory = entry.getKey();
        }
      }
      if (highestCategory != null) {
        return new Verdict.Blocked(SOURCE_NAME, highestCategory);
      }
    }

    return new Verdict.Allowed();
  }

  public record MistralModerationRequest(String model, List<String> input) {}

  @JsonIgnoreProperties(ignoreUnknown = true)
  public record MistralModerationResponse(@Nullable List<MistralModerationResult> results) {}

  @JsonIgnoreProperties(ignoreUnknown = true)
  public record MistralModerationResult(
      @Nullable Map<String, Boolean> categories,
      @JsonProperty("category_scores") @Nullable Map<String, Double> categoryScores) {}
}
