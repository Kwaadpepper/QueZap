package com.quezap.application.usecases.sessions;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import com.quezap.application.ports.sessions.CreateSession.Input;
import com.quezap.application.ports.sessions.SessionStorePort;
import com.quezap.application.ports.sessions.SessionStorePort.SessionQuezapSnapshot;
import com.quezap.domain.models.entities.Session;
import com.quezap.domain.models.valueobjects.AudioPreset;
import com.quezap.domain.models.valueobjects.ProgressionMode;
import com.quezap.domain.models.valueobjects.sessions.SessionDomainException;
import com.quezap.domain.models.valueobjects.sessions.SessionSlideOption;
import com.quezap.domain.models.valueobjects.sessions.SessionSlideSpec;
import com.quezap.lib.ddd.usecases.UnitOfWorkEvents;
import com.quezap.lib.utils.UuidV7;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;

class CreateSessionHandlerTest {

  private SessionStorePort sessionStore;
  private CreateSessionHandler handler;

  @BeforeEach
  void setUp() {
    sessionStore = Mockito.mock(SessionStorePort.class);
    handler = new CreateSessionHandler(sessionStore);
  }

  private static SessionQuezapSnapshot sampleQuezap(
      java.util.UUID authorId, java.util.UUID quezapId) {
    final var slide =
        new SessionSlideSpec(
            1,
            UuidV7.randomUuid(),
            "QUIZZ",
            "Question 1",
            null,
            20,
            1000,
            List.of(
                new SessionSlideOption(0, "Good", null, true),
                new SessionSlideOption(1, "Bad", null, false)));
    return new SessionQuezapSnapshot(quezapId, "Quiz 1", authorId, true, List.of(slide));
  }

  @Test
  void shouldGenerateSixDigitPinInExpectedRange() {
    final var authorId = UuidV7.randomUuid();
    final var quezapId = UuidV7.randomUuid();
    when(sessionStore.findQuezapById(quezapId))
        .thenReturn(Optional.of(sampleQuezap(authorId, quezapId)));
    when(sessionStore.existsSessionByNumber(anyLong())).thenReturn(false);

    for (var i = 0; i < 25; i++) {
      final var out = handler.handle(new Input(authorId, "Session " + i, quezapId), noOpUow());
      assertThat(out.number()).isBetween(100_000L, 999_999L);
      assertThat(out.code()).hasSize(6);
    }
  }

  @Test
  void shouldThrowConflictWhenSixDigitPinExhaustsRetries() {
    final var authorId = UuidV7.randomUuid();
    final var quezapId = UuidV7.randomUuid();
    when(sessionStore.findQuezapById(quezapId))
        .thenReturn(Optional.of(sampleQuezap(authorId, quezapId)));
    when(sessionStore.existsSessionByNumber(anyLong())).thenReturn(true);

    assertThatThrownBy(
            () -> handler.handle(new Input(authorId, "Collision Session", quezapId), noOpUow()))
        .isInstanceOf(SessionDomainException.class)
        .extracting("category")
        .isEqualTo(SessionDomainException.ErrorCategory.CONFLICT);
  }

  @Test
  void shouldDefaultToManualModeAnd15SecondsExplanationDuration() {
    final var authorId = UuidV7.randomUuid();
    final var quezapId = UuidV7.randomUuid();
    when(sessionStore.findQuezapById(quezapId))
        .thenReturn(Optional.of(sampleQuezap(authorId, quezapId)));
    when(sessionStore.existsSessionByNumber(anyLong())).thenReturn(false);

    handler.handle(new Input(authorId, "Default Mode Session", quezapId), noOpUow());

    final var captor = ArgumentCaptor.forClass(Session.class);
    Mockito.verify(sessionStore).saveSession(captor.capture());
    assertThat(captor.getValue().getProgressionMode()).isEqualTo(ProgressionMode.MANUAL);
    assertThat(captor.getValue().getExplanationDurationSeconds()).isEqualTo(15);
    assertThat(captor.getValue().getAudioPreset()).isEqualTo(AudioPreset.TV_QUIZ);
    assertThat(captor.getValue().getLobbyYoutubeUrl()).isNull();
  }

  @Test
  void shouldPersistAudioPresetAndNormalizedLobbyYoutubeUrl() {
    final var authorId = UuidV7.randomUuid();
    final var quezapId = UuidV7.randomUuid();
    when(sessionStore.findQuezapById(quezapId))
        .thenReturn(Optional.of(sampleQuezap(authorId, quezapId)));
    when(sessionStore.existsSessionByNumber(anyLong())).thenReturn(false);

    handler.handle(
        new Input(
            authorId,
            "YouTube Lobby Session",
            quezapId,
            "MANUAL",
            15,
            "CHILL",
            "https://youtube.com/shorts/dQw4w9WgXcQ"),
        noOpUow());

    final var captor = ArgumentCaptor.forClass(Session.class);
    Mockito.verify(sessionStore).saveSession(captor.capture());
    assertThat(captor.getValue().getAudioPreset()).isEqualTo(AudioPreset.CHILL);
    assertThat(captor.getValue().getLobbyYoutubeVideoId()).isEqualTo("dQw4w9WgXcQ");
  }

  @Test
  void shouldCreateSessionWithOptionalAutomaticProgressionModeAndExplanationDuration() {
    final var authorId = UuidV7.randomUuid();
    final var quezapId = UuidV7.randomUuid();
    when(sessionStore.findQuezapById(quezapId))
        .thenReturn(Optional.of(sampleQuezap(authorId, quezapId)));
    when(sessionStore.existsSessionByNumber(anyLong())).thenReturn(false);

    handler.handle(new Input(authorId, "Auto Mode Session", quezapId, "AUTOMATIC", 25), noOpUow());

    final var captor = ArgumentCaptor.forClass(Session.class);
    Mockito.verify(sessionStore).saveSession(captor.capture());
    assertThat(captor.getValue().getProgressionMode()).isEqualTo(ProgressionMode.AUTOMATIC);
    assertThat(captor.getValue().getExplanationDurationSeconds()).isEqualTo(25);
  }

  @Test
  void shouldRejectInvalidProgressionModeOrOutOfRangeExplanationDuration() {
    final var authorId = UuidV7.randomUuid();
    final var quezapId = UuidV7.randomUuid();
    when(sessionStore.findQuezapById(quezapId))
        .thenReturn(Optional.of(sampleQuezap(authorId, quezapId)));
    when(sessionStore.existsSessionByNumber(anyLong())).thenReturn(false);

    assertThatThrownBy(
            () -> handler.handle(new Input(authorId, "Bad Mode", quezapId, "TURBO", 15), noOpUow()))
        .isInstanceOf(SessionDomainException.class)
        .extracting("category")
        .isEqualTo(SessionDomainException.ErrorCategory.BAD_REQUEST);

    assertThatThrownBy(
            () ->
                handler.handle(
                    new Input(authorId, "Too Short", quezapId, "AUTOMATIC", 2), noOpUow()))
        .isInstanceOf(SessionDomainException.class)
        .extracting("category")
        .isEqualTo(SessionDomainException.ErrorCategory.BAD_REQUEST);
  }

  private static UnitOfWorkEvents noOpUow() {
    return Mockito.mock(UnitOfWorkEvents.class);
  }
}
