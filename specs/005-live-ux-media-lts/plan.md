# Plan d'implémentation QueZap v2.2 — Live UX, WebP Serveur, Fonds Personnalisés & LTS/Sécurité

## Objectifs
1. **Mise à jour sécurité & LTS** : dépendances Backend (Java 25 LTS / Spring Boot 3.5.x + overrides CVE), Frontend (Angular 22 / `bun audit` 0 vulnérabilité), Dockerfiles (`oraclelinux:9-slim`, `eclipse-temurin:25`, `nginx-unprivileged`, `oven/bun:1-alpine`), `docker-compose*.yml` (conservation de `postgres:17-alpine` pour préserver les volumes de prod) et GitHub Actions.
2. **Conversion WebP & redimensionnement serveur (`cwebp`)** : `PictureUsage` (`QUESTION` 1600×1600 q=82, `ANSWER` 800×800 q=82, `BACKGROUND` 1920×1080 q=80), lecteur d'en-têtes Java pur (`ImageHeaderDimensionsReader` sans AWT/`java.desktop`, compatible GraalVM 25 Native Image), `ImageOptimizationService` via `cwebp` (`libwebp-tools` dans `back/Dockerfile.native`).
3. **Fonds d'écran personnalisables** : image uploadée au niveau **QueZap** + **surcharge par question**, migration Flyway `V5__custom_backgrounds.sql`, comptage de références S3 & purge post-commit, diffusion SSE `QUESTION_START` (`backgroundPictureUrl`), rendu avec **voile de contraste automatique** sur vidéoprojecteur et smartphones élèves.
4. **Rapport de session** : affichage de l'illustration de chaque question (`pictureUrl`) au-dessus des réponses dans « Analyse Question par Question ».
5. **Mode Automatique corrigé** : activatable dès la création de session et dans le Lobby, auto-révélation à `0s` ou à 100 % des réponses, décompte d'explication fiabilisé, et **transition fluide de 2 secondes** avant la question suivante.
6. **Lobby vidéoprojecteur paysage (type Kahoot) & QR Code participant** : bandeau PIN+QR compact en haut + scène joueurs XXL adaptative selon le nombre de joueurs ; bouton `QR Code` dans le lobby participant ouvrant une modale PIN+QR plein écran.
7. **Mobile élève `100dvh` 0-scroll** : chrono agrandi dans l'entête, slot de statut prépositionné (`h-10`) sans décalage, image fluide *tap-to-zoom*, grille réponses 2×2 sur mobile, et message explicite « Regarde le tableau pour voir la bonne réponse et écouter les explications du professeur ».

---

## Découpage en étapes vérifiées

### Étape 1 — Sécurité & LTS (`deps-lts` → `qa-gate` + `qa-reviewer`)
- Mise à jour dépendances Gradle, `front/package.json`, Dockerfiles, Compose, `.github/workflows/docker-publish.yml`.
- **Gate 1** : `spotlessApply checkstyleMain checkstyleTest test -Pnullaway=true`, `:quezap-api:processAot :quezap-api:compileAotTestJava`, `bun audit`, `bun run lint`, `bun run test`, `bun run build`, revue diff `qa-reviewer`, commits réguliers.

### Étape 2 — Backend (`back-dev` → `qa-gate` + `qa-reviewer`)
- `cwebp` + `ImageHeaderDimensionsReader` + `ImageOptimizationService` + `PictureUploadController` (`?usage=`) + `Dockerfile.native`.
- Flyway `V5__custom_backgrounds.sql` + persistance/S3/SSE `backgroundPictureUrl` + rapport `pictureUrl` + `progressionMode` à la création de session + régénération `front/openapi.json`.
- **Gate 2** : Gradle + NullAway + Checkstyle + AOT, test `cwebp` sur `oraclelinux:9-slim`, revue sécurité diff `qa-reviewer`, commit `feat(back): ...`, puis `cd front && bun run codegen`.

### Étape 3 — Frontend (`front-live` & `front-admin` en parallèle → `qa-gate` + `qa-reviewer`)
- `front-live` : Lobby paysage XXL + modale QR participant, Mode Automatique + transition 2s, mobile `100dvh` 0-scroll + chrono agrandi en entête + slot prépositionné + grille 2×2 + « Regarde le tableau », fonds personnalisés avec voile de contraste.
- `front-admin` : `backgroundPicture` dans modèles & éditeur QueZap/Question (`?usage=BACKGROUND`), photo dans `session-report`, Mode Auto dans `session-create`.
- **Gate 3** : `bun run lint && bun run test && bun run build`, suite E2E Playwright `01`–`05` (dont assertion `scrollHeight <= innerHeight + 2` sur `375×667`), captures visuelles inspectées par `qa-reviewer`, commits réguliers.
