# Quickstart Validation Guide: Icône de Profil (Avatar) des Participants

**Feature**: `004-participant-avatar` | **Date**: 2026-11-28

Ce guide décrit les vérifications reproductibles permettant de valider la fonctionnalité de bout en bout une fois l'implémentation réalisée (après validation de la liste d'avatars et génération des images).

## 1. Prérequis

- Liste d'avatars validée par l'utilisateur et images générées dans `front/src/assets/images/avatars/*.jpg`.
- Base de données locale et outils de build disponibles (`Java 25`, `Bun`, `Python 3` / `Pillow` ou `ImageMagick` pour la vérification d'images).

## 2. Vérification des Assets Images (250×250 JPG)

Vérifier que chaque avatar déclaré dans le catalogue existe, est bien au format JPEG, mesure exactement `250×250` px et reste léger :

```bash
python3 - <<'PY'
from pathlib import Path
from PIL import Image

avatars_dir = Path("front/src/assets/images/avatars")
files = sorted(avatars_dir.glob("*.jpg"))
assert files, "Aucun fichier JPG trouvé"
for f in files:
    with Image.open(f) as img:
        assert img.format == "JPEG", f"{f.name}: format {img.format} != JPEG"
        assert img.size == (250, 250), f"{f.name}: size {img.size} != (250, 250)"
        size_kb = f.stat().st_size / 1024
        print(f"OK {f.name:28s} {img.size[0]}x{img.size[1]}  {size_kb:5.1f} KB")
PY
```

## 3. Validation Backend (Qualité, Flyway, NullAway, AOT GraalVM)

1. Exécuter formatage, Checkstyle, NullAway et tous les tests unitaires + `FlywayMigrationTest` :
   ```bash
   ./back/gradlew -p back spotlessApply checkstyleMain checkstyleTest test -Pnullaway=true
   ```
2. Valider la compilation AOT GraalVM (détecte tout oubli de Runtime Hints sur les nouveaux DTOs/enums) :
   ```bash
   ./back/gradlew -p back :quezap-api:processAot :quezap-api:compileAotTestJava
   ```
3. Régénérer `openapi.json` et le client TypeScript/Zod frontend :
   ```bash
   ./back/gradlew -p back :quezap-api:test --tests "com.quezap.api.v1.GenerateOpenApiJsonTest"
   cd front && bun run codegen
   ```

## 4. Validation Frontend (Linters, Jest, Build AOT)

```bash
cd front && bun run lint && bun run test && bun run build
```

Vérifier en particulier les tests couvrant :
- `ActiveSessionPersistence` (mémorisation, restauration, nettoyage et `clearKeepingNickname` avec `avatarId`).
- `ParticipantIcon` (rendu circulaire avec `avatarId` valide + fallback gracieux sans `avatarId`).
- `NicknameChooser` (sélection d'avatar, édition avant lancement, persistance).
- `ActiveSessionStore` (propagation de `avatarId` sur `chooseNickname`, `renameNickname` et événements SSE).

## 5. Scénarios de Validation Fonctionnelle (End-to-End)

| # | Scénario | Action | Résultat attendu |
| :--- | :--- | :--- | :--- |
| **V1** | Choix au `join` | Un élève entre le code PIN, choisit l'avatar `animal-loup` et le pseudo `Lucas`, puis valide. | L'avatar rond apparaît dans la carte « Joueur prêt », dans `ParticipantList`, et en temps réel sur l'écran enseignant (`SessionPresenter` lobby). |
| **V2** | Mémorisation | L'élève laisse « Mémoriser mon pseudo et mon avatar » coché, quitte ou termine la partie, puis rejoint une nouvelle session. | Le pseudo `Lucas` et l'avatar `animal-loup` sont automatiquement pré-remplis. |
| **V3** | Modification avant lancement | Dans le lobby avant le `start`, l'élève clique sur « Modifier mon profil », choisit `dino-trex` (sans changer de pseudo) et enregistre. | `PATCH /participants/me` retourne `200`, l'avatar passe à `dino-trex` sur le mobile et sur le vidéoprojecteur via SSE. |
| **V4** | Déroulement complet | L'enseignant lance le quiz, révèle les réponses, affiche le classement intermédiaire, puis termine sur le podium et ouvre le bilan. | L'avatar arrondi suit le participant dans le classement intermédiaire, le podium 3D, l'écran `Ended` de l'élève et `SessionReport`. |
| **V5** | Validation stricte serveur | Envoyer `POST /apiv1/sessions/join` avec `"avatarId": "../../etc/passwd"` ou `"avatar-inexistant"`. | Le backend répond `400 Bad Request` et refuse la participation. |
| **V6** | Rétrocompatibilité | Consulter une session existante dont les participants ont `avatar_id = NULL` en base. | Aucune erreur console ni HTTP ; l'interface affiche le fallback visuel (initiales / icône par défaut). |

Pour exécuter la suite E2E Playwright (si l'environnement dev ou conteneurs est démarré) :
```bash
cd front && PLAYWRIGHT_BASE_URL="http://localhost:4200" bun run test:e2e
```
