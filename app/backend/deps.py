from fastapi import Request


def get_minio_adapter(request: Request):
    return request.app.state.minio_adapter


def get_llm(request: Request):
    return request.app.state.llm
