from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from schemas.common import ORMModel


class GradeCreate(BaseModel):
    student_id: int
    course_id: int
    value: float = Field(ge=0, le=100)
    semester: str = Field(default="Semester 1", min_length=2, max_length=30)


class GradeResponse(ORMModel):
    id: int
    student_id: int
    course_id: int
    value: float
    semester: str
    created_at: datetime
