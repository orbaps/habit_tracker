from conftest import get_client, get_auth_headers


def test_habit_checkin_increments_streak():
    client = get_client()
    headers = get_auth_headers(client)

    create = client.post(
        "/api/habits",
        json={"name": "Deep Work", "description": "", "cadence": "daily", "reminder_time": "09:00", "reminder_duration_minutes": 45},
        headers=headers,
    )
    assert create.status_code == 200
    habit_id = create.json()["id"]

    check_in = client.post(f"/api/habits/{habit_id}/check-in", json={"note": "done"}, headers=headers)
    assert check_in.status_code == 200
    assert check_in.json()["streak"] == 1
