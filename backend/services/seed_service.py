from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from models.course import Course
from models.enrollment import Enrollment
from models.student import Student
from repositories.course_repository import CourseRepository
from repositories.student_repository import StudentRepository
from services.auth_service import AuthService


class SeedService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.auth_service = AuthService(session)
        self.student_repository = StudentRepository(session)
        self.course_repository = CourseRepository(session)

    async def seed_default_data(self) -> None:
        teacher = await self.auth_service.ensure_user(
            full_name="Grace Teacher",
            email="teacher@school.com",
            password="teacher123",
            role="teacher",
        )
        await self.auth_service.ensure_user(
            full_name="System Admin",
            email="admin@school.com",
            password="admin123",
            role="admin",
        )
        await self.auth_service.ensure_user(
            full_name="Sample Student",
            email="student@school.com",
            password="student123",
            role="student",
        )

        courses = await self.course_repository.list_all()
        if not courses:
            courses = [
                await self.course_repository.create(
                    Course(
                        code="ALG101",
                        name="Algorithms",
                        description="Bases des algorithmes",
                        credits=4,
                        teacher_id=teacher.id,
                    )
                ),
                await self.course_repository.create(
                    Course(
                        code="API202",
                        name="REST API Design",
                        description="Conception d APIs performantes",
                        credits=3,
                        teacher_id=teacher.id,
                    )
                ),
                await self.course_repository.create(
                    Course(
                        code="MOB305",
                        name="Mobile Studio",
                        description="Expo et React Native",
                        credits=3,
                        teacher_id=teacher.id,
                    )
                ),
            ]

        student = await self.student_repository.get_by_email("student@school.com")
        if not student:
            student = await self.student_repository.create(
                Student(
                    student_code="STD-SC1001",
                    first_name="Jordan",
                    last_name="Student",
                    email="student@school.com",
                    phone="+237600000000",
                    level="L2",
                    address="Campus central",
                )
            )
            for course in courses:
                self.session.add(Enrollment(student_id=student.id, course_id=course.id))
            await self.session.flush()
