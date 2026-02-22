import random

from langchain_core.output_parsers import JsonOutputParser
from langchain_mistralai import ChatMistralAI

from app.adapters.minio.minio_lecture_adapter import LectureMinioAdapter
from app.adapters.minio.minio_storage import MinioStorage
from app.config import settings
from app.core.entities.lecture import Lecture
from app.core.entities.testing_response import Survey, SurveyQuestion
from app.core.use_cases.llm import ILLM
from app.core.use_cases.prompts import SURVEY_PROMPT


class LLMAdapter(ILLM):
    def __init__(self, storage: MinioStorage):
        self.model = ChatMistralAI(
            model=settings.mistral_model, api_key=settings.mistral_api_key
        )
        self.storage = storage
        self.adapter = LectureMinioAdapter(storage)

        self.json_parser = JsonOutputParser(pydantic_object=SurveyQuestion)

    async def get_survey(self, lecture: Lecture) -> Survey:
        chunks = await self.adapter.get_lecture(lecture=lecture)
        all_tests = []

        structured_model = self.model.with_structured_output(Survey, method="json_mode")

        for _, text in chunks.items():
            chunk_prompt = SURVEY_PROMPT.substitute(
                num_questions=settings.num_questions, chunk=text
            )
            input = [("human", chunk_prompt)]

            output = await structured_model.ainvoke(input)
            print(f"\n\n{output}\n\n")
            if isinstance(output, Survey):
                all_tests.extend(output.tests)
            else:
                print(f"[LLMAdapter] Некорректный формат от LLM: {output}")

        random.shuffle(all_tests)
        return Survey(tests=all_tests)
