from conftest import get_client, get_auth_headers


def test_google_refresh_without_connection_returns_false():
    client = get_client()
    headers = get_auth_headers(client)
    response = client.post("/api/auth/google/refresh", headers=headers)
    assert response.status_code == 200
    payload = response.json()
    assert payload["ok"] is False
    assert payload["google_calendar_connected"] is False

