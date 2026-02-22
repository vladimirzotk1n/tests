from pydantic import BaseModel


class Lecture(BaseModel):
    chapter: str
    name: str
