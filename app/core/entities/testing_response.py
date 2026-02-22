from typing import Literal

from pydantic import BaseModel, Field


class SurveyQuestion(BaseModel):
    question: str = Field(description="Текст вопроса")
    options: list[str] = Field(
        description="Варианты ответа, каждый начинается с 'A)', 'B)', 'C)', 'D)'",
    )
    correct_answer: Literal["A", "B", "C", "D"] = Field(
        description="Правильный ответ: A, B, C или D"
    )


class Survey(BaseModel):
    tests: list[SurveyQuestion]
