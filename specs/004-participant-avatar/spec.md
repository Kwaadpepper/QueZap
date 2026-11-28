# Feature Specification: Icône de Profil (Avatar) des Participants

**Feature Branch**: `004-participant-avatar`  
**Created**: 2026-11-28  
**Status**: Validated — Liste de 32 avatars validée (zéro anthropomorphisme), implémentation en cours  
**Input**: Permettre aux participants de choisir une icône de profil parmi une liste finie d'illustrations cartoon (250×250 JPG carrées affichées arrondies), mémorisée au même titre que le pseudo, adaptée à un public d'adolescents garçons de 15 à 18 ans (apprentis de CFA) sans risque de moquerie ni d'instrumentalisation.

## User Scenarios & Testing

### User Story 1 — Choix de l'avatar lors de l'entrée dans le salon (Priority: P1)

Un élève rejoint une session via le code PIN ou le QR code, arrive dans le salon (`NicknameChooser`), saisit son pseudo et sélectionne son icône de profil parmi la grille d'avatars prédéfinis.

**Why this priority**: C'est le cœur fonctionnel demandé : chaque participant choisit librement un avatar identifiable parmi une liste fermée.

**Independent Test**: Rejoindre une session, sélectionner un avatar (ex. `animal-loup`), valider le pseudo, et vérifier que l'avatar apparaît sur l'écran élève (carte joueur prêt + liste des participants) et immédiatement sur l'écran enseignant (vidéoprojecteur) via SSE.

**Acceptance Scenarios**:

1. **Given** un participant arrive sur le formulaire de choix du pseudo sans profil mémorisé, **When** le formulaire s'affiche, **Then** une grille d'avatars prédéfinis (portraits arrondis) est proposée et un avatar par défaut (ou sélectionné au clic) est prévisualisé en grand au-dessus du formulaire.
2. **Given** le participant choisit un avatar et valide son pseudo, **When** `POST /apiv1/sessions/join` est appelé, **Then** le backend valide l'`avatarId` contre la liste finie autorisée, l'enregistre en base de données sur `session_participants`, et le diffuse dans l'événement SSE `LOBBY_STATE`.
3. **Given** un appel API envoie un `avatarId` hors liste autorisée ou malveillant, **When** `POST /apiv1/sessions/join` ou `PATCH /apiv1/sessions/{id}/participants/me` est appelé, **Then** le backend rejette la requête en `400 Bad Request`.

---

### User Story 2 — Mémorisation de l'avatar avec le pseudo (Priority: P1)

Un élève coche « Mémoriser mon profil » (anciennement « Mémoriser ce pseudo »). Lors d'une prochaine session ou après expiration/fin de partie, son pseudo ET son avatar sont automatiquement pré-remplis.

**Why this priority**: Explicitement exigé (« Elle serait mémorisée au même titre que le pseudo »).

**Independent Test**: Rejoindre une session avec « Mémoriser » coché, quitter ou terminer la session (`clearKeepingNickname`), rejoindre une nouvelle session et vérifier que le même pseudo et le même avatar sont pré-sélectionnés.

**Acceptance Scenarios**:

1. **Given** l'élève coche la mémorisation et valide son profil, **When** il termine ou quitte la session et en rejoint une nouvelle, **Then** son pseudo et son avatar sont restaurés automatiquement dans le formulaire.
2. **Given** l'élève décoche la mémorisation, **When** la session se termine ou est quittée, **Then** ni le pseudo ni l'avatar ne sont conservés pour une session ultérieure.
3. **Given** l'élève ferme son onglet ou recharge la page pendant une session en cours, **When** il rouvre QueZap, **Then** sa session, son pseudo et son avatar sont restaurés grâce à la persistance `localStorage` scopée par `sessionId`.

---

### User Story 3 — Modification de l'avatar en salle d'attente (Priority: P2)

Avant le démarrage du quiz par l'enseignant, un élève peut modifier son pseudo et/ou son avatar depuis la salle d'attente.

**Why this priority**: Cohérence directe avec la fonctionnalité existante « Modifier mon pseudo » (`PATCH /apiv1/sessions/{id}/participants/me`).

**Independent Test**: Dans le lobby avant le lancement, cliquer sur « Modifier mon profil », changer uniquement l'avatar (ou le pseudo + l'avatar), enregistrer, et vérifier la mise à jour temps réel côté élève et sur l'écran enseignant.

**Acceptance Scenarios**:

1. **Given** la session est en état `LOBBY`, **When** l'élève modifie son avatar (avec ou sans changement de pseudo) et valide, **Then** `PATCH /apiv1/sessions/{id}/participants/me` persiste le nouvel avatar et diffuse `LOBBY_STATE` mis à jour.
2. **Given** la session est déjà démarrée (`STARTED`) ou terminée (`ENDED`), **When** une modification d'avatar est tentée, **Then** elle est refusée (`409 Conflict` / `400 Bad Request`) tout comme le renommage.

---

### User Story 4 — Affichage cohérent de l'avatar dans tout le parcours de quiz (Priority: P2)

L'avatar arrondi du participant est affiché partout où le participant est représenté :
- Formulaire & carte « Joueur prêt » dans le lobby élève (`NicknameChooser`).
- Liste des participants dans le lobby élève (`ParticipantList`).
- Salle d'attente sur le vidéoprojecteur enseignant (`SessionPresenter` — stage `LOBBY`).
- Classement intermédiaire top 5 sur le vidéoprojecteur (`SessionPresenter` — stage `LEADERBOARD`).
- Podium final et top 4-5 sur le vidéoprojecteur (`SessionPresenter` — stage `PODIUM`).
- Écran de fin élève et classement complet de la classe (`Ended`).
- Bilan détaillé enseignant (`SessionReport`).

**Acceptance Scenarios**:

1. **Given** des participants ont choisi différents avatars, **When** la session passe du lobby au classement intermédiaire puis au podium et au bilan, **Then** chaque participant conserve son portrait arrondi à côté de son pseudo.
2. **Given** une ancienne session antérieure à cette fonctionnalité (en production, `avatar_id = NULL` en base), **When** son bilan ou son détail est consulté, **Then** l'interface affiche gracieusement le fallback existant (initiales colorées / icône par défaut) sans erreur.

---

### Edge Cases

- **Rétrocompatibilité production (`avatar_id IS NULL`)** : Les participants enregistrés avant le déploiement n'ont pas d'avatar ; tous les DTOs, mappers et composants UI acceptent `avatarId` nullable et basculent proprement sur les initiales / l'icône SVG par défaut.
- **Reconnexion idempotente** : Un participant qui rejoint à nouveau avec le même `X-Participant-Token` et le même pseudo retrouve son avatar enregistré (ou le met à jour si la session est encore en `LOBBY` et qu'un nouvel `avatarId` est fourni).
- **Doublons autorisés** : Plusieurs participants peuvent choisir le même avatar dans une même session (seul le pseudo reste unique par session).
- **Avatar obligatoire ou optionnel au `join`** : Si un client ancien ou un test n'envoie pas d'`avatarId`, le champ reste optionnel (`@Nullable`) côté API et la session fonctionne normalement (fallback UI) ; côté UI frontend, un avatar est toujours pré-sélectionné pour encourager le choix en 1 clic.
- **Public cible (CFA, garçons 15–18 ans)** : Tous les avatars doivent avoir un rendu cartoon moderne/valorisant (style BD / mascotte jeu vidéo), jamais enfantin, jamais sujet à moquerie (aucun animal péjoratif en argot français, aucune caricature grotesque, aucun objet ambigu).

## Requirements

### Functional Requirements

- **FR-001**: Le système DOIT définir une liste finie, fermée et validée côté backend (`ParticipantAvatar` enum dans `modules:domain`) d'identifiants d'avatars autorisés.
- **FR-002**: Chaque image d'avatar DOIT être un portrait carré `250×250` pixels au format `.jpg`, de style cartoon moderne, centré avec une marge périphérique suffisante pour un affichage arrondi (`rounded-full`, `object-cover`).
- **FR-003**: Le catalogue d'avatars DOIT couvrir les catégories demandées : **Pirates** (1 homme, 1 femme), **Dinosaures** (2), **Animaux**, **Outils de jardin**, **Père Noël**, **Oiseaux** — validé par l'utilisateur avant génération des visuels.
- **FR-004**: Le participant DOIT pouvoir choisir un avatar lors de son entrée dans le salon (`POST /apiv1/sessions/join`) et le modifier tant que la session n'a pas démarré (`PATCH /apiv1/sessions/{id}/participants/me`).
- **FR-005**: L'avatar choisi DOIT être mémorisé côté client (`localStorage`) exactement selon la même règle que le pseudo (case « Mémoriser mon pseudo et mon avatar », préservation via `clearKeepingNickname()` / renommée ou étendue en `clearKeepingProfile()`).
- **FR-006**: L'avatar DOIT être persisté en base PostgreSQL dans `session_participants.avatar_id` via une migration Flyway non destructive (`V4__session_participant_avatar.sql`).
- **FR-007**: L'avatar DOIT être propagé dans les réponses REST (`JoinSessionResponseDto`, `RenameParticipantResponseDto`, `SessionDetailDto`, `LeaderboardResponseDto`, `SessionReportDto`) et les événements SSE (`LOBBY_STATE`, `INTERMEDIATE_LEADERBOARD`, `SESSION_ENDED`).
- **FR-008**: L'affichage de tout avatar DOIT être centralisé dans un composant réutilisable (`ParticipantIcon` / avatar component) gérant le rendu circulaire (`rounded-full`) et le fallback gracieux lorsque `avatarId` est absent ou inconnu.

### Catalogue Validé (32 portraits — grille 4×8 mobile / 8×4 desktop, zéro anthropomorphisme)

- **Pirates (2)** : `pirate-homme`, `pirate-femme`
- **Dinosaures (2)** : `dino-trex`, `dino-triceratops`
- **Animaux (12)** : `animal-loup`, `animal-renard`, `animal-ours`, `animal-tigre`, `animal-lion`, `animal-panthere`, `animal-lynx`, `animal-bison`, `animal-crocodile`, `animal-requin`, `animal-orque`, `animal-cameleon`
- **Oiseaux (8)** : `oiseau-aigle`, `oiseau-hibou`, `oiseau-faucon`, `oiseau-chouette`, `oiseau-corbeau`, `oiseau-martin-pecheur`, `oiseau-toucan`, `oiseau-geai-bleu`
- **Outils de jardin (7, sans visage ni anthropomorphisme)** : `jardin-secateur`, `jardin-arrosoir`, `jardin-brouette`, `jardin-tondeuse`, `jardin-transplantoir`, `jardin-beche`, `jardin-cisaille`
- **Père Noël (1)** : `pere-noel`

### Key Entities

- **`ParticipantAvatar` (Domain Value Object / Enum)** : Identifiant canonique d'avatar validé côté domaine (ex. `pirate-homme`, `dino-trex`, etc.).
- **`SessionParticipant` (Domain Record & JPA Entity)** : Enrichi d'un champ optionnel `@Nullable String avatarId` (ou `@Nullable ParticipantAvatar avatar`).
- **`Participant` (Frontend Domain Model)** : Enrichi de `readonly avatarId?: ParticipantAvatarId | null`.
- **`PersistedSessionData` (Frontend Persistence)** : Enrichi de `avatarId?: ParticipantAvatarId`.

## Success Criteria

- **SC-001**: Les 32 images générées respectent strictement le format `JPEG`, la résolution exacte `250×250` px, un poids léger (< 35 Ko/image), zéro anthropomorphisme, et un cadrage centré propre en découpe circulaire.
- **SC-002**: 100 % des avatars sont servis statiquement (`/images/avatars/<id>.jpg`) et mis en cache par le Service Worker PWA sans appel S3.
- **SC-003**: Un participant choisit son pseudo + avatar en moins de 10 secondes sur smartphone (grille tactile responsive, prévisualisation immédiate).
- **SC-004**: Toutes les suites de tests backend (`spotlessApply checkstyleMain checkstyleTest test -Pnullaway=true`, AOT GraalVM) et frontend (`lint`, `test`, `build`) passent à 100 %, incluant la migration Flyway V4 sur H2/PostgreSQL et la synchronisation OpenAPI (`bun run codegen`).
