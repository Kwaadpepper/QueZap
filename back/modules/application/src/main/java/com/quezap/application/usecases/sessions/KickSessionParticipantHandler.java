package com.quezap.application.usecases.sessions;

import com.quezap.application.annotations.Usecase;
import com.quezap.application.ports.sessions.KickSessionParticipant.Input;
import com.quezap.application.ports.sessions.KickSessionParticipant.KickSessionParticipantUsecase;
import com.quezap.application.ports.sessions.KickSessionParticipant.Output;
import com.quezap.application.ports.sessions.SessionRealtimePublisher;
import com.quezap.application.ports.sessions.SessionStorePort;
import com.quezap.domain.models.valueobjects.sessions.SessionDomainException;
import com.quezap.domain.ports.services.UserNameSanitizer;
import com.quezap.lib.ddd.usecases.UnitOfWorkEvents;

@Usecase
public final class KickSessionParticipantHandler implements KickSessionParticipantUsecase {

  private static final String SOURCE_HOST_BAN = "HOST_BAN";
  private static final String CATEGORY_HOST_KICK = "host_kick";
  private static final String REASON_HOST_KICK = "HOST_KICK";
  private static final String REASON_HOST_BAN = "HOST_BAN";

  private final SessionStorePort sessionStore;
  private final SessionRealtimePublisher realtimePublisher;
  private final UserNameSanitizer userNameSanitizer;

  public KickSessionParticipantHandler(
      SessionStorePort sessionStore,
      SessionRealtimePublisher realtimePublisher,
      UserNameSanitizer userNameSanitizer) {
    this.sessionStore = sessionStore;
    this.realtimePublisher = realtimePublisher;
    this.userNameSanitizer = userNameSanitizer;
  }

  @Override
  public Output handle(Input input, UnitOfWorkEvents unitOfWork) {
    final var session =
        sessionStore
            .findSessionById(input.sessionId())
            .orElseThrow(() -> SessionDomainException.notFound("Session not found"));

    session.assertHost(input.requesterId());
    final var kicked = session.kickParticipant(input.participantName());
    sessionStore.saveAndFlushSession(session);

    if (input.banNickname()) {
      userNameSanitizer.blockPermanently(kicked.name(), SOURCE_HOST_BAN, CATEGORY_HOST_KICK);
    }

    final var sessionId = session.getId().value();
    final var sessionNum = session.getNumber().value();
    final var sessionName = session.getRawName();
    final var totalQuestions = session.getTotalSlides();
    final var activeParticipants = SessionEventAssembler.buildActiveParticipantViews(session);
    final var isActiveQuestion =
        session.getStartedAt() != null
            && session.getEndedAt() == null
            && session.getCurrentSlideIndex() > 0;
    final var currentSlide = session.getCurrentSlideIndex();
    final var totalAnswered =
        isActiveQuestion ? SessionEventAssembler.countActiveAnswersForCurrentSlide(session) : 0;
    final var kickReason = input.banNickname() ? REASON_HOST_BAN : REASON_HOST_KICK;

    unitOfWork.onCommit(
        () -> {
          realtimePublisher.publishParticipantKicked(
              sessionId, sessionNum, kicked.name(), kickReason);
          realtimePublisher.publishLobbyState(
              sessionId, sessionNum, sessionName, totalQuestions, activeParticipants);
          if (isActiveQuestion) {
            realtimePublisher.publishAnswerCount(
                sessionId, sessionNum, currentSlide, totalAnswered, activeParticipants.size());
          }
        });

    return new Output();
  }
}
