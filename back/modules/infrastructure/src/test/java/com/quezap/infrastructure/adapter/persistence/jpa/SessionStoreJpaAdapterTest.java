package com.quezap.infrastructure.adapter.persistence.jpa;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;

import com.quezap.infrastructure.adapter.persistence.jpa.adapters.SessionStoreJpaAdapter;
import com.quezap.infrastructure.adapter.persistence.jpa.entities.AnswerJpaEntity;
import com.quezap.infrastructure.adapter.persistence.jpa.entities.CredentialJpaEntity;
import com.quezap.infrastructure.adapter.persistence.jpa.entities.QuestionJpaEntity;
import com.quezap.infrastructure.adapter.persistence.jpa.entities.QuezapJpaEntity;
import com.quezap.infrastructure.adapter.persistence.jpa.entities.QuezapQuestionJpaEntity;
import com.quezap.infrastructure.adapter.persistence.jpa.entities.ThemeJpaEntity;
import com.quezap.infrastructure.adapter.persistence.jpa.entities.UserJpaEntity;
import com.quezap.infrastructure.adapter.persistence.jpa.repositories.QuezapJpaRepository;
import com.quezap.infrastructure.adapter.persistence.jpa.repositories.SessionJpaRepository;
import com.quezap.infrastructure.adapter.persistence.jpa.repositories.UserJpaRepository;
import com.quezap.lib.utils.UuidV7;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;

class SessionStoreJpaAdapterTest {

  @Test
  void shouldResolveQuestionBackgroundOverrideWithQuezapFallback() {
    final var sessionRepo = mock(SessionJpaRepository.class);
    final var quezapRepo = mock(QuezapJpaRepository.class);
    final var userRepo = mock(UserJpaRepository.class);
    final var entityManager = mock(EntityManager.class);
    final var adapter =
        new SessionStoreJpaAdapter(sessionRepo, quezapRepo, userRepo, entityManager);

    final var now = Instant.now();
    final var cred = new CredentialJpaEntity(UuidV7.randomUuid(), "hid", "hpass", null, now, now);
    final var author = new UserJpaEntity(UuidV7.randomUuid(), "Teacher", cred, now, now);
    final var theme = new ThemeJpaEntity(UuidV7.randomUuid(), "Science", now);

    final var quezapBg =
        "/quezap-public-images/pictures/questions/" + UuidV7.randomUuid() + ".webp";
    final var questionBg =
        "/quezap-public-images/pictures/questions/" + UuidV7.randomUuid() + ".webp";

    final var q1 =
        new QuestionJpaEntity(UuidV7.randomUuid(), "QUIZZ", "Q1 (inherits)", null, theme, now, now);
    q1.addAnswer(new AnswerJpaEntity(UuidV7.randomUuid(), q1, "A1", null, true, 1));

    final var q2 =
        new QuestionJpaEntity(
            UuidV7.randomUuid(), "QUIZZ", "Q2 (overrides)", null, theme, now, now);
    final var secondaryPic =
        "/quezap-public-images/pictures/questions/" + UuidV7.randomUuid() + ".webp";
    q2.setSecondaryPictureFilename(secondaryPic);
    q2.setBackgroundPictureFilename(questionBg);
    q2.addAnswer(new AnswerJpaEntity(UuidV7.randomUuid(), q2, "A2", null, true, 1));

    final var quezapId = UuidV7.randomUuid();
    final var quezap = new QuezapJpaEntity(quezapId, "Themed", null, author, true, now, now);
    quezap.setBackgroundPictureFilename(quezapBg);
    quezap.addQuestion(new QuezapQuestionJpaEntity(UuidV7.randomUuid(), quezap, q1, 20, 1000, 1));
    quezap.addQuestion(new QuezapQuestionJpaEntity(UuidV7.randomUuid(), quezap, q2, 20, 1000, 2));

    when(quezapRepo.findById(quezapId)).thenReturn(Optional.of(quezap));

    final var snapshot = adapter.findQuezapById(quezapId).orElseThrow();
    assertThat(snapshot.slides()).hasSize(2);
    assertThat(snapshot.slides().get(0).backgroundPictureFilename()).isEqualTo(quezapBg);
    assertThat(snapshot.slides().get(0).secondaryPictureFilename()).isNull();
    assertThat(snapshot.slides().get(1).backgroundPictureFilename()).isEqualTo(questionBg);
    assertThat(snapshot.slides().get(1).secondaryPictureFilename()).isEqualTo(secondaryPic);
  }
}
