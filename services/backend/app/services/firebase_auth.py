from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
import json
from pathlib import Path
from typing import Any
import firebase_admin
from firebase_admin import auth, credentials
from app.core.config import settings

_initialized = False


@dataclass
class FirebaseIdentity:
    uid: str
    email: str
    name: str


def initialize_firebase() -> None:
    global _initialized
    if _initialized:
        return
    if firebase_admin._apps:
        _initialized = True
        return

    credentials_path = settings.firebase_credentials_path
    if credentials_path and Path(credentials_path).exists():
        cred = credentials.Certificate(credentials_path)
        firebase_admin.initialize_app(cred, {"projectId": settings.firebase_project_id or None})
        _initialized = True


def _decode_insecure_dev_token(id_token: str) -> FirebaseIdentity:
    # dev token format: dev:uid:email:name
    parts = id_token.split(":", 3)
    if len(parts) < 4 or parts[0] != "dev":
        raise ValueError("Invalid dev token format")
    return FirebaseIdentity(uid=parts[1], email=parts[2], name=parts[3])


def verify_firebase_id_token(id_token: str) -> FirebaseIdentity:
    initialize_firebase()

    if settings.allow_insecure_dev_auth and id_token.startswith("dev:"):
        return _decode_insecure_dev_token(id_token)

    if not firebase_admin._apps:
        raise RuntimeError("Firebase Admin SDK is not configured")

    decoded: dict[str, Any] = auth.verify_id_token(id_token)
    email = str(decoded.get("email") or "")
    uid = str(decoded.get("uid") or "")
    name = str(decoded.get("name") or email.split("@")[0] or "")

    if not uid or not email:
        raise ValueError("Firebase token missing uid/email")

    return FirebaseIdentity(uid=uid, email=email, name=name)
