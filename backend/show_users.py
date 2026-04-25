import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from config import SessionLocal, get_safe_database_url
from models.user import User


def main() -> None:
    print(f"Base active: {get_safe_database_url()}")

    db = SessionLocal()
    try:
        users = db.query(User).order_by(User.id.desc()).all()
        print(f"Utilisateurs trouves: {len(users)}")
        for user in users:
            created_at = user.created_at.isoformat() if user.created_at else "n/a"
            print(f"- #{user.id} | {user.username} | {user.email} | {user.role} | cree le {created_at}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
