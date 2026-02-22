from abc import ABC, abstractmethod


class ILLM(ABC):
    @abstractmethod
    def get_survey(self):
        pass
