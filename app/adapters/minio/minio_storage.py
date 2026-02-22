from app.config import settings
from minio import Minio
from minio.deleteobjects import DeleteObject


class MinioStorage:
    def __init__(self):
        self.client = self.connect()
        self.bucket_name = settings.s3_bucket
        if not self.client.bucket_exists(bucket_name=self.bucket_name):
            self.client.make_bucket(self.bucket_name)

    @staticmethod
    def connect():
        client = Minio(
            endpoint=settings.s3_host,
            access_key=settings.minio_root_user,
            secret_key=settings.minio_root_password,
            secure=False,
        )
        return client

    def delete_bucket(self):
        try:
            delete_objects: list[DeleteObject] = []
            objects = self.client.list_objects(self.bucket_name, recursive=True)
            for obj in objects:
                delete_objects.append(DeleteObject(obj.object_name))
            if delete_objects:
                errors = self.client.remove_objects(self.bucket_name, delete_objects)
                for error in errors:
                    print(f"Ошибка при удалении {error.object_name}: {error}")
        except Exception as e:
            print(f"Ошибка при очистке бакета: {e}")

        self.client.remove_bucket(self.bucket_name)
