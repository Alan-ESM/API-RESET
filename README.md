# StudentCoreX

StudentCoreX est une application complete de gestion des etudiants avec un backend FastAPI asynchrone, une application mobile React Native Expo Go, une base MySQL ciblee WAMP, une collection Postman et un mecanisme de sauvegarde SQL automatique.

## Objectif

Le projet est calibre pour :

- une API REST rapide et maintenable
- une compatibilite mobile Expo Go
- une architecture POO claire
- une demo academique exploitable
- une base saine pour une mise en production

## Stack technique

### Backend

- FastAPI
- OpenAPI 3.0 automatique via `/docs` et `/openapi.json`
- SQLAlchemy 2.0 async
- MySQL (WAMP) avec fallback SQLite local
- JWT Bearer
- bcrypt
- cache TTL en memoire pour les listes
- pagination obligatoire

### Mobile

- React Native
- Expo Go
- TypeScript
- Axios avec `baseURL` dynamique
- cache offline basique via `AsyncStorage`

## Architecture backend

```text
backend/
  controllers/
  services/
  repositories/
  models/
  schemas/
  main.py
mobile/
  screens/
  services/
  components/
  store/
postman/
backup/
docker-compose.yml
requirements.txt
```

L architecture suit une separation claire des responsabilites :

- `controllers/` : endpoints HTTP
- `services/` : logique metier
- `repositories/` : acces aux donnees
- `models/` : ORM SQLAlchemy
- `schemas/` : validation et serialisation Pydantic

## Endpoints principaux

- `POST /auth/login`
- `GET /students`
- `POST /students`
- `GET /students/{id}`
- `PUT /students/{id}`
- `DELETE /students/{id}`
- `GET /students/courses`
- `POST /grades`
- `GET /health`

## OpenAPI 3.0

FastAPI genere automatiquement :

- Swagger UI : `http://localhost:8000/docs`
- OpenAPI JSON : `http://localhost:8000/openapi.json`

Le schema inclut :

- les schemas JSON Pydantic
- la validation des payloads
- la securite JWT Bearer

## Base de donnees

Variables attendues pour WAMP MySQL :

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=student_db
DB_PORT=3306
```

Tables principales :

- `students`
- `users`
- `courses`
- `grades`
- `enrollments`

Optimisations presentes :

- index SQLAlchemy sur les champs de recherche
- endpoints async
- pagination obligatoire sur `GET /students`
- cache TTL optionnel

## Comptes pre-enregistres

Ces comptes sont crees automatiquement au demarrage :

- `admin@school.com / admin123`
- `teacher@school.com / teacher123`
- `student@school.com / student123`

## Installation backend

Depuis la racine du projet :

Python 3.11 est recommande pour l execution locale. Le `Dockerfile` du backend utilise deja Python 3.11.

```powershell
python -m venv backend\venv
.\backend\venv\Scripts\activate
pip install -r requirements.txt
Copy-Item backend\.env.example backend\.env
```

Exemple `backend/.env` pour WAMP MySQL :

```env
APP_NAME=StudentCoreX
APP_VERSION=2.1.0
DB_DRIVER=mysql
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=student_db
SECRET_KEY=studentcorex-super-secret
BACKUP_DIR=backup
BACKUP_INTERVAL_HOURS=24
ENABLE_RESPONSE_CACHE=true
RESPONSE_BUDGET_MS=200
```

Exemple `backend/.env` pour SQLite local :

```env
DB_DRIVER=sqlite
SQLITE_PATH=backend/studentcore.db
SECRET_KEY=studentcorex-dev-secret
```

Lancement de l API :

```powershell
cd backend
.\venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

## Installation mobile Expo Go

```powershell
cd mobile
npm install
Copy-Item .env.example .env
```

Exemple `mobile/.env` :

```env
EXPO_PUBLIC_API_URL=http://192.168.1.10:8000
EXPO_PUBLIC_API_PORT=8000
```

Lancement Expo :

```powershell
cd mobile
npm run start:lan
```

Depuis Expo Go :

1. Scanner le QR code.
2. Se connecter avec un compte pre-enregistre.
3. En cas de besoin, renseigner manuellement l IP locale du PC dans l ecran de connexion.

## Fonctionnalites mobiles

- login JWT
- dashboard
- liste paginee des etudiants
- fiche etudiant
- ajout de notes
- creation d etudiant
- loading states
- cache offline basique

## Postman

Importer :

- `postman/StudentCore_Collection.json`
- `postman/StudentCore_Local_Environment.json`

La collection couvre :

- login
- students CRUD
- ajout de notes
- variables dynamiques (`base_url`, `token`, `student_id`, `course_id`)
- tests automatiques de succes HTTP

Ordre recommande :

1. `1 - Health`
2. `2 - Login`
3. `3 - List Students`
4. `4 - Create Student`
5. `5 - Get Student`
6. `6 - Update Student`
7. `7 - Create Grade`
8. `8 - Delete Student`

## Backup automatique

- un export SQL est genere automatiquement toutes les 24 heures
- le dossier cible est `backup/`
- le nom de fichier suit le format `studentcorex_backup_YYYYMMDD_HHMMSS.sql`

## Docker

Le projet fournit :

- `backend/Dockerfile`
- `docker-compose.yml` pour lancer l API et MySQL

Lancement :

```powershell
docker compose up --build
```

Services exposes :

- API : `http://localhost:8000`
- MySQL : `localhost:3306`

## Performance

Le projet est prepare pour viser des temps de reponse faibles grace a :

- FastAPI async
- SQLAlchemy async
- index BDD
- pagination
- payloads JSON legers
- cache TTL sur la liste des etudiants
- header `X-Process-Time-Ms` sur chaque reponse

Le seuil `< 200 ms` depend tout de meme de l environnement reel, de MySQL, du materiel et de la charge.

## Verification conseillee

Verification backend :

```powershell
python -m compileall backend
```

Verification mobile TypeScript :

```powershell
cd mobile
npx tsc --noEmit
```

## Remarques

- Pour WAMP, verifier que MySQL ecoute bien sur le port defini.
- Pour une montee en charge plus large, Redis peut etre ajoute derriere la couche de service.
- Pour des migrations formelles, Alembic est la suite naturelle.
