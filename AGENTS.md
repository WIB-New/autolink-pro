# AutoLink Pro — Guide agent

## Stack
- Frontend : React 18 + TailwindCSS (`frontend/`)
- Backend : Django 4.2 + DRF + SimpleJWT (`backend/`)
- Prod : Dokploy + Docker, branche déployée `feature/refonte-v2-panels`

## Commandes
- Backend : `cd backend && python manage.py runserver`
- Frontend : `cd frontend && npm start` / `npm run build`
- Health : `GET /api/health/`
- Tests frontend : depuis `frontend/`, `npm test -- --watchAll=false --runInBand` (paiement et cibles statiques de navigation).
- APK Windows : `scripts\build-apk.ps1` utilise Java 17 (`JAVA_HOME` doit pointer vers un JDK existant), le SDK dans `%LOCALAPPDATA%\AndroidSdk`, puis génère et vérifie `frontend/public/autolink-pro.apk` et `mobile-release.json`. La clé privée est hors dépôt (`%LOCALAPPDATA%\AutoLinkPro-release.jks`) et son mot de passe dans le coffre Windows, ressource `AutoLinkPro.AndroidReleaseSigning`, alias `autolink-release`. Conserver une sauvegarde sécurisée de la clé et de son mot de passe pour les futures mises à jour ; ne jamais les committer.
- Icônes client : Material Symbols est servi localement via `@fontsource/material-symbols-outlined` ; déclaration CSS dans `frontend/src/index.css` et préchargement WOFF2 dans `frontend/src/index.jsx` (aucun accès Google Fonts nécessaire pour les icônes).
- Tests utilisateurs sous Windows : depuis `backend/`, `venv\Scripts\python.exe manage.py test apps.users --noinput` (crée une base de test et vérifie aussi les migrations à neuf).
- Audit des liens internes : `backend\venv\Scripts\python.exe scripts/audit_links.py` (compare `to=`/`href`/`navigate`/maps `LINKS` aux routes d'`App.jsx`). Les routes publiques sont en français (`/Nos-vehicules`, `/comment-ca-marche`, `/tarifs`, `/devenir-proprietaire`, `/aide`, `/admin/reservations`, `/admin/litiges`, `/admin/partenaires`) ; les anciens chemins sont redirigés via `LEGACY_ROUTES` dans `App.jsx`. Restes attendus : `/driver/*` (espace masqué), `/100` et `/5` (faux positifs).
- APK Android : version dans `mobile/app.json` + `mobile/android/app/build.gradle` (`android/` non versionné). Build : `cd mobile/android && gradlew.bat assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a` (si le wrapper ne se télécharge pas, utiliser la Gradle 8.3 locale `C:\Users\Albert WIB\gradle-8.3\bin\gradle.bat` ; Gradle ≥ 8.6 est incompatible avec RN 0.73). Publication : copier `android/app/build/outputs/apk/release/app-release.apk` vers `frontend/public/downloads/autolink-pro.apk` (servi par nginx, lien dans le footer). Signature actuelle : clé debug.
- Génération des docs : nécessite `python-docx` et `matplotlib` dans l'environnement Python utilisé ; depuis la racine, `backend\venv\Scripts\python.exe scripts/docs_gen/build.py` permet d'utiliser le venv backend.

## Documentation (`documentation/`, 24 fichiers .docx)
**Règle : après TOUTE modification fonctionnelle** (route API, modèle,
rôle, variable d'env, page, tarif, méthode de paiement…), régénérer la
documentation et l'inclure dans le commit :

```
python scripts/docs_gen/build.py
```

Les données volatiles sont extraites du code par
`scripts/docs_gen/project_facts.py` (endpoints, rôles, modèles,
commission, env vars) — les docs restent synchronisés sans édition manuelle.
Les textes rédactionnels restent dans les `build_0*.py` correspondants.

## Production
- Site : https://autolink-pro.worldwide-international.business
- API : https://api-autolink-pro.worldwide-international.business/api
- Push sur `feature/refonte-v2-panels` → Dokploy rebuild auto → vérifier
  le hash du bundle dans la page servie.
