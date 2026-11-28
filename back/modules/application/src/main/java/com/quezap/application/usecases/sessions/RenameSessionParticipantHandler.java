package com.quezap.application.usecases.sessions;

import com.quezap.application.annotations.Usecase;
import com.quezap.application.ports.sessions.RenameSessionParticipant.Input;
import com.quezap.application.ports.sessions.RenameSessionParticipant.Output;
import com.quezap.application.ports.sessions.RenameSessionParticipant.RenameSessionParticipantUsecase;
import com.quezap.application.ports.sessions.SessionRealtimePublisher;
import com.quezap.application.ports.sessions.SessionStorePort;
import com.quezap.domain.models.valueobjects.participations.NicknameModerationResult;
import com.quezap.domain.models.valueobjects.participations.ParticipantAvatar;
import com.quezap.domain.models.valueobjects.sessions.SessionDomainException;
import com.quezap.domain.ports.services.UserNameSanitizer;
import com.quezap.lib.ddd.usecases.UnitOfWorkEvents;

@Usecase
public final class RenameSessionParticipantHandler implements RenameSessionParticipantUsecase {

  private final SessionStorePort sessionStore;
  private final UserNameSanitizer userNameSanitizer;
  private final SessionRealtimePublisher realtimePublisher;

  public RenameSessionParticipantHandler(
      SessionStorePort sessionStore,
      UserNameSanitizer userNameSanitizer,
      SessionRealtimePublisher realtimePublisher) {
    this.sessionStore = sessionStore;
    this.userNameSanitizer = userNameSanitizer;
    this.realtimePublisher = realtimePublisher;
  }

  @Override
  public Output handle(Input input, UnitOfWorkEvents unitOfWork) {
    if (input.newParticipantName().contains("<") || input.newParticipantName().contains(">")) {
      throw SessionDomainException.badRequest("Participant name must not contain HTML tags");
    }

    final var moderation = userNameSanitizer.moderate(input.newParticipantName());
    final String sanitizedName =
        switch (moderation) {
          case NicknameModerationResult.Accepted(var displayName) -> displayName;
          case NicknameModerationResult.Rejected(var reason) ->
              throw switch (reason) {
                case INVALID_CHARACTERS ->
                    SessionDomainException.badRequest(
                        "Le pseudo contient des caractères non autorisés");
                case EMPTY ->
                    SessionDomainException.badRequest(
                        "Le pseudo doit contenir entre 2 et 50 caractères valides");
                case INAPPROPRIATE_CONTENT ->
                    SessionDomainException.badRequest(
                        "Ce pseudo n'est pas autorisé. Choisis-en un autre.");
              };
        };
    if (sanitizedName.isBlank() || sanitizedName.length() < 2 || sanitizedName.length() > 50) {
      throw SessionDomainException.badRequest(
          "Le pseudo doit contenir entre 2 et 50 caractères valides");
    }

    final var normalizedAvatarId = ParticipantAvatar.normalizeNullable(input.avatarId());

    final var session =
        sessionStore
            .findSessionById(input.sessionId())
            .orElseThrow(() -> SessionDomainException.notFound("Session not found"));

    final var renamed =
        session.renameParticipant(input.participationToken(), sanitizedName, normalizedAvatarId);
    sessionStore.saveAndFlushSession(session);

    final var sessionId = session.getId().value();
    final var sessionNum = session.getNumber().value();
    final var sessionName = session.getRawName();
    final var totalQuestions = session.getTotalSlides();
    final var participants = SessionEventAssembler.buildActiveParticipantViews(session);

    unitOfWork.onCommit(
        () ->
            realtimePublisher.publishLobbyState(
                sessionId, sessionNum, sessionName, totalQuestions, participants));

    return new Output(sessionId, renamed.name(), renamed.avatarId());
  }
}
