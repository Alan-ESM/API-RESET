from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from cache import TTLCache
from models.grade import Grade
from models.user import User
from repositories.course_repository import CourseRepository
from repositories.grade_repository import GradeRepository
from repositories.student_repository import StudentRepository
from schemas.grade import GradeCreate, GradeResponse


class GradeService:
    def __init__(self, session: AsyncSession, cache: TTLCache | None = None) -> None:
        self.student_repository = StudentRepository(session)
        self.course_repository = CourseRepository(session)
        self.grade_repository = GradeRepository(session)
        self.cache = cache

    async def create_grade(self, payload: GradeCreate, current_user: User) -> GradeResponse:
        student = await self.student_repository.get_by_id(payload.student_id)
        if not student:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Etudiant introuvable.")

        course = await self.course_repository.get_by_id(payload.course_id)
        if not course:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cours introuvable.")

        grade = Grade(
            student_id=payload.student_id,
            course_id=payload.course_id,
            created_by=current_user.id,
            value=payload.value,
            semester=payload.semester,
        )
        created = await self.grade_repository.create(grade)
        if self.cache:
            await self.cache.invalidate("students:")
        return GradeResponse.model_validate(created)
