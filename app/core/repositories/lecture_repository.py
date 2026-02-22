from abc import ABC, abstractmethod

from app.core.entities.lecture import Lecture


class LectureRepository(ABC):
    @abstractmethod
    def save_lecture(self, lecture: Lecture) -> str:
        pass

    @abstractmethod
    def get_lecture(self, lecture):
        pass

    @abstractmethod
    def delete_lecture(self, lecture):
        pass
