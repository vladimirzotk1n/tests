from app.adapters.minio.minio_lecture_adapter import LectureMinioAdapter
from app.adapters.minio.minio_storage import MinioStorage
from app.config import settings
from app.core.entities.lecture import Lecture


def init_minio() -> MinioStorage:
    storage = MinioStorage()
    lecture_minio = LectureMinioAdapter(storage)
    lectures_folder = settings.lectures_folder

    md_files = sorted(lectures_folder.rglob("*.md"))
    for file in md_files:
        chapter, name = file.parent.name, file.stem
        lecture_minio.save_lecture(Lecture(chapter=chapter, name=name))

    return storage
