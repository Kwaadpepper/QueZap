package com.quezap.domain.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class YoutubeUrlValidatorTest {

  private static final String VIDEO_ID = "dQw4w9WgXcQ";

  @ParameterizedTest
  @ValueSource(
      strings = {
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "https://youtube.com/watch?v=dQw4w9WgXcQ",
        "http://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s",
        "https://m.youtube.com/watch?list=PL12345&v=dQw4w9WgXcQ&index=2",
        "https://music.youtube.com/watch?v=dQw4w9WgXcQ",
        "https://youtu.be/dQw4w9WgXcQ",
        "https://youtu.be/dQw4w9WgXcQ?si=abcdef12345",
        "https://youtu.be/dQw4w9WgXcQ/",
        "https://www.youtube.com/shorts/dQw4w9WgXcQ",
        "https://youtube.com/shorts/dQw4w9WgXcQ/?feature=share",
        "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
        "https://youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&loop=1",
        "  https://youtu.be/dQw4w9WgXcQ  "
      })
  void shouldExtractValidVideoIdFromSupportedYoutubeFormats(String url) {
    assertThat(YoutubeUrlValidator.extractVideoId(url)).isEqualTo(VIDEO_ID);
    assertThat(YoutubeUrlValidator.validateAndNormalize(url))
        .isEqualTo("https://www.youtube.com/watch?v=" + VIDEO_ID);
  }

  @Test
  void shouldAcceptHyphenAndUnderscoreInElevenCharVideoId() {
    final var id = "aB3_4-xY9_0";
    assertThat(YoutubeUrlValidator.extractVideoId("https://youtu.be/" + id)).isEqualTo(id);
  }

  @Test
  void shouldReturnNullForNullOrBlankInput() {
    assertThat(YoutubeUrlValidator.extractVideoId(null)).isNull();
    assertThat(YoutubeUrlValidator.extractVideoId("")).isNull();
    assertThat(YoutubeUrlValidator.extractVideoId("   ")).isNull();
    assertThat(YoutubeUrlValidator.validateAndNormalize("   ")).isNull();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "not-a-url",
        "ftp://youtube.com/watch?v=dQw4w9WgXcQ",
        "javascript:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "https://vimeo.com/123456789",
        "https://evil.com/watch?v=dQw4w9WgXcQ",
        "https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ",
        "https://notyoutube.com/watch?v=dQw4w9WgXcQ",
        "https://youtube.com@evil.com/watch?v=dQw4w9WgXcQ",
        "https://www.youtube.com/watch?v=short",
        "https://www.youtube.com/watch?v=toolong123456",
        "https://www.youtube.com/watch?v=bad$char123",
        "https://www.youtube.com/watch?list=PL12345",
        "https://www.youtube.com/channel/UC1234567890",
        "https://youtu.be/dQw4w9WgXcQ/extra",
        "https://youtube-nocookie.com/watch?v=dQw4w9WgXcQ",
        "https://www.youtube.com/shorts/dQw4w9WgXcQ/extra"
      })
  void shouldRejectUnsupportedOrMaliciousUrls(String invalidUrl) {
    assertThatThrownBy(() -> YoutubeUrlValidator.extractVideoId(invalidUrl))
        .isInstanceOf(IllegalArgumentException.class);
    assertThat(YoutubeUrlValidator.tryExtractVideoId(invalidUrl)).isNull();
  }

  @Test
  void shouldRejectUrlExceedingMaxLength() {
    final var longUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ&pad=" + "a".repeat(500);
    assertThatThrownBy(() -> YoutubeUrlValidator.extractVideoId(longUrl))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
