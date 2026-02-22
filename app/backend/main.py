from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.adapters.llm.llm_adapter import LLMAdapter
from app.adapters.minio.init_minio import init_minio
from app.adapters.minio.minio_lecture_adapter import LectureMinioAdapter
from app.backend.routes import router


@asynccontextmanager
async def lifespan(app: FastAPI):
    minio_storage = init_minio()
    minio_adapter = LectureMinioAdapter(minio_storage)
    llm = LLMAdapter(storage=minio_storage)

    app.state.minio_adapter = minio_adapter
    app.state.llm = llm

    yield

    minio_storage.delete_bucket()
    del minio_storage
    del llm
    del minio_adapter


app = FastAPI(
    title="Course AI-fy", description="AI assistant for your course", lifespan=lifespan
)

origins = [
    "http://frontend:9080"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
