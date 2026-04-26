from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class Grade(Base):
    __tablename__ = "grades"
    __table_args__ = (
        Index("ix_grades_student_id", "student_id"),
        Index("ix_grades_course_id", "course_id"),
        Index("ix_grades_created_by", "created_by"),
        Index("ix_grades_created_at", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id", ondelete="CASCADE"), nullable=False)
    created_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    value: Mapped[float] = mapped_column(Float, nullable=False)
    semester: Mapped[str] = mapped_column(String(30), nullable=False, default="Semester 1")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    student = relationship("Student", back_populates="grades")
    course = relationship("Course", back_populates="grades")
    created_by_user = relationship("User", back_populates="grades_created")
