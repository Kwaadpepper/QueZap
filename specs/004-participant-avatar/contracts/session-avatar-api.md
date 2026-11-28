# API & SSE Contracts: Icône de Profil (Avatar) des Participants

**Feature**: `004-participant-avatar` | **Date**: 2026-11-28

Toutes les évolutions sont **additives et rétrocompatibles** : `avatarId` est toujours optionnel en requête et nullable en réponse afin de ne casser ni les sessions existantes en production ni les clients/tests existants.

## 1. Endpoints REST (`apiv1/sessions`)

### 1.1 `POST /apiv1/sessions/join`

**Request (`JoinSessionRequest`)**
```json
{
  "code": "482915",
  "participantName": "Lucas",
  "avatarId": "animal-loup"
}
```
- `avatarId` : `string | null` (optionnel). Si non nul et non vide, doit appartenir à la liste finie `ParticipantAvatar` (sinon `400 Bad Request`).
- Rétrocompatibilité : un corps sans `avatarId` reste valide (`avatarId = null`).
- Reconnexion idempotente (même `X-Participant-Token` + même pseudo) :
  - Si `session.startedAt == null` et `avatarId != null`, met à jour l'avatar du participant avant de répondre et republie `LOBBY_STATE`.
  - Sinon, conserve l'avatar existant du participant.

**Response `200 OK` (`JoinSessionResponseDto`)**
```json
{
  "sessionId": "0195a000-0000-7000-8000-000000000001",
  "participationToken": "ptk_...",
  "participantName": "Lucas",
  "avatarId": "animal-loup"
}
```

---

### 1.2 `PATCH /apiv1/sessions/{id}/participants/me`

Header requis : `X-Participant-Token: ptk_...`

**Request (`RenameParticipantRequest`)**
```json
{
  "participantName": "Lucas",
  "avatarId": "dino-trex"
}
```
- `participantName` : requis (2–50 caractères, modéré comme aujourd'hui). Peut être identique au pseudo actuel afin de permettre un changement d'avatar seul.
- `avatarId` : `string | null` (optionnel).
  - Si non nul : validé contre `ParticipantAvatar`, puis enregistré sur le participant.
  - Si absent (`null`) : conserve l'avatar actuel du participant (pas d'effacement involontaire).
- Interdit après démarrage (`409 Conflict`) ou fin de session (`400 Bad Request`).

**Response `200 OK` (`RenameParticipantResponseDto`)**
```json
{
  "sessionId": "0195a000-0000-7000-8000-000000000001",
  "participantName": "Lucas",
  "avatarId": "dino-trex"
}
```

---

### 1.3 `GET /apiv1/sessions/{id}` (`SessionDetailDto`)

Chaque entrée de `participants[]` (`ParticipantDto`) expose :
```json
{
  "name": "Lucas",
  "joinedAt": "2026-11-28T16:00:00Z",
  "avatarId": "dino-trex"
}
```

---

### 1.4 `GET /apiv1/sessions/{id}/scores` (`LeaderboardResponseDto`)

Chaque entrée de `entries[]` (`LeaderboardEntryDto`) expose :
```json
{
  "rank": 1,
  "participantName": "Lucas",
  "avatarId": "dino-trex",
  "score": 2400,
  "delta": 800,
  "streak": 3
}
```

---

### 1.5 `GET /apiv1/sessions/{id}/report` (`SessionReportDto`)

Chaque entrée de `participants[]` (`SessionParticipantReportDto`) expose :
```json
{
  "rank": 1,
  "participantName": "Lucas",
  "avatarId": "dino-trex",
  "totalScore": 4200,
  "correctCount": 5,
  "totalQuestions": 6,
  "accuracyRate": 83.3
}
```
*(L'export CSV enseignant reste centré sur les notes/résultats pédagogiques et n'a pas besoin de colonne avatar.)*

---

## 2. Événements SSE (`GET /apiv1/sessions/{id}/events`)

### 2.1 `LOBBY_STATE` (`LobbyStatePayload`)
`participants[]` utilise `ParticipantDto` enrichi de `avatarId: string | null`.

### 2.2 `INTERMEDIATE_LEADERBOARD` (`IntermediateLeaderboardPayload`)
`leaderboard[]` utilise `LeaderboardEntryDto` enrichi de `avatarId: string | null`.

### 2.3 `SESSION_ENDED` (`SessionEndedPayload`)
`finalLeaderboard[]` et `top5[]` utilisent `FinalLeaderboardEntryDto` enrichi de `avatarId: string | null` :
```json
{
  "rank": 1,
  "participantName": "Lucas",
  "avatarId": "dino-trex",
  "totalScore": 4200,
  "correctCount": 5
}
```

---

## 3. Contrats OpenAPI & Synchronisation Frontend

- Les champs `avatarId` dans les DTOs Java portent `@Schema(nullable = true, allowableValues = { ... })` (ou un type enum OpenAPI dédié `ParticipantAvatarDto` sérialisé avec `@JsonValue` en kebab-case).
- Régénération obligatoire après modification backend :
  ```bash
  ./back/gradlew -p back :quezap-api:test --tests "com.quezap.api.v1.GenerateOpenApiJsonTest"
  cd front && bun run codegen
  ```
- Aucune interface DTO manuelle côté frontend : les services consomment exclusivement `sdk.gen.ts`, `types.gen.ts` et `zod.gen.ts`.

---

## 4. Contrat des Assets Images Statiques

- Emplacement source : `front/src/assets/images/avatars/<avatar-id>.jpg`
- URL publique servie : `/images/avatars/<avatar-id>.jpg`
- Spécification stricte par fichier :
  - Format : JPEG (`image/jpeg`, extension `.jpg`)
  - Dimensions exactes : `250 × 250` pixels (ratio `1:1`)
  - Rendu UI : affiché arrondi (`rounded-full object-cover`) avec marge de cadrage portrait garantissant l'absence de rognage du visage/sujet
  - Poids cible : ≤ 35 Ko par fichier
