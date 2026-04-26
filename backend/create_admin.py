from __future__ import annotations

import asyncio

from database import AsyncSessionFactory
from services.seed_service import SeedService


async def main() -> None:
    async with AsyncSessionFactory() as session:
        await SeedService(session).seed_default_data()
        await session.commit()
    print("Comptes verifies: admin@school.com, teacher@school.com, student@school.com")


if __name__ == "__main__":
    asyncio.run(main())
