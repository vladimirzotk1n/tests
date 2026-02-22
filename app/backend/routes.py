from collections import defaultdict

from fastapi import APIRouter, Depends, HTTPException, Response

from app.adapters.llm.llm_adapter import LLMAdapter
from app.adapters.minio.minio_lecture_adapter import LectureMinioAdapter
from app.backend.deps import get_llm, get_minio_adapter
from app.config import settings
from app.core.entities.lecture import Lecture

LECTURES_FOLDER = settings.lectures_folder

router = APIRouter()


@router.get("/lectures")
async def get_lectures_structure(
    minio_adapter: LectureMinioAdapter = Depends(get_minio_adapter),
) -> dict[str, list[str]]:
    """
    Пример:
    {
        "Глава 1": ["intro.md", "setup.md"],
        "Глава 2": ["advanced.md"]
    }
    """
    return await minio_adapter.get_structure()


@router.get("/lectures/{chapter}/{name}")
async def get_lecture(
    chapter: str,
    name: str,
    minio_adapter: LectureMinioAdapter = Depends(get_minio_adapter),
) -> None:
    lecture = await minio_adapter.get_lecture(
        Lecture(chapter=chapter, name=name), mode="md"
    )
    return Response(content=lecture, media_type="text/markdown; charset=utf-8")


@router.get("/lectures/{chapter}/{name}/test")
async def get_test(
    chapter: str,
    name: str,
    llm: LLMAdapter = Depends(get_llm),
):
    return await llm.get_survey(Lecture(chapter=chapter, name=name))


@router.get("/health")
def health_check():
    return {"status": "ok"}
