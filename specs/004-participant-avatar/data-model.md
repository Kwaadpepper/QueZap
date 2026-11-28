# Data Model: Icône de Profil (Avatar) des Participants

**Feature**: `004-participant-avatar` | **Date**: 2026-11-28

## 1. Backend Domain (`modules:domain`)

### `ParticipantAvatar` (Enum — Value Object)

Paquet : `com.quezap.domain.models.valueobjects.participations` (paquet `@NullMarked`).

Représente la liste finie et fermée des 32 identifiants d'avatars autorisés (validée, sans anthropomorphisme).

| Enum Constant | Valeur canonique (`id`) | Catégorie |
| :--- | :--- | :--- |
| `PIRATE_HOMME` | `pirate-homme` | Pirates |
| `PIRATE_FEMME` | `pirate-femme` | Pirates |
| `DINO_TREX` | `dino-trex` | Dinosaures |
| `DINO_TRICERATOPS` | `dino-triceratops` | Dinosaures |
| `ANIMAL_LOUP` | `animal-loup` | Animaux |
| `ANIMAL_RENARD` | `animal-renard` | Animaux |
| `ANIMAL_OURS` | `animal-ours` | Animaux |
| `ANIMAL_TIGRE` | `animal-tigre` | Animaux |
| `ANIMAL_LION` | `animal-lion` | Animaux |
| `ANIMAL_PANTHERE` | `animal-panthere` | Animaux |
| `ANIMAL_LYNX` | `animal-lynx` | Animaux |
| `ANIMAL_BISON` | `animal-bison` | Animaux |
| `ANIMAL_CROCODILE` | `animal-crocodile` | Animaux |
| `ANIMAL_REQUIN` | `animal-requin` | Animaux |
| `ANIMAL_ORQUE` | `animal-orque` | Animaux |
| `ANIMAL_CAMELEON` | `animal-cameleon` | Animaux |
| `OISEAU_AIGLE` | `oiseau-aigle` | Oiseaux |
| `OISEAU_HIBOU` | `oiseau-hibou` | Oiseaux |
| `OISEAU_FAUCON` | `oiseau-faucon` | Oiseaux |
| `OISEAU_CHOUETTE` | `oiseau-chouette` | Oiseaux |
| `OISEAU_CORBEAU` | `oiseau-corbeau` | Oiseaux |
| `OISEAU_MARTIN_PECHEUR` | `oiseau-martin-pecheur` | Oiseaux |
| `OISEAU_TOUCAN` | `oiseau-toucan` | Oiseaux |
| `OISEAU_GEAI_BLEU` | `oiseau-geai-bleu` | Oiseaux |
| `JARDIN_SECATEUR` | `jardin-secateur` | Outils de jardin |
| `JARDIN_ARROSOIR` | `jardin-arrosoir` | Outils de jardin |
| `JARDIN_BROUETTE` | `jardin-brouette` | Outils de jardin |
| `JARDIN_TONDEUSE` | `jardin-tondeuse` | Outils de jardin |
| `JARDIN_TRANSPLANTOIR` | `jardin-transplantoir` | Outils de jardin |
| `JARDIN_BECHE` | `jardin-beche` | Outils de jardin |
| `JARDIN_CISAILLE` | `jardin-cisaille` | Outils de jardin |
| `PERE_NOEL` | `pere-noel` | Père Noël |

Méthodes utilitaires :
- `String id()` : retourne l'identifiant kebab-case canonique.
- `static Optional<ParticipantAvatar> fromId(@Nullable String rawId)` : normalisation `trim().toLowerCase(Locale.ROOT)` puis recherche dans une `Map<String, ParticipantAvatar>` immuable.
- `static @Nullable ParticipantAvatar parseNullable(@Nullable String rawId)` : retourne `null` si `rawId` est `null` ou vide ; lève `SessionDomainException.badRequest("Avatar inconnu : ...")` si non reconnu.

### `SessionParticipant` (Record mis à jour)

Paquet : `com.quezap.domain.models.valueobjects.sessions`

Champs existants conservés + ajout de :
- `@Nullable String avatarId` (identifiant canonique issu de `ParticipantAvatar.id()`, ou `null` pour rétrocompatibilité).

Méthodes de transition sur `SessionParticipant` :
- `withName(String newName)` (conservée, préserve `avatarId`)
- `withProfile(String newName, @Nullable String newAvatarId)` (met à jour pseudo et/ou avatar)
- `withAvatarId(@Nullable String newAvatarId)`
- `withKicked(boolean kicked)` (préserve `avatarId`)
- `withUpdatedAnswerTimingAndScore(...)` (préserve `avatarId`)

### `SessionLeaderboardEntry` (Record mis à jour)

Paquet : `com.quezap.domain.models.valueobjects.sessions`

Champs :
- `int rank`
- `String participantName`
- `@Nullable String avatarId` *(ajouté)*
- `int score`
- `int delta`
- `int streak`
- `int correctCount`

### `Session` (AggregateRoot — Transitions)

- `renameParticipant(@Nullable String participationToken, String newName, @Nullable String avatarId)` (avec surcharge rétrocompatible 2 arguments déléguant en préservant l'avatar actuel) :
  - Autorisé uniquement si `endedAt == null` et `startedAt == null` (`LOBBY`).
  - Si `avatarId` est fourni, met à jour l'avatar du participant ; autorise aussi de changer uniquement l'avatar en conservant le même pseudo (sans faux conflit sur le propre pseudo du participant).

## 2. Backend Persistence (`modules:infrastructure`)

### Migration Flyway `V4__session_participant_avatar.sql`

Emplacement : `back/modules/infrastructure/src/main/resources/db/migration/V4__session_participant_avatar.sql`

```sql
ALTER TABLE session_participants
    ADD COLUMN avatar_id VARCHAR(50);
```

- Compatible **PostgreSQL 17** et **H2 (`MODE=PostgreSQL`)**.
- Non destructive : toutes les lignes existantes reçoivent `NULL`.

### `SessionParticipantJpaEntity`

Champ ajouté :
```java
@Column(name = "avatar_id", length = 50)
private @Nullable String avatarId;
```

Mappers mis à jour :
- `SessionStoreJpaAdapter.toParticipantDomain(...)` : copie `p.getAvatarId()`.
- `SessionStoreJpaAdapter` (sauvegarde/mise à jour des participants) : persiste `participant.avatarId()` sur création et mise à jour.

## 3. Frontend Domain & State (`front/src/app`)

### Catalogue d'avatars (`front/src/app/domain/models/participant-avatar.ts`)

- Type `ParticipantAvatarId` dérivé / aligné sur le client OpenAPI généré (`sdk.gen.ts` / `types.gen.ts` / `zod.gen.ts`).
- Interface `ParticipantAvatarOption` :
  - `readonly id: ParticipantAvatarId`
  - `readonly label: string` (ex. `"Capitaine Pirate"`, `"T-Rex"`, `"Loup"`)
  - `readonly category: 'pirates' | 'dinosaures' | 'animaux' | 'oiseaux' | 'jardin' | 'fetes'`
  - `readonly categoryLabel: string`
  - `readonly imagePath: string` (ex. `'/images/avatars/animal-loup.jpg'`)
- Constante ordonnée `PARTICIPANT_AVATARS: readonly ParticipantAvatarOption[]` et helper `resolveParticipantAvatar(id?: string | null): ParticipantAvatarOption | undefined`.

### `Participant` (`front/src/app/domain/models/participant.ts`)

```ts
export interface Participant {
  readonly id: ParticipantId
  readonly nickname: string
  readonly avatarId?: ParticipantAvatarId | null
  readonly score: Score
}
```

### `ActiveSessionPersistence` (`front/src/app/features/quizz/services/active-session-persistence/`)

- `PersistedSessionData` enrichi de `avatarId?: ParticipantAvatarId`.
- Nouvelle clé scopée `quezap_participant_avatar:<sessionId>` (enveloppe JSON `{ sessionId, avatarId, expiresAt }`, TTL 24h) + nettoyage automatique dans `cleanupExpiredEntries()`, `setSessionId()` (changement de session), `clearParticipationAuth()` et `clear()`.
- `clearKeepingNickname()` (ou alias `clearKeepingProfile()`) conserve désormais à la fois `nickname` et `avatarId` lorsque la mémorisation est active.
- `FinalParticipantResults.fullLeaderboard[]` enrichi de `avatarId?: string | null`.

### `ActiveSessionStore` (`front/src/app/features/quizz/stores/active-session.ts`)

- Nouvel état / computed signal :
  - `_avatarId: ParticipantAvatarId | undefined` (ou intégré dans `_profile` sans collision de noms de membres SignalStore)
  - `avatarId: computed(...)`
- `chooseNickname(nickname, remember, avatarId?)` et `renameNickname(nickname, remember, avatarId?)` transmettent `avatarId` au `SessionApiService` et persistent dans `ActiveSessionPersistence` selon `remember`.
