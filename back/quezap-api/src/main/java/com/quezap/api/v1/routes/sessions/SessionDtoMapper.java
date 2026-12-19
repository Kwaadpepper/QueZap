package com.quezap.api.v1.routes.sessions;

import java.util.List;

import com.quezap.api.v1.dto.events.ParticipantDto;
import com.quezap.api.v1.dto.response.sessions.SessionDetailDto;
import com.quezap.application.ports.sessions.SessionStorePort.SessionSummary;
import com.quezap.application.usecases.sessions.SessionQueryService.SessionDetailView;

final class SessionDtoMapper {

  private SessionDtoMapper() {}

  static SessionDetailDto toDetailDto(SessionSummary s) {
    return new SessionDetailDto(
        s.id(),
        s.number(),
        String.valueOf(s.number()),
        s.name(),
        s.status(),
        s.currentSlideIndex(),
        s.totalSlides(),
        s.activeParticipantCount(),
        List.of(),
        s.authorId(),
        s.startedAt(),
        s.endedAt(),
        s.progressionMode(),
        s.isPaused(),
        s.pauseShowJoinCode(),
        s.explanationDurationSeconds(),
        s.mobileCorrectionEnabled(),
        s.audioPreset(),
        s.lobbyYoutubeUrl(),
        s.lobbyYoutubeVideoId());
  }

  static SessionDetailDto toDetailDto(SessionDetailView view) {
    final var participants =
        view.participants().stream()
            .map(p -> new ParticipantDto(p.name(), p.joinedAt(), p.avatarId()))
            .toList();
    return new SessionDetailDto(
        view.id(),
        view.number(),
        view.code(),
        view.name(),
        view.status(),
        view.currentSlideIndex(),
        view.totalSlides(),
        view.participantsCount(),
        participants,
        view.authorId(),
        view.startedAt(),
        view.endedAt(),
        view.progressionMode(),
        view.isPaused(),
        view.pauseShowJoinCode(),
        view.explanationDurationSeconds(),
        view.mobileCorrectionEnabled(),
        view.audioPreset(),
        view.lobbyYoutubeUrl(),
        view.lobbyYoutubeVideoId());
  }

  static SessionDetailDto toParticipantDetailDto(SessionDetailView view) {
    final var participants =
        view.participants().stream()
            .map(p -> new ParticipantDto(p.name(), p.joinedAt(), p.avatarId()))
            .toList();
    return new SessionDetailDto(
        view.id(),
        view.number(),
        view.code(),
        view.name(),
        view.status(),
        view.currentSlideIndex(),
        view.totalSlides(),
        view.participantsCount(),
        participants,
        view.authorId(),
        view.startedAt(),
        view.endedAt(),
        view.progressionMode(),
        view.isPaused(),
        view.pauseShowJoinCode(),
        view.explanationDurationSeconds(),
        view.mobileCorrectionEnabled(),
        null,
        null,
        null);
  }

  static SessionDetailDto toPublicDetailDto(SessionDetailView view) {
    return new SessionDetailDto(
        view.id(),
        view.number(),
        view.code(),
        view.name(),
        view.status(),
        view.currentSlideIndex(),
        view.totalSlides(),
        view.participantsCount(),
        List.of(),
        view.authorId(),
        view.startedAt(),
        view.endedAt(),
        view.progressionMode(),
        view.isPaused(),
        view.pauseShowJoinCode(),
        view.explanationDurationSeconds(),
        view.mobileCorrectionEnabled(),
        null,
        null,
        null);
  }
}
