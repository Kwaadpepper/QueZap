package com.quezap.api.v1.services;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.quezap.infrastructure.adapter.persistence.jpa.repositories.BlockedNicknameJpaRepository;
import com.quezap.infrastructure.adapter.services.moderation.BlockedNicknameStore;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

@SpringBootTest(properties = {"spring.main.banner-mode=off"})
@ActiveProfiles("test")
class BlockedNicknamePersistenceTest {

  private static final String TEST_KEY = "rollback test insult";
  private static final String TEST_COMPACT = "rollbacktestinsult";

  @Autowired private BlockedNicknameStore blockedNicknameStore;

  @Autowired private BlockedNicknameJpaRepository repository;

  @Autowired private PlatformTransactionManager transactionManager;

  @AfterEach
  void cleanUp() {
    blockedNicknameStore.removeBlocked(TEST_KEY);
  }

  @Test
  void shouldPersistBlockedNicknamePermanentlyEvenWhenOuterTransactionRollsBack() {
    final var txTemplate = new TransactionTemplate(transactionManager);
    txTemplate.executeWithoutResult(
        status -> {
          blockedNicknameStore.recordBlocked(
              TEST_KEY,
              TEST_COMPACT,
              "Rollback Test Insult",
              "MISTRAL_AI",
              "hate_and_discrimination");
          // Simulate JoinSessionHandler throwing SessionDomainException and rolling back.
          status.setRollbackOnly();
        });

    assertThat(repository.existsByNormalizedKey(TEST_KEY)).isTrue();
    assertThat(blockedNicknameStore.isBlocked(TEST_KEY, TEST_COMPACT, List.of())).isTrue();
    assertThat(blockedNicknameStore.isBlocked("other key", TEST_COMPACT, List.of())).isTrue();
  }
}
