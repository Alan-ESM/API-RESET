from __future__ import annotations

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models.enrollment import Enrollment
from models.student import Student


class StudentRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_paginated(
        self,
        *,
        page: int,
        page_size: int,
        search: str | None = None,
        email_filter: str | None = None,
    ) -> tuple[list[Student], int]:
        filters = []
        if search:
            search_term = f"%{search.strip()}%"
            filters.append(
                or_(
                    Student.first_name.ilike(search_term),
                    Student.last_name.ilike(search_term),
                    Student.student_code.ilike(search_term),
                    Student.email.ilike(search_term),
                )
            )
        if email_filter:
            filters.append(Student.email == email_filter)

        base_query = select(Student).where(*filters)
        total_query = select(func.count()).select_from(Student).where(*filters)
        paginated_query = (
            base_query
            .order_by(Student.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        students_result = await self.session.execute(paginated_query)
        total_result = await self.session.execute(total_query)
        return list(students_result.scalars().all()), int(total_result.scalar_one())

    async def get_by_id(self, student_id: int) -> Student | None:
        result = await self.session.execute(
            select(Student)
            .options(
                selectinload(Student.enrollments).selectinload(Enrollment.course),
                selectinload(Student.grades),
            )
            .where(Student.id == student_id)
        )
        return result.scalar_one_or_none()

    async def get_by_email(self, email: str) -> Student | None:
        result = await self.session.execute(select(Student).where(Student.email == email))
        return result.scalar_one_or_none()

    async def create(self, student: Student) -> Student:
        self.session.add(student)
        await self.session.flush()
        await self.session.refresh(student)
        return student

    async def delete(self, student: Student) -> None:
        await self.session.delete(student)
