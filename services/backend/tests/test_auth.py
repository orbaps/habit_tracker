from conftest import get_client


def test_firebase_auth_dev_token_success():
    client = get_client()
    response = client.post("/api/auth/firebase", json={"id_token": "dev:user-1:user1@forge.app:User One"})
    assert response.status_code == 200
    payload = response.json()
    assert payload["user"]["email"] == "user1@forge.app"
    assert payload["api_token"]


def test_firebase_auth_invalid_token_fails():
    client = get_client()
    response = client.post("/api/auth/firebase", json={"id_token": "invalid-token"})
    assert response.status_code == 401
