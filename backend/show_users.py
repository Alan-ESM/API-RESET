from __future__ import annotations

import asyncio

from sqlalchemy import select

from database import AsyncSessionFactory
from models.user import User


async def main() -> None:
    async with AsyncSessionFactory() as session:
        result = await session.execute(select(User).order_by(User.role.asc(), User.email.asc()))
        users = result.scalars().all()
        for user in users:
            print(f"{user.id} | {user.role:<8} | {user.email:<24} | active={user.is_active}")


if __name__ == "__main__":
    asyncio.run(main())
