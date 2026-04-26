from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models.course import Course


class CourseRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_all(self) -> list[Course]:
        result = await self.session.execute(select(Course).order_by(Course.name.asc()))
        return list(result.scalars().all())

    async def get_by_id(self, course_id: int) -> Course | None:
        result = await self.session.execute(select(Course).where(Course.id == course_id))
        return result.scalar_one_or_none()

    async def get_many_by_ids(self, course_ids: list[int]) -> list[Course]:
        if not course_ids:
            return []
        result = await self.session.execute(select(Course).where(Course.id.in_(course_ids)))
        return list(result.scalars().all())

    async def create(self, course: Course) -> Course:
        self.session.add(course)
        await self.session.flush()
        await self.session.refresh(course)
        return course
