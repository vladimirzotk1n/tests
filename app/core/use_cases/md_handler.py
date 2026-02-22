from abc import ABC, abstractmethod
from pathlib import Path


class IMarkdownHandler(ABC):
    @abstractmethod
    def chunk(self, file: Path) -> dict[str, str]:
        pass
