# Phase 0 Research: Icône de Profil (Avatar) des Participants

**Feature**: `004-participant-avatar` | **Date**: 2026-11-28

## 1. Stockage et distribution des images d'avatars (Assets statiques vs S3 RustFS)

- **Decision**: Stocker les fichiers `.jpg` (250×250) comme assets statiques du frontend dans `front/src/assets/images/avatars/<avatar-id>.jpg`, servis publiquement sous `/images/avatars/<avatar-id>.jpg`.
- **Rationale**:
  - `front/angular.json` copie déjà automatiquement `src/assets/images/**/*` vers `/images/**`.
  - `front/ngsw-config.json` inclut déjà `/images/**` dans le groupe `assets` (cache PWA immédiat).
  - La liste d'avatars est **finie et immuable** à l'exécution (pas d'upload utilisateur), contrairement aux photos de questions qui utilisent RustFS S3.
  - Zéro charge sur RustFS/backend lorsque 30 à 200 smartphones rejoignent simultanément une session en classe ; temps de chargement quasi instantané via Nginx + cache navigateur/Service Worker.
  - Taille estimée : 16 images × ~15–25 Ko ≈ 300–400 Ko au total, aucun impact sur le bundle JS initial (`budgets` Angular intacts).
- **Alternatives considered**:
  - *Stockage S3 (RustFS)* : Rejeté car inutilement complexe (seeding bucket, dépendances réseau, latence multi-clients) pour une liste finie statique.
  - *SVG inline dans le bundle* : Rejeté car l'utilisateur demande explicitement des portraits cartoon `.jpg` 250×250.

## 2. Source de vérité & validation de la liste finie (`ParticipantAvatar`)

- **Decision**: Définir un enum `ParticipantAvatar` dans `back/modules/domain` (code Java pur, zéro dépendance Spring) portant la clé kebab-case canonique (ex. `"pirate-homme"`, `"dino-trex"`), exposé dans le contrat OpenAPI (via enum ou `@Schema(allowableValues = ...)` / enum DTO) afin que `bun run codegen` génère automatiquement le type TypeScript union et le validateur Zod côté frontend.
- **Rationale**:
  - Respecte strictement le Principe I (DDD pur dans `modules:domain`) et le Principe III (Hey-API `sdk.gen.ts` + `zod.gen.ts` sans duplication artisanale).
  - Validation stricte serveur : toute valeur inconnue soumise via API REST (`POST /join` ou `PATCH /participants/me`) est rejetée en `400 Bad Request` (empêche toute injection de chemin `../`, URL externe ou valeur arbitraire).
  - Les métadonnées purement UI (libellé français, catégorie pour l'affichage en grille, chemin `/images/avatars/<id>.jpg`) restent côté frontend dans un catalogue typé indexé sur le type généré (`Record<ParticipantAvatarId, AvatarMetadata>`), ce qui garantit à la compilation TypeScript qu'aucun avatar ne peut être oublié.
- **Alternatives considered**:
  - *Endpoint dédié `GET /apiv1/sessions/avatars`* : Écarté pour éviter un aller-retour réseau supplémentaire avant d'afficher le sélecteur dans le lobby. Le contrat OpenAPI statique suffit et reste 100 % synchronisé à chaque build.
  - *String libre validée uniquement côté front* : Rejeté (faille de sécurité potentielle : un client malveillant pourrait injecter une chaîne arbitraire stockée en BDD et rendue côté vidéoprojecteur).

## 3. Rétrocompatibilité base de données & Migration Flyway

- **Decision**: Ajouter une colonne nullable `avatar_id VARCHAR(50) NULL` sur `session_participants` via une nouvelle migration immutable `back/modules/infrastructure/src/main/resources/db/migration/V4__session_participant_avatar.sql`.
- **Rationale**:
  - QueZap est en production (`v2.0.0+`), avec `spring.jpa.hibernate.ddl-auto=validate`.
  - Une colonne `NULL` est 100 % non destructive, instantanée sur PostgreSQL 17 (aucun rewrite de table), et compatible H2 (`MODE=PostgreSQL`) pour `FlywayMigrationTest`.
  - Les sessions historiques conservent `avatar_id = NULL` et bénéficient du fallback visuel existant.
- **Alternatives considered**:
  - *Colonne `NOT NULL DEFAULT 'pirate-homme'`* : Rejeté car cela attribuerait arbitrairement un avatar pirate à d'anciens élèves dans les rapports passés.

## 4. Mémorisation client au même titre que le pseudo

- **Decision**: Étendre `ActiveSessionPersistence` (`localStorage` + cache mémoire résilient) pour mémoriser `avatarId` dans `PersistedSessionData` et dans une clé scopée par `sessionId` (`quezap_participant_avatar:<sessionId>`), avec la même durée de vie (`24h`) et la même sémantique de préservation entre sessions que le pseudo (`clearKeepingNickname()` préservant désormais `nickname` ET `avatarId` lorsque la case « Mémoriser » est cochée).
- **Rationale**:
  - Répond exactement au besoin utilisateur (« Elle serait mémorisée au même titre que le pseudo »).
  - Respecte la règle projet de résilience élève (`localStorage` scopé par `sessionId` pour survivre aux fermetures accidentelles d'onglet).
  - Un seul interrupteur UX « Mémoriser mon pseudo et mon avatar » évite la surcharge cognitive sur mobile.
- **Alternatives considered**:
  - *Deux cases à cocher séparées (mémoriser le pseudo / mémoriser l'avatar)* : Rejeté car redondant et alourdit le formulaire mobile.

## 5. UX & Composant d'affichage centralisé (`ParticipantIcon`)

- **Decision**: Faire évoluer le composant partagé existant `front/src/app/shared/components/participant-icon/participant-icon.ts` (ou créer un composant `ParticipantAvatar` / étendre `ParticipantIcon` en conservant sa rétrocompatibilité) pour accepter `avatarId = input<string | null | undefined>(null)` et `nickname = input<string>('')` + `size`, affichant :
  - Si `avatarId` est valide : `<img [src]="avatarUrl()" [alt]="avatarAlt()" class="rounded-full object-cover ..." width="250" height="250" loading="lazy" />`.
  - Sinon (fallback legacy) : les initiales colorées (ou le SVG feuille existant si `leafColor`/`backgroundColor` sont fournis).
- **Rationale**:
  - Uniformise le rendu circulaire (`rounded-full`) sur les 7 écrans concernés (`NicknameChooser`, `ParticipantList`, `SessionPresenter` lobby/leaderboard/podium, `Ended`, `SessionReport`).
  - L'image source 250×250 JPG est nette même sur vidéoprojecteur HD (podium 1ère place à ~96–112 px CSS, soit ~2× Retina) tout en restant légère sur mobile.
- **Alternatives considered**:
  - *Dupliquer des balises `<img>` dans chaque template* : Rejeté (risque d'incohérence CSS, oubli d'attributs `alt` ou de fallback en cas de `avatarId` nul).

## 6. Format et pipeline de génération des images (250×250 JPG)

- **Decision**: Générer les portraits en haute qualité via `image-generator` avec une direction artistique unifiée (portrait centré, style cartoon moderne BD/mascotte, marge de sécurité de ~15 % sur les bords pour la découpe circulaire, fond uni/dégradé coloré harmonieux, zéro texte), puis post-traiter chaque image via script Python/Pillow ou ImageMagick pour garantir exactement `250×250` px, espace colorimétrique sRGB, format `.jpg` progressif optimisé (qualité ~85–88, métadonnées EXIF supprimées).
- **Rationale**:
  - Garantit une dimension exacte `250×250` px et un format `.jpg` strictement conforme à la demande (les générateurs d'images produisent typiquement du 1024×1024 PNG).
  - La marge périphérique évite que le chapeau du pirate, la collerette du tricératops ou les aigrettes du hibou ne soient coupés par le masque `rounded-full`.
- **Alternatives considered**:
  - *Livrer les PNG 1024×1024 bruts* : Rejeté (non conforme à la contrainte 250×250 JPG et beaucoup trop lourd : ~1 Mo par image).

## 7. Compilation Native GraalVM 25

- **Decision**: Vérifier et enregistrer tout nouvel enum/DTO Jackson dans les Runtime Hints AOT (`QuezapApiRuntimeHints` / `QuezapRuntimeHints`), puis valider via `./back/gradlew -p back :quezap-api:processAot :quezap-api:compileAotTestJava`.
- **Rationale**:
  - Exigé par le Principe V de la Constitution et `AGENTS.md`.
