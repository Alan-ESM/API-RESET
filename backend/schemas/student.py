from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

from schemas.common import ORMModel, PaginationMeta
from schemas.course import CourseSummary
from schemas.grade import GradeResponse


class StudentCreate(BaseModel):
    first_name: str = Field(min_length=2, max_length=60)
    last_name: str = Field(min_length=2, max_length=60)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=30)
    level: str = Field(default="L1", min_length=2, max_length=40)
    address: str | None = Field(default=None, max_length=255)
    course_ids: list[int] = Field(default_factory=list)


class StudentUpdate(BaseModel):
    first_name: str | None = Field(default=None, min_length=2, max_length=60)
    last_name: str | None = Field(default=None, min_length=2, max_length=60)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=30)
    level: str | None = Field(default=None, min_length=2, max_length=40)
    address: str | None = Field(default=None, max_length=255)
    status: str | None = Field(default=None, min_length=3, max_length=20)


class StudentSummary(ORMModel):
    id: int
    student_code: str
    first_name: str
    last_name: str
    email: EmailStr
    level: str
    status: str
    created_at: datetime


class StudentDetail(StudentSummary):
    phone: str | None = None
    address: str | None = None
    courses: list[CourseSummary]
    grades: list[GradeResponse]
    average_grade: float | None = None


class StudentListResponse(BaseModel):
    data: list[StudentSummary]
    pagination: PaginationMeta
