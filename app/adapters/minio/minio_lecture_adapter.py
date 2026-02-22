"""
Структура S3 - для каждой лекции:
chapter/lecture_name/lecture_name.json
chapter/lecture_name/lecture_name.md
"""

import asyncio
import json
from collections import defaultdict
from io import BytesIO

from app.adapters.minio.minio_storage import MinioStorage
from app.adapters.use_cases.markdown_handler_adapter import MarkdownHandlerAdapter
from app.config import settings
from app.core.entities.lecture import Lecture
from app.core.repositories.lecture_repository import LectureRepository


class LectureMinioAdapter(LectureRepository):
    def __init__(self, storage: MinioStorage):
        self.bucket_name = storage.bucket_name
        self.client = storage.client
        self.md_handler = MarkdownHandlerAdapter()

    def _object_exists(self, object_name: str) -> bool:
        try:
            self.client.stat_object(self.bucket_name, object_name)
            return True
        except Exception:
            return False

    def save_lecture(self, lecture: Lecture) -> str | None:
        base_path = f"{lecture.chapter}/{lecture.name}"
        json_object_name = f"{base_path}/{lecture.name}.json"
        md_object_name = f"{base_path}/{lecture.name}.md"

        if self._object_exists(json_object_name):
            print(f"Lecture {lecture.name} already chunked.")
            return None

        lecture_md_path = settings.lectures_folder / f"{base_path}.md"
        with open(lecture_md_path, "rb") as f:
            self.client.put_object(
                bucket_name=self.bucket_name,
                object_name=md_object_name,
                data=f,
                length=lecture_md_path.stat().st_size,
                content_type="text/markdown",
            )

        lecture_dict = self.md_handler.chunk(lecture_md_path)
        lecture_json = json.dumps(lecture_dict, ensure_ascii=False, indent=2).encode(
            "utf-8"
        )

        data = BytesIO(lecture_json)
        data_length = len(lecture_json)

        self.client.put_object(
            bucket_name=self.bucket_name,
            object_name=json_object_name,
            data=data,
            length=data_length,
            content_type="application/json",
        )

    def _get_lecture_sync(self, object_name):
        response = None
        try:
            response = self.client.get_object(
                bucket_name=self.bucket_name,
                object_name=object_name,
            )
            return response.read().decode("utf-8")
        finally:
            if response is not None:
                response.close()
                response.release_conn()

    async def get_lecture(self, lecture: Lecture, mode="json"):
        base_path = f"{lecture.chapter}/{lecture.name}"
        object_name = f"{base_path}/{lecture.name}.{mode}"

        data = await asyncio.to_thread(self._get_lecture_sync, object_name)

        if mode == "json":
            return json.loads(data)
        elif mode == "md":
            return data

    def delete_lecture(self, lecture: Lecture): 
        base_path = f"{lecture.chapter}/{lecture.name}"
        json_object_name = f"{base_path}/{lecture.name}.json"
        md_object_name = f"{base_path}/{lecture.name}.md"

        if not self._object_exists(json_object_name):
            print(f"Lecture {lecture.name} is not exists")
            return None

        self.client.remove_object(self.bucket_name, json_object_name)
        self.client.remove_object(self.bucket_name, md_object_name)

    def _get_structure_sync(self) -> dict[str, list[str]]:
        chapters = defaultdict(list)
        objects_list = self.client.list_objects(self.bucket_name, recursive=True)
        for object in objects_list:
            object_str = object.object_name
            if "/" in object_str:
                folder, file = object_str.split("/")[:2]
                if object_str.split(".")[-1] == "md":
                    chapters[folder].append(file)

        return chapters

    async def get_structure(self) -> dict[str, list[str]]:
        return await asyncio.to_thread(self._get_structure_sync)
