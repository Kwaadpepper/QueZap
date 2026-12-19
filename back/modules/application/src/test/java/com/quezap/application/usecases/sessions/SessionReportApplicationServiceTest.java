package com.quezap.application.usecases.sessions;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.quezap.application.ports.sessions.SessionStorePort;
import com.quezap.domain.models.entities.Session;
import com.quezap.domain.models.valueobjects.ProgressionMode;
import com.quezap.domain.models.valueobjects.SessionNumber;
import com.quezap.domain.models.valueobjects.identifiers.SessionId;
import com.quezap.domain.models.valueobjects.identifiers.UserId;
import com.quezap.domain.models.valueobjects.sessions.SessionAnswerRecord;
import com.quezap.domain.models.valueobjects.sessions.SessionDomainException;
import com.quezap.domain.models.valueobjects.sessions.SessionParticipant;
import com.quezap.domain.models.valueobjects.sessions.SessionSlideOption;
import com.quezap.domain.models.valueobjects.sessions.SessionSlideSpec;
import com.quezap.lib.ddd.valueobjects.TimelinePoint;
import com.quezap.lib.utils.UuidV7;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

class SessionReportApplicationServiceTest {

  private SessionReportApplicationService service;

  @BeforeEach
  void setUp() {
    service = new SessionReportApplicationService(Mockito.mock(SessionStorePort.class));
  }

  @Test
  void shouldComputeAccuracyDistributionResponseTimesAndSecondaryPictureUrl() {
    final var t0 = Instant.parse("2026-12-19T10:00:00Z");
    final var pic1 = "pictures/questions/" + UuidV7.randomUuid() + ".webp";
    final var pic2 = "pictures/questions/" + UuidV7.randomUuid() + ".webp";

    final var slides =
        List.of(
            new SessionSlideSpec(
                1,
                UuidV7.randomUuid(),
                "QUIZZ",
                "Compare images",
                pic1,
                pic2,
                null,
                30,
                1000,
                List.of(
                    new SessionSlideOption(0, "Yes", null, true),
                    new SessionSlideOption(1, "No", null, false))),
            new SessionSlideSpec(
                2,
                UuidV7.randomUuid(),
                "QUIZZ",
                "Second question",
                null,
                null,
                null,
                30,
                1000,
                List.of(
                    new SessionSlideOption(0, "Right", null, true),
                    new SessionSlideOption(1, "Wrong", null, false))),
            new SessionSlideSpec(
                3,
                UuidV7.randomUuid(),
                "QUIZZ",
                "Third question",
                null,
                null,
                null,
                30,
                1000,
                List.of(
                    new SessionSlideOption(0, "True", null, true),
                    new SessionSlideOption(1, "False", null, false))));

    // 4 active participants + 1 kicked participant:
    // Alice: 3/3 = 100.0%, Bob: 2/3 = 66.7%, Clara: 1/3 = 33.3%, Dan: 0/3 = 0.0%
    // Median of [0, 33.33, 66.67, 100] = 50.0%, min = 0.0%, max = 100.0%, avg = 50.0%
    final var participants =
        List.of(
            new SessionParticipant(
                UUID.randomUUID(), "Alice", 2900, "t1", false, t0, 6000L, 3, 2000L),
            new SessionParticipant(
                UUID.randomUUID(), "Bob", 1800, "t2", false, t0, 9000L, 3, 3000L),
            new SessionParticipant(
                UUID.randomUUID(), "Clara", 900, "t3", false, t0, 12000L, 3, 4000L),
            new SessionParticipant(UUID.randomUUID(), "Dan", 0, "t4", false, t0, 0L, 0, 0L),
            new SessionParticipant(
                UUID.randomUUID(), "Kicked", 3000, "t5", true, t0, 1000L, 3, 300L));

    final var answers =
        List.of(
            new SessionAnswerRecord(
                UUID.randomUUID(), "Alice", 1, 0, null, 950, true, t0.plusSeconds(2), 2000),
            new SessionAnswerRecord(
                UUID.randomUUID(), "Alice", 2, 0, null, 950, true, t0.plusSeconds(4), 4000),
            new SessionAnswerRecord(
                UUID.randomUUID(), "Alice", 3, 0, null, 1000, true, t0.plusSeconds(3), 3000),
            new SessionAnswerRecord(
                UUID.randomUUID(), "Bob", 1, 0, null, 900, true, t0.plusSeconds(6), 6000),
            new SessionAnswerRecord(
                UUID.randomUUID(), "Bob", 2, 0, null, 900, true, t0.plusSeconds(3), 3000),
            new SessionAnswerRecord(
                UUID.randomUUID(), "Bob", 3, 1, null, 0, false, t0.plusSeconds(3), null),
            new SessionAnswerRecord(
                UUID.randomUUID(), "Clara", 1, 0, null, 900, true, t0.plusSeconds(4), 4000),
            // Kicked participant answer must be excluded from session & question averages
            new SessionAnswerRecord(
                UUID.randomUUID(), "Kicked", 1, 0, null, 1000, true, t0.plusSeconds(1), 100));

    final var session =
        Session.hydrateLive(
            new SessionId(UuidV7.randomUuid()),
            "Analytics Session",
            new SessionNumber(123456L),
            3,
            new UserId(UuidV7.randomUuid()),
            null,
            null,
            ProgressionMode.MANUAL,
            false,
            15,
            false,
            TimelinePoint.at(t0),
            TimelinePoint.at(t0),
            null,
            TimelinePoint.at(t0.plusSeconds(120)),
            3,
            TimelinePoint.at(t0),
            slides,
            participants,
            answers);

    final var report = service.buildReportFromSession(session);

    assertThat(report.totalParticipants()).isEqualTo(4);
    assertThat(report.averageAccuracyRate()).isEqualTo(50.0);
    assertThat(report.medianAccuracyRate()).isEqualTo(50.0);
    assertThat(report.minAccuracyRate()).isEqualTo(0.0);
    assertThat(report.maxAccuracyRate()).isEqualTo(100.0);
    // Active timed answers: 2000, 4000, 3000, 6000, 3000, 4000 -> sum 22000 / 6 = 3667
    assertThat(report.averageResponseTimeMs()).isEqualTo(3667);

    assertThat(report.participants()).hasSize(4);
    assertThat(report.participants().get(0).participantName()).isEqualTo("Alice");
    assertThat(report.participants().get(0).averageResponseTimeMs()).isEqualTo(3000);
    assertThat(report.participants().get(1).participantName()).isEqualTo("Bob");
    assertThat(report.participants().get(1).averageResponseTimeMs()).isEqualTo(4500);
    assertThat(report.participants().get(3).participantName()).isEqualTo("Dan");
    assertThat(report.participants().get(3).averageResponseTimeMs()).isNull();

    assertThat(report.questions()).hasSize(3);
    assertThat(report.questions().get(0).pictureUrl()).isEqualTo("/quezap-public-images/" + pic1);
    assertThat(report.questions().get(0).secondaryPictureUrl())
        .isEqualTo("/quezap-public-images/" + pic2);
    // Slide 1 active timed answers: 2000, 6000, 4000 -> avg 4000
    assertThat(report.questions().get(0).averageResponseTimeMs()).isEqualTo(4000);
    // Slide 2 active timed answers: 4000, 3000 -> avg 3500
    assertThat(report.questions().get(1).averageResponseTimeMs()).isEqualTo(3500);
    assertThat(report.questions().get(1).secondaryPictureUrl()).isNull();
    // Slide 3 active timed answers: 3000 (Bob's null ignored) -> avg 3000
    assertThat(report.questions().get(2).averageResponseTimeMs()).isEqualTo(3000);
  }

  @Test
  void shouldExportCsvWithAccuracyBasedGradeAcrossScalesAndAverageResponseSeconds() {
    final var t0 = Instant.parse("2026-12-19T10:00:00Z");
    final var slides =
        List.of(
            new SessionSlideSpec(
                1,
                UuidV7.randomUuid(),
                "QUIZZ",
                "Q1",
                null,
                30,
                1000,
                List.of(new SessionSlideOption(0, "A", null, true))),
            new SessionSlideSpec(
                2,
                UuidV7.randomUuid(),
                "QUIZZ",
                "Q2",
                null,
                30,
                1000,
                List.of(new SessionSlideOption(0, "B", null, true))),
            new SessionSlideSpec(
                3,
                UuidV7.randomUuid(),
                "QUIZZ",
                "Q3",
                null,
                30,
                1000,
                List.of(new SessionSlideOption(0, "C", null, true))));

    // SlowCorrect got 3/3 right slowly (lower score 1500) -> STILL gets 20.0/20!
    // FastPartial got 2/3 right quickly (higher score 1950) -> gets 13.3/20!
    final var participants =
        List.of(
            new SessionParticipant(
                UUID.randomUUID(), "FastPartial", 1950, "t1", false, t0, 2000L, 2, 1000L),
            new SessionParticipant(
                UUID.randomUUID(), "=SlowCorrect", 1500, "t2", false, t0, 45000L, 3, 15000L),
            new SessionParticipant(
                UUID.randomUUID(), "Historical", 500, "t3", false, t0, 0L, 1, 0L));

    final var answers =
        List.of(
            new SessionAnswerRecord(
                UUID.randomUUID(), "FastPartial", 1, 0, null, 980, true, t0.plusSeconds(1), 1200),
            new SessionAnswerRecord(
                UUID.randomUUID(), "FastPartial", 2, 0, null, 970, true, t0.plusSeconds(1), 1600),
            new SessionAnswerRecord(
                UUID.randomUUID(),
                "=SlowCorrect",
                1,
                0,
                null,
                500,
                true,
                t0.plusSeconds(25),
                25000),
            new SessionAnswerRecord(
                UUID.randomUUID(),
                "=SlowCorrect",
                2,
                0,
                null,
                500,
                true,
                t0.plusSeconds(25),
                25000),
            new SessionAnswerRecord(
                UUID.randomUUID(),
                "=SlowCorrect",
                3,
                0,
                null,
                500,
                true,
                t0.plusSeconds(25),
                25000),
            new SessionAnswerRecord(
                UUID.randomUUID(), "Historical", 1, 0, null, 500, true, t0.plusSeconds(5), null));

    final var session =
        Session.hydrateLive(
            new SessionId(UuidV7.randomUuid()),
            "Grading Session",
            new SessionNumber(654321L),
            3,
            new UserId(UuidV7.randomUuid()),
            null,
            null,
            ProgressionMode.MANUAL,
            false,
            15,
            false,
            TimelinePoint.at(t0),
            TimelinePoint.at(t0),
            null,
            TimelinePoint.at(t0.plusSeconds(90)),
            3,
            TimelinePoint.at(t0),
            slides,
            participants,
            answers);

    final var csv20 = service.generateCsvFromSession(session, 20);
    assertThat(csv20.content())
        .startsWith(
            "\uFEFFRang,Pseudo,Score Total,Bonnes Réponses,Total Questions,"
                + "Taux de Réussite (%),Note (/20),Temps moyen (s)\n");
    assertThat(csv20.content()).contains("1,\"FastPartial\",1950,2,3,66.7%,13.3,1.4\n");
    assertThat(csv20.content()).contains("2,\"'=SlowCorrect\",1500,3,3,100.0%,20.0,25.0\n");
    assertThat(csv20.content()).contains("3,\"Historical\",500,1,3,33.3%,6.7,\n");

    final var csv10 = service.generateCsvFromSession(session, 10);
    assertThat(csv10.content()).contains("Note (/10),Temps moyen (s)\n");
    assertThat(csv10.content()).contains("1,\"FastPartial\",1950,2,3,66.7%,6.7,1.4\n");
    assertThat(csv10.content()).contains("2,\"'=SlowCorrect\",1500,3,3,100.0%,10.0,25.0\n");

    final var csv100 = service.generateCsvFromSession(session, 100);
    assertThat(csv100.content()).contains("Note (/100),Temps moyen (s)\n");
    assertThat(csv100.content()).contains("2,\"'=SlowCorrect\",1500,3,3,100.0%,100.0,25.0\n");
  }

  @Test
  void shouldRejectUnsupportedGradeScale() {
    assertThatThrownBy(() -> SessionReportApplicationService.validateGradeScale(15))
        .isInstanceOf(SessionDomainException.class)
        .extracting("category")
        .isEqualTo(SessionDomainException.ErrorCategory.BAD_REQUEST);
    assertThatThrownBy(() -> SessionReportApplicationService.validateGradeScale(0))
        .isInstanceOf(SessionDomainException.class)
        .extracting("category")
        .isEqualTo(SessionDomainException.ErrorCategory.BAD_REQUEST);
  }
}
