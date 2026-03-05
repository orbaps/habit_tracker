from conftest import get_client, get_auth_headers


def test_support_fallback_without_question_match():
    client = get_client()
    response = client.post('/api/support/ask', json={'question': 'nonexistent xyz random query'})
    assert response.status_code == 200
    payload = response.json()
    assert 'answer' in payload
    assert 'citations' in payload


def test_support_ingest_and_documents_list():
    client = get_client()
    headers = get_auth_headers(client)

    ingest = client.post(
        "/api/support/ingest",
        json={
            "source": "faq.md",
            "title": "FAQ",
            "content": "Forge syncs habits to Google Calendar and posts Slack recaps daily.",
        },
        headers=headers,
    )
    assert ingest.status_code == 200, ingest.text
    assert ingest.json()["chunk_count"] >= 1

    docs = client.get("/api/support/documents", headers=headers)
    assert docs.status_code == 200
    assert any(item["source"] == "faq.md" for item in docs.json())
