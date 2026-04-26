from __future__ import annotations

from math import ceil
from statistics import mean

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from cache import TTLCache
from models.enrollment import Enrollment
from models.student import Student
from models.user import User
from repositories.course_repository import CourseRepository
from repositories.grade_repository import GradeRepository
from repositories.student_repository import StudentRepository
from schemas.common import PaginationMeta
from schemas.student import StudentCreate, StudentDetail, StudentListResponse, StudentUpdate


class StudentService:
    def __init__(self, session: AsyncSession, cache: TTLCache | None = None) -> None:
        self.session = session
        self.student_repository = StudentRepository(session)
        self.course_repository = CourseRepository(session)
        self.grade_repository = GradeRepository(session)
        self.cache = cache

    async def list_students(
        self,
        *,
        current_user: User,
        page: int,
        page_size: int,
        search: str | None,
    ) -> StudentListResponse:
        cache_key = f"students:{current_user.role}:{current_user.email}:{page}:{page_size}:{search or ''}"
        if self.cache:
            cached = await self.cache.get(cache_key)
            if cached:
                return cached

        email_filter = current_user.email if current_user.role == "student" else None
        students, total_items = await self.student_repository.list_paginated(
            page=page,
            page_size=page_size,
            search=search,
            email_filter=email_filter,
        )
        response = StudentListResponse(
            data=students,
            pagination=PaginationMeta(
                page=page,
                page_size=page_size,
                total_items=total_items,
                total_pages=max(1, ceil(total_items / page_size)) if total_items else 1,
            ),
        )
        if self.cache:
            await self.cache.set(cache_key, response)
        return response

    async def get_student(self, student_id: int, current_user: User) -> StudentDetail:
        student = await self.student_repository.get_by_id(student_id)
        if not student:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Etudiant introuvable.")
        if current_user.role == "student" and current_user.email != student.email:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acces refuse.")
        return self._build_detail(student)

    async def create_student(self, payload: StudentCreate) -> StudentDetail:
        existing = await self.student_repository.get_by_email(payload.email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Un etudiant existe deja avec cet email.",
            )

        student = Student(
            student_code=self._generate_student_code(payload.first_name, payload.last_name),
            first_name=payload.first_name,
            last_name=payload.last_name,
            email=payload.email,
            phone=payload.phone,
            level=payload.level,
            address=payload.address,
        )
        created = await self.student_repository.create(student)

        courses = await self.course_repository.get_many_by_ids(payload.course_ids)
        for course in courses:
            self.session.add(Enrollment(student_id=created.id, course_id=course.id))
        await self.session.flush()

        refreshed = await self.student_repository.get_by_id(created.id)
        if self.cache:
            await self.cache.invalidate("students:")
        return self._build_detail(refreshed or created)

    async def update_student(self, student_id: int, payload: StudentUpdate) -> StudentDetail:
        student = await self.student_repository.get_by_id(student_id)
        if not student:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Etudiant introuvable.")

        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(student, field, value)

        await self.session.flush()
        await self.session.refresh(student)
        refreshed = await self.student_repository.get_by_id(student.id)
        if self.cache:
            await self.cache.invalidate("students:")
        return self._build_detail(refreshed or student)

    async def delete_student(self, student_id: int) -> None:
        student = await self.student_repository.get_by_id(student_id)
        if not student:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Etudiant introuvable.")
        await self.student_repository.delete(student)
        if self.cache:
            await self.cache.invalidate("students:")

    async def list_courses(self) -> list:
        return await self.course_repository.list_all()

    def _generate_student_code(self, first_name: str, last_name: str) -> str:
        base = f"{first_name[:1]}{last_name[:2]}".upper()
        seed = sum(ord(char) for char in f"{first_name}{last_name}") % 9000 + 1000
        return f"STD-{base}{seed}"

    def _build_detail(self, student: Student) -> StudentDetail:
        courses = [enrollment.course for enrollment in student.enrollments]
        grades = sorted(student.grades, key=lambda item: item.created_at, reverse=True)
        average_grade = round(mean([grade.value for grade in grades]), 2) if grades else None
        return StudentDetail(
            id=student.id,
            student_code=student.student_code,
            first_name=student.first_name,
            last_name=student.last_name,
            email=student.email,
            phone=student.phone,
            level=student.level,
            address=student.address,
            status=student.status,
            created_at=student.created_at,
            courses=courses,
            grades=grades,
            average_grade=average_grade,
        )
