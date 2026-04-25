import os
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from config import SessionLocal, create_tables, get_database_status, get_safe_database_url
from repositories.user_repository import create_user, get_user_by_email, get_user_by_username


DEFAULT_ACCOUNTS = [
    {
        "username": "admin",
        "email": "admin@xafsentry.cm",
        "password": "Admin1234!",
        "role": "admin",
    },
    {
        "username": "testuser",
        "email": "test@xafsentry.cm",
        "password": "password123",
        "role": "user",
    },
    {
        "username": "Alan",
        "email": "alan@xafsentry.cm",
        "password": "Alan1234!",
        "role": "user",
    },
]


def main() -> None:
    print("\n=== XAF-Sentry - Initialisation de la base ===")
    print(f"Base cible : {get_safe_database_url()}")

    db_status = get_database_status()
    if not db_status.get("ok"):
        print("\n[ERREUR] Connexion a la base impossible.")
        print(db_status.get("error", "Erreur inconnue"))
        print("\nVerifie ton .env ou ta configuration MySQL/SQLite avant de continuer.\n")
        raise SystemExit(1)

    table_status = create_tables()
    if not table_status.get("ok"):
        print("\n[ERREUR] Creation des tables impossible.")
        print(table_status.get("error", table_status.get("message", "Erreur inconnue")))
        raise SystemExit(1)

    print("[OK] Tables pretes.")

    db = SessionLocal()
    try:
        for account in DEFAULT_ACCOUNTS:
            existing_user = get_user_by_username(db, account["username"])
            existing_email = get_user_by_email(db, account["email"])

            if existing_user or existing_email:
                print(f"[SKIP] Compte deja present: {account['username']}")
                continue

            create_user(
                db,
                username=account["username"],
                email=account["email"],
                password=account["password"],
                role=account["role"],
            )
            print(f"[OK] Compte cree: {account['username']} ({account['role']})")
    finally:
        db.close()

    print("\nComptes disponibles :")
    for account in DEFAULT_ACCOUNTS:
        print(f"- {account['username']} / {account['password']} ({account['role']})")

    print("\nTu peux maintenant lancer l'API avec :")
    print("python -m uvicorn main:app --reload\n")


if __name__ == "__main__":
    main()
