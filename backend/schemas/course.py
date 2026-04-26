from __future__ import annotations

from schemas.common import ORMModel


class CourseSummary(ORMModel):
    id: int
    code: str
    name: str
    credits: int
