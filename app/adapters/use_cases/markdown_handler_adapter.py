from pathlib import Path

from langchain_text_splitters import (
    MarkdownHeaderTextSplitter,
    RecursiveCharacterTextSplitter,
)

from app.config import settings
from app.core.use_cases.md_handler import IMarkdownHandler

MD_HEADERS_TO_SPLIT = [
    ("#", "Header 1"),
    ("##", "Header 2"),
    ("###", "Header 3"),
]


class MarkdownHandlerAdapter(IMarkdownHandler):
    def chunk(self, file: Path) -> dict[str, str]: 
        with open(file, "r") as f:
            text = f.read()

        markdown_splitter = MarkdownHeaderTextSplitter(
            headers_to_split_on=MD_HEADERS_TO_SPLIT, strip_headers=False
        )
        md_header_splits = markdown_splitter.split_text(text)

        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=settings.max_chunk_size, chunk_overlap=settings.chunk_overlap
        )

        splits = text_splitter.split_documents(md_header_splits)

        chunks = [doc.page_content for doc in splits]
        chunks_dict = {f"chunk_{i}": chunks[i] for i in range(len(chunks))}
        return chunks_dict
