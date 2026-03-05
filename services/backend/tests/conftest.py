import os
import sys
from pathlib import Path

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_forge.db")
os.environ.setdefault("ALLOW_INSECURE_DEV_AUTH", "true")
os.environ.setdefault("AUTO_CREATE_TABLES", "true")

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from fastapi.testclient import TestClient

from app.main import create_app
from app.core.database import Base, engine

app = create_app()


def _reset_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


def get_client():
    _reset_db()
    return TestClient(app)


def get_auth_headers(client: TestClient):
    response = client.post("/api/auth/firebase", json={"id_token": "dev:test-user:test@forge.app:Test User"})
    assert response.status_code == 200, response.text
    token = response.json()["api_token"]
    return {"Authorization": f"Bearer {token}"}
