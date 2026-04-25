# XAF-Sentry

Application de detection de faux billets XAF (backend FastAPI + mobile Expo React Native).

## Pre-requis

### Systeme
- Python 3.10+
- Node.js 18+ et npm
- Expo Go (Android/iOS) pour test sur telephone
- Git (optionnel)

### Optionnel (emulateur Android)
- Android Studio
- Android SDK
- variable `ANDROID_HOME`
- `adb` dans le `PATH`

## Structure du projet

- `backend/` : API REST FastAPI + logique de detection
- `mobile/` : application mobile Expo
- `postman/` : collection et environnement Postman

## Installation

### 1) Backend

```powershell
cd "C:\Users\Alan\Documents\KEYCE\B2\S2\API REST\Projet\xaf-sentry\backend"
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
```

Dependances backend principales (`backend/requirements.txt`) :
- fastapi
- uvicorn
- sqlalchemy
- pymysql
- python-jose[cryptography]
- passlib[bcrypt]
- opencv-python
- pillow
- python-multipart
- pydantic[email]
- python-dotenv

### 2) Mobile

```powershell
cd "C:\Users\Alan\Documents\KEYCE\B2\S2\API REST\Projet\xaf-sentry\mobile"
npm install
```

Dependances mobile principales :
- expo
- react
- react-native
- @react-navigation/native
- @react-navigation/native-stack
- @react-native-async-storage/async-storage
- expo-camera
- expo-image-picker
- expo-status-bar
- react-native-safe-area-context
- react-native-screens

## Configuration BD

Par defaut, le backend utilise SQLite :
- fichier : `backend/xaf_sentry.db`

Copier `backend/.env.example` vers `backend/.env` si besoin de personnaliser.

Exemple SQLite :
```env
DB_DRIVER=sqlite
SQLITE_PATH=backend/xaf_sentry.db
```

Exemple MySQL :
```env
DB_DRIVER=mysql
DB_USER=xafsentry_user
DB_PASSWORD=change-me
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=xaf_sentry
```

## Lancement

### Backend

```powershell
cd "C:\Users\Alan\Documents\KEYCE\B2\S2\API REST\Projet\xaf-sentry\backend"
.\venv\Scripts\python.exe main.py
```

### Mobile

```powershell
cd "C:\Users\Alan\Documents\KEYCE\B2\S2\API REST\Projet\xaf-sentry\mobile"
npm run start:lan
```

Si le reseau est instable :
```powershell
npm run start:offline
```

## Postman

Importer :
- `postman/XAF_Sentry_Collection.json`
- `postman/XAF_Sentry_Local_Environment.json`

Puis executer dans l'ordre :
1. Health Check
2. Register
3. Login
4. Detect
5. History

## Comptes par defaut (si script execute)

Script :
```powershell
cd "C:\Users\Alan\Documents\KEYCE\B2\S2\API REST\Projet\xaf-sentry\backend"
.\venv\Scripts\python.exe create_admin.py
```

Comptes :
- `admin` / `Admin1234!`
- `testuser` / `password123`
- `Alan` / `Alan1234!`

## Verification des utilisateurs en base

```powershell
cd "C:\Users\Alan\Documents\KEYCE\B2\S2\API REST\Projet\xaf-sentry\backend"
.\venv\Scripts\python.exe show_users.py
```

## Conseils de scan (precision)

- billet a plat, 4 coins visibles
- fond uni et sombre
- lumiere uniforme (eviter reflets)
- remplir la zone de cadrage
- si le billet est detecte a l'envers, le tourner et rescanner

## Depannage rapide

- Si `adb` introuvable : utiliser Expo Go sur telephone au lieu de l'emulateur.
- Si `ECONNRESET` Expo : utiliser `npm run start:offline`.
- Si l'app affiche serveur hors ligne :
  - verifier que le backend tourne
  - verifier `http://<IP_PC>:8000/health` depuis le telephone
  - configurer l'URL manuelle dans l'ecran Login (`http://<IP_PC>:8000/api/v1`).
