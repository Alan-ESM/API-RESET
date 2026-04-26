from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from cache import TTLCache
from database import get_db
from dependencies import get_current_user, require_roles
from models.user import User
from schemas.course import CourseSummary
from schemas.student import StudentCreate, StudentDetail, StudentListResponse, StudentUpdate
from services.student_service import StudentService

router = APIRouter()
students_cache = TTLCache(ttl_seconds=20)


@router.get("", response_model=StudentListResponse, summary="Lister les etudiants")
async def list_students(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    search: str | None = Query(default=None, max_length=60),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StudentListResponse:
    return await StudentService(db, cache=students_cache).list_students(
        current_user=current_user,
        page=page,
        page_size=page_size,
        search=search,
    )


@router.post("", response_model=StudentDetail, status_code=status.HTTP_201_CREATED, summary="Creer un etudiant")
async def create_student(
    payload: StudentCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_roles("admin", "teacher")),
) -> StudentDetail:
    return await StudentService(db, cache=students_cache).create_student(payload)


@router.get("/courses", response_model=list[CourseSummary], summary="Lister les cours")
async def list_courses(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[CourseSummary]:
    return await StudentService(db, cache=students_cache).list_courses()


@router.get("/{student_id}", response_model=StudentDetail, summary="Detail d'un etudiant")
async def get_student(
    student_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StudentDetail:
    return await StudentService(db, cache=students_cache).get_student(student_id, current_user)


@router.put("/{student_id}", response_model=StudentDetail, summary="Mettre a jour un etudiant")
async def update_student(
    student_id: int,
    payload: StudentUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_roles("admin", "teacher")),
) -> StudentDetail:
    return await StudentService(db, cache=students_cache).update_student(student_id, payload)


@router.delete("/{student_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Supprimer un etudiant")
async def delete_student(
    student_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_roles("admin")),
) -> Response:
    await StudentService(db, cache=students_cache).delete_student(student_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
