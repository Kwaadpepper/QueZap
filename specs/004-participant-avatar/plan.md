# Implementation Plan: Icône de Profil (Avatar) des Participants

**Branch**: `004-participant-avatar` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-participant-avatar/spec.md`

## Summary

Permettre à chaque participant d'une session QueZap de sélectionner une icône de profil parmi une liste finie et fermée de portraits cartoon (images carrées `250×250` JPG affichées arrondies, adaptées à un public d'apprentis de CFA garçons 15–18 ans sans levier de moquerie ni de détournement). L'avatar est validé côté backend via un Value Object/Enum domaine (`ParticipantAvatar`), persisté en base PostgreSQL par migration Flyway non destructive (`V4`), diffusé en temps réel sur tous les flux REST/SSE (lobby, classement intermédiaire, podium, écran de fin élève, bilan enseignant), et mémorisé dans le navigateur (`localStorage`) exactement au même titre que le pseudo.

> **Liste validée** : 32 portraits cartoon modernes sans aucun anthropomorphisme (couvrant confortablement une classe de ~30 élèves), filtrables par catégorie dans `NicknameChooser`.

## Technical Context

**Language/Version**: Java 25 (Spring Boot 3.5.16 / GraalVM 25 Native) pour le backend ; TypeScript / Angular 22 (Standalone, Zoneless, Signals, Tailwind CSS v4, OpenNG Optimus UI v2) pour le frontend.  
**Primary Dependencies**: Spring Data JPA, Flyway, Jackson, JSpecify + NullAway (`back/`) ; `@ngrx/signals`, `@hey-api/client-angular`, Zod, Angular Service Worker (`front/`).  
**Storage**: PostgreSQL 17 (`session_participants.avatar_id VARCHAR(50) NULL` via Flyway `V4`) ; assets statiques servis par Angular/Nginx (`/images/avatars/<id>.jpg`) et mis en cache PWA ; persistance navigateur `localStorage` scopée par `sessionId` (`ActiveSessionPersistence`).  
**Testing**: JUnit 5 + MockMvc + H2 (`MODE=PostgreSQL`) + `FlywayMigrationTest` + Spotless/Checkstyle/NullAway (`back/`) ; Jest zoneless + ESLint + Stylelint + Angular AOT build (`front/`) ; Playwright E2E.  
**Target Platform**: Serveur Linux (JVM / binaire natif GraalVM 25 via Docker/Podman) + smartphones élèves (iOS/Android) + vidéoprojecteur classe (desktop 16:9).  
**Project Type**: Application web full-stack monorepo (`back/` + `front/`).  
**Performance Goals**: Zéro latence supplémentaire au join (images statiques locales ≤ 35 Ko/fichier en cache PWA/navigateur, zéro appel S3) ; support fluide de 200 participants simultanés en salle d'attente.  
**Constraints**: Rétrocompatibilité totale avec la base de production (`v2.0.0+`, `ddl-auto=validate`, colonne nullable) ; compilation native GraalVM 25 ; validation stricte serveur de la liste fermée d'avatars ; format strict `250×250` `.jpg` rendu en cercle (`rounded-full`).  
**Scale/Scope**: 32 portraits statiques (grille 4×8 mobile / 8×4 desktop avec filtre par catégorie), 1 migration Flyway, 6–8 DTOs/records backend enrichis, 1 composant avatar partagé réutilisé sur 7 vues frontend.

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-checked after Phase 1 design.*

| Principe Constitution | Statut Pré-Design | Statut Post-Design | Justification / Vérification |
| :--- | :---: | :---: | :--- |
| **I. Découpage Hexagonal & DDD Strict** | PASS | PASS | `ParticipantAvatar` est un enum pur dans `modules:domain` (zéro dépendance Spring). `Session`, `SessionParticipant` et `SessionLeaderboardEntry` portent l'état métier ; aucune donnée volatile en contrôleur. |
| **II. Null Safety & Rigueur Typée** | PASS | PASS | Annotations JSpecify `@NullMarked` / `@Nullable` sur `avatarId` dans tous les modules backend (`-Pnullaway=true`). Zéro `any`/`$any()` côté Angular ; schémas Zod régénérés. |
| **III. Synchronisation Client API sans Duplication** | PASS | PASS | Les DTOs REST enrichis de `avatarId` génèrent `openapi.json` puis `sdk.gen.ts` / `types.gen.ts` / `zod.gen.ts` via `bun run codegen`. Aucun DTO artisanal. |
| **IV. Composants & Réactivité Angular** | PASS | PASS | Composants standalone OnPush, `input()`/`output()`, `@ngrx/signals` avec noms de membres uniques, aucun `HttpClient` en composant, `??` pour les valeurs par défaut. |
| **V. Compilation Native GraalVM 25** | PASS | PASS | Tout nouvel enum/DTO est vérifié via `:quezap-api:processAot :quezap-api:compileAotTestJava` et enregistré dans les Runtime Hints si nécessaire. |
| **Migrations Flyway non destructives** | PASS | PASS | Migration immutable `V4__session_participant_avatar.sql` ajoutant une colonne `NULL` compatible PostgreSQL 17 et H2. |

Aucune violation détectée.

## Project Structure

### Documentation (this feature)

```text
specs/004-participant-avatar/
├── spec.md                           # Spécification fonctionnelle + catalogue proposé
├── plan.md                           # Ce plan d'implémentation
├── research.md                       # Phase 0 : décisions techniques & alternatives
├── data-model.md                     # Phase 1 : modèles domaine, JPA, Flyway, store front
├── quickstart.md                     # Phase 1 : guide de validation bout en bout
└── contracts/
    └── session-avatar-api.md         # Phase 1 : contrats REST, SSE et assets 250x250 JPG
```

### Source Code (repository root)

```text
back/
├── modules/domain/src/main/java/com/quezap/domain/models/
│   ├── entities/Session.java
│   └── valueobjects/
│       ├── participations/ParticipantAvatar.java          # [NEW] Enum liste finie d'avatars
│       └── sessions/
│           ├── SessionParticipant.java                    # [MOD] + @Nullable String avatarId
│           └── SessionLeaderboardEntry.java               # [MOD] + @Nullable String avatarId
├── modules/application/src/main/java/com/quezap/application/
│   ├── ports/sessions/
│   │   ├── JoinSession.java                               # [MOD] + avatarId in Input/Output
│   │   ├── RenameSessionParticipant.java                  # [MOD] + avatarId in Input/Output
│   │   └── SessionRealtimePublisher.java                  # [MOD] ParticipantView + avatarId
│   └── usecases/sessions/
│       ├── JoinSessionHandler.java                        # [MOD] validation & persistance avatar
│       ├── RenameSessionParticipantHandler.java           # [MOD] mise à jour pseudo + avatar
│       ├── SessionEventAssembler.java                     # [MOD] propagation avatarId
│       └── SessionReportApplicationService.java           # [MOD] propagation avatarId
├── modules/infrastructure/src/main/
│   ├── java/com/quezap/infrastructure/adapter/persistence/jpa/
│   │   ├── entities/SessionParticipantJpaEntity.java      # [MOD] + avatar_id column
│   │   ├── adapters/SessionStoreJpaAdapter.java           # [MOD] lecture/écriture avatarId
│   │   └── mappers/SessionJpaMapper.java                  # [MOD] alignement constructeur
│   └── resources/db/migration/
│       └── V4__session_participant_avatar.sql             # [NEW] ALTER TABLE ADD COLUMN avatar_id
└── quezap-api/src/main/java/com/quezap/api/v1/
    ├── dto/
    │   ├── events/
    │   │   ├── ParticipantDto.java                        # [MOD] + avatarId
    │   │   └── FinalLeaderboardEntryDto.java              # [MOD] + avatarId
    │   ├── request/sessions/
    │   │   ├── JoinSessionRequest.java                    # [MOD] + avatarId (nullable)
    │   │   └── RenameParticipantRequest.java              # [MOD] + avatarId (nullable)
    │   └── response/sessions/
    │       ├── JoinSessionResponseDto.java                # [MOD] + avatarId
    │       ├── RenameParticipantResponseDto.java          # [MOD] + avatarId
    │       ├── LeaderboardEntryDto.java                   # [MOD] + avatarId
    │       └── SessionParticipantReportDto.java           # [MOD] + avatarId
    ├── routes/sessions/
    │   ├── SessionController.java                         # [MOD] passage avatarId
    │   ├── SessionDtoMapper.java                          # [MOD] mapping avatarId
    │   └── SessionSseRealtimePublisher.java               # [MOD] mapping SSE avatarId
    └── services/SessionReportService.java                 # [MOD] mapping report avatarId

front/
├── src/assets/images/avatars/                             # [NEW] 32 portraits 250x250 JPG (zéro anthropomorphisme)
│   ├── pirate-homme.jpg
│   ├── pirate-femme.jpg
│   ├── dino-trex.jpg
│   ├── dino-triceratops.jpg
│   ├── animal-{loup,renard,ours,tigre,lion,panthere,lynx,bison,crocodile,requin,orque,cameleon}.jpg
│   ├── oiseau-{aigle,hibou,faucon,chouette,corbeau,martin-pecheur,toucan,geai-bleu}.jpg
│   ├── jardin-{secateur,arrosoir,brouette,tondeuse,transplantoir,beche,cisaille}.jpg
│   └── pere-noel.jpg
└── src/app/
    ├── core/api-client/                                   # [GEN] régénéré par bun run codegen
    ├── domain/models/
    │   ├── participant.ts                                 # [MOD] + avatarId
    │   └── participant-avatar.ts                          # [NEW] catalogue typé & helpers
    ├── shared/components/participant-icon/                # [MOD] rendu circulaire 250x250 + fallback
    ├── features/quizz/
    │   ├── components/
    │   │   ├── nickname-chooser/                          # [MOD] sélecteur d'avatar + mémorisation
    │   │   └── participant-list/                          # [MOD] affichage avatar dans la salle
    │   ├── pages/ended/                                   # [MOD] affichage avatar bilan & classement
    │   ├── services/
    │   │   ├── active-session-persistence/                # [MOD] mémorisation avatar avec pseudo
    │   │   ├── session-api/                               # [MOD] envoi/réception avatarId
    │   │   └── session-observer/                          # [MOD] mapping SSE avatarId
    │   └── stores/active-session.ts                       # [MOD] état & méthodes avatarId
    └── features/admin/sessions/pages/
        ├── session-presenter/                             # [MOD] lobby, classement, podium 3D
        └── session-report/                                # [MOD] tableau bilan détaillé
```

**Structure Decision**: Réutilisation intégrale de la structure monorepo existante (`back/` multi-modules DDD + `front/` Angular feature-based) sans ajouter de module Gradle ni de service externe.

## Complexity Tracking

Aucune violation de la constitution à justifier.
