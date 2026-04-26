from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models.grade import Grade


class GradeRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(self, grade: Grade) -> Grade:
        self.session.add(grade)
        await self.session.flush()
        await self.session.refresh(grade)
        return grade

    async def list_for_student(self, student_id: int) -> list[Grade]:
        result = await self.session.execute(
            select(Grade).where(Grade.student_id == student_id).order_by(Grade.created_at.desc())
        )
        return list(result.scalars().all())
