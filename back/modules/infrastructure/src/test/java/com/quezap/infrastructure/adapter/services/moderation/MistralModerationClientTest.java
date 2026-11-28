package com.quezap.infrastructure.adapter.services.moderation;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicReference;

import com.quezap.infrastructure.adapter.services.moderation.ExternalNicknameModerator.Verdict;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class MistralModerationClientTest {

  private HttpServer server;
  private final AtomicReference<String> lastAuthHeader = new AtomicReference<>();
  private final AtomicReference<String> lastRequestBody = new AtomicReference<>();
  private final AtomicReference<Integer> nextStatus = new AtomicReference<>(200);
  private final AtomicReference<String> nextResponseBody = new AtomicReference<>("{}");

  @BeforeEach
  void setUp() throws IOException {
    server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
    server.createContext(
        "/v1/moderations",
        exchange -> {
          lastAuthHeader.set(exchange.getRequestHeaders().getFirst("Authorization"));
          lastRequestBody.set(
              new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
          final var bodyBytes = nextResponseBody.get().getBytes(StandardCharsets.UTF_8);
          exchange.getResponseHeaders().add("Content-Type", "application/json");
          exchange.sendResponseHeaders(nextStatus.get(), bodyBytes.length);
          try (var out = exchange.getResponseBody()) {
            out.write(bodyBytes);
          }
        });
    server.start();
  }

  @AfterEach
  void tearDown() {
    if (server != null) {
      server.stop(0);
    }
  }

  private MistralModerationClient buildClient(boolean enabled, String apiKey, double threshold) {
    final var url = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1/moderations";
    return new MistralModerationClient(
        enabled,
        apiKey,
        url,
        "mistral-moderation-latest",
        Duration.ofSeconds(2),
        threshold,
        HttpClient.newHttpClient(),
        new ObjectMapper());
  }

  @Test
  void isDisabledWhenApiKeyIsBlank() {
    final var client = buildClient(true, "   ", 0.35);
    assertThat(client.isEnabled()).isFalse();
    assertThat(client.evaluate("anything")).isInstanceOf(Verdict.Unavailable.class);
  }

  @Test
  void blocksWhenMistralFlagsEnforcedCategoryBoolean() {
    nextResponseBody.set(
        """
        {
          "id": "mod-1",
          "model": "mistral-moderation-latest",
          "results": [
            {
              "categories": {
                "hate_and_discrimination": true,
                "sexual": false
              },
              "category_scores": {
                "hate_and_discrimination": 0.92,
                "sexual": 0.01
              }
            }
          ]
        }
        """);

    final var client = buildClient(true, "test-mistral-key", 0.35);
    final var verdict = client.evaluate("BadNickname");

    assertThat(verdict).isInstanceOf(Verdict.Blocked.class);
    final var blocked = (Verdict.Blocked) verdict;
    assertThat(blocked.source()).isEqualTo("MISTRAL_AI");
    assertThat(blocked.category()).isEqualTo("hate_and_discrimination");
    assertThat(lastAuthHeader.get()).isEqualTo("Bearer test-mistral-key");
    assertThat(lastRequestBody.get()).contains("mistral-moderation-latest");
    assertThat(lastRequestBody.get()).contains("BadNickname");
  }

  @Test
  void blocksWhenEnforcedCategoryScoreExceedsThresholdEvenIfBooleanIsFalse() {
    nextResponseBody.set(
        """
        {
          "results": [
            {
              "categories": {
                "violence_and_threats": false
              },
              "category_scores": {
                "violence_and_threats": 0.42
              }
            }
          ]
        }
        """);

    final var client = buildClient(true, "test-key", 0.35);
    final var verdict = client.evaluate("BorderlineThreat");

    assertThat(verdict).isInstanceOf(Verdict.Blocked.class);
    assertThat(((Verdict.Blocked) verdict).category()).isEqualTo("violence_and_threats");
  }

  @Test
  void ignoresPiiAndNonOffensiveCategoriesForStudentNames() {
    nextResponseBody.set(
        """
        {
          "results": [
            {
              "categories": {
                "pii": true,
                "financial": true,
                "health": false,
                "law": false,
                "hate_and_discrimination": false,
                "sexual": false,
                "violence_and_threats": false,
                "dangerous_and_criminal_content": false,
                "self_harm": false
              },
              "category_scores": {
                "pii": 0.99,
                "financial": 0.80,
                "hate_and_discrimination": 0.01
              }
            }
          ]
        }
        """);

    final var client = buildClient(true, "test-key", 0.35);
    final var verdict = client.evaluate("Jean Dupont");

    assertThat(verdict).isInstanceOf(Verdict.Allowed.class);
  }

  @Test
  void failsOpenOnHttpError() {
    nextStatus.set(503);
    nextResponseBody.set("{\"error\":\"service unavailable\"}");

    final var client = buildClient(true, "test-key", 0.35);
    final var verdict = client.evaluate("Student42");

    assertThat(verdict).isInstanceOf(Verdict.Unavailable.class);
  }
}
