package com.quezap.domain.models.valueobjects.participations;

import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.quezap.domain.models.valueobjects.sessions.SessionDomainException;

import org.jspecify.annotations.Nullable;

/**
 * Finite, curated catalog of participant profile avatars. All images are static 250x250 JPG
 * portraits stored in the frontend assets without anthropomorphism.
 */
public enum ParticipantAvatar {
  PIRATE_HOMME("pirate-homme"),
  PIRATE_FEMME("pirate-femme"),
  DINO_TREX("dino-trex"),
  DINO_TRICERATOPS("dino-triceratops"),
  ANIMAL_LOUP("animal-loup"),
  ANIMAL_RENARD("animal-renard"),
  ANIMAL_OURS("animal-ours"),
  ANIMAL_TIGRE("animal-tigre"),
  ANIMAL_LION("animal-lion"),
  ANIMAL_PANTHERE("animal-panthere"),
  ANIMAL_LYNX("animal-lynx"),
  ANIMAL_BISON("animal-bison"),
  ANIMAL_CROCODILE("animal-crocodile"),
  ANIMAL_REQUIN("animal-requin"),
  ANIMAL_ORQUE("animal-orque"),
  ANIMAL_CAMELEON("animal-cameleon"),
  OISEAU_AIGLE("oiseau-aigle"),
  OISEAU_HIBOU("oiseau-hibou"),
  OISEAU_FAUCON("oiseau-faucon"),
  OISEAU_CHOUETTE("oiseau-chouette"),
  OISEAU_CORBEAU("oiseau-corbeau"),
  OISEAU_MARTIN_PECHEUR("oiseau-martin-pecheur"),
  OISEAU_TOUCAN("oiseau-toucan"),
  OISEAU_GEAI_BLEU("oiseau-geai-bleu"),
  JARDIN_SECATEUR("jardin-secateur"),
  JARDIN_ARROSOIR("jardin-arrosoir"),
  JARDIN_BROUETTE("jardin-brouette"),
  JARDIN_TONDEUSE("jardin-tondeuse"),
  JARDIN_TRANSPLANTOIR("jardin-transplantoir"),
  JARDIN_BECHE("jardin-beche"),
  JARDIN_CISAILLE("jardin-cisaille"),
  PERE_NOEL("pere-noel");

  private static final Map<String, ParticipantAvatar> BY_ID =
      Arrays.stream(values())
          .collect(Collectors.toUnmodifiableMap(ParticipantAvatar::id, Function.identity()));

  private final String id;

  ParticipantAvatar(String id) {
    this.id = id;
  }

  public String id() {
    return id;
  }

  public static Optional<ParticipantAvatar> fromId(@Nullable String rawId) {
    if (rawId == null || rawId.isBlank()) {
      return Optional.empty();
    }
    return Optional.ofNullable(BY_ID.get(rawId.trim().toLowerCase(Locale.ROOT)));
  }

  public static @Nullable String normalizeNullable(@Nullable String rawId) {
    if (rawId == null || rawId.isBlank()) {
      return null;
    }
    final var normalized = rawId.trim().toLowerCase(Locale.ROOT);
    final var resolved = BY_ID.get(normalized);
    if (resolved == null) {
      throw SessionDomainException.badRequest("Avatar de profil invalide");
    }
    return resolved.id();
  }
}
