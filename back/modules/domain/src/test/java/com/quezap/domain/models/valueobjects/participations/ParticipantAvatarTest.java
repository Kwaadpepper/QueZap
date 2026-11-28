package com.quezap.domain.models.valueobjects.participations;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.quezap.domain.models.valueobjects.sessions.SessionDomainException;

import org.junit.jupiter.api.Test;

class ParticipantAvatarTest {

  @Test
  void shouldExposeExactly32UniqueAvatarIds() {
    assertThat(ParticipantAvatar.values()).hasSize(32);
    final var distinctIds =
        java.util.Arrays.stream(ParticipantAvatar.values())
            .map(ParticipantAvatar::id)
            .distinct()
            .toList();
    assertThat(distinctIds).hasSize(32);
  }

  @Test
  void shouldNormalizeValidAvatarIdsCaseInsensitively() {
    assertThat(ParticipantAvatar.normalizeNullable("  Animal-Loup  ")).isEqualTo("animal-loup");
    assertThat(ParticipantAvatar.normalizeNullable("PIRATE-FEMME")).isEqualTo("pirate-femme");
    assertThat(ParticipantAvatar.normalizeNullable("jardin-secateur")).isEqualTo("jardin-secateur");
    assertThat(ParticipantAvatar.normalizeNullable("pere-noel")).isEqualTo("pere-noel");
  }

  @Test
  void shouldReturnNullWhenAvatarIsNullOrBlank() {
    assertThat(ParticipantAvatar.normalizeNullable(null)).isNull();
    assertThat(ParticipantAvatar.normalizeNullable("")).isNull();
    assertThat(ParticipantAvatar.normalizeNullable("   ")).isNull();
  }

  @Test
  void shouldRejectUnknownOrMaliciousAvatarId() {
    assertThatThrownBy(() -> ParticipantAvatar.normalizeNullable("../../etc/passwd"))
        .isInstanceOf(SessionDomainException.class)
        .hasMessageContaining("Avatar de profil invalide");

    assertThatThrownBy(() -> ParticipantAvatar.normalizeNullable("avatar-inexistant"))
        .isInstanceOf(SessionDomainException.class)
        .hasMessageContaining("Avatar de profil invalide");
  }
}
