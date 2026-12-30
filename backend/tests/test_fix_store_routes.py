"""F7 (reload keeps draft links), F9a (duplicate prompt key -> 409), N1 (health degraded).

Offline: mock mode with all three API keys blank.
"""

from pathlib import Path
from typing import Iterator

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture
def client(tmp_path: Path) -> Iterator[TestClient]:
    settings = Settings(
        database_path=str(tmp_path / "store.db"),
        database_url="",
        log_file_path=str(tmp_path / "store.log"),
        llm_provider="mock",
        llm_api_key="",
        gemini_api_key="",
        openai_api_key="",
        llm_allow_mock_fallback=True,
    )
    with TestClient(create_app(custom_settings=settings), raise_server_exceptions=False) as c:
        yield c


def _draft_for(client: TestClient, email_id: str) -> str:
    resp = client.post("/api/drafts/generate", json={"email_id": email_id})
    assert resp.status_code == 201
    return resp.json()["id"]


def _draft(client: TestClient, draft_id: str) -> dict:
    return next(d for d in client.get("/api/drafts").json() if d["id"] == draft_id)


# ------------------------------------------------------------------ F7
def test_reload_mock_keeps_draft_links(client: TestClient) -> None:
    client.post("/api/inbox/load-mock")
    client.post("/api/inbox/process")
    draft_id = _draft_for(client, "email-002")

    reload_resp = client.post("/api/inbox/load-mock")
    assert reload_resp.status_code == 200 and reload_resp.json()["loaded_count"] == 16

    assert _draft(client, draft_id)["email_id"] == "email-002"
    detail = client.get("/api/inbox/emails/email-002").json()
    assert [d["id"] for d in detail["drafts"]] == [draft_id]
    # "Reset" semantics unchanged: processing results are cleared.
    assert detail["category"] is None and detail["action_items"] == []


def test_replace_upload_of_same_email_keeps_draft_link(client: TestClient) -> None:
    client.post("/api/inbox/load-mock")
    draft_id = _draft_for(client, "email-002")
    original = client.get("/api/inbox/emails/email-002").json()
    payload = {k: original[k] for k in ("id", "thread_id", "sender", "sender_email", "subject", "body", "timestamp")}
    assert client.post("/api/inbox/upload?replace=true", json=[payload]).status_code == 200
    assert _draft(client, draft_id)["email_id"] == "email-002"
    assert [e["id"] for e in client.get("/api/inbox/emails").json()] == ["email-002"]


def test_replace_upload_still_unlinks_removed_emails(client: TestClient) -> None:
    client.post("/api/inbox/load-mock")
    draft_id = _draft_for(client, "email-002")
    resp = client.post(
        "/api/inbox/upload?replace=true",
        json=[{"id": "custom-1", "sender": "A", "sender_email": "a@x.io", "subject": "s", "body": "b",
               "timestamp": "2026-11-15T12:00:00Z"}],
    )
    assert resp.status_code == 200
    assert [e["id"] for e in client.get("/api/inbox/emails").json()] == ["custom-1"]
    assert _draft(client, draft_id)["email_id"] is None  # FK still nulls genuinely removed emails


def test_replace_upload_with_empty_list_clears_inbox(client: TestClient) -> None:
    client.post("/api/inbox/load-mock")
    assert client.post("/api/inbox/upload?replace=true", json=[]).status_code == 200
    assert client.get("/api/inbox/emails").json() == []


def test_non_replace_upload_keeps_existing_emails(client: TestClient) -> None:
    client.post("/api/inbox/load-mock")
    client.post(
        "/api/inbox/upload",
        json=[{"id": "custom-2", "sender": "B", "sender_email": "b@x.io", "subject": "s", "body": "b",
               "timestamp": "2026-11-15T12:00:00Z"}],
    )
    assert len(client.get("/api/inbox/emails").json()) == 17


# ------------------------------------------------------------------ F9a
def test_duplicate_prompt_key_returns_409(client: TestClient) -> None:
    body = {"key": "tone_guide", "name": "Tone", "description": "", "template": "Be brief."}
    assert client.post("/api/prompts", json=body).status_code == 201
    dup = client.post("/api/prompts", json=body)
    assert dup.status_code == 409
    assert "already exists" in dup.json()["detail"]


def test_duplicate_of_default_prompt_key_returns_409(client: TestClient) -> None:
    body = {"key": "categorization", "name": "Duplicate", "description": "", "template": "Duplicate template"}
    assert client.post("/api/prompts", json=body).status_code == 409


# ------------------------------------------------------------------ N1
def test_health_reports_degraded_when_db_fails(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    store = client.app.state.store

    def broken_counts():
        raise RuntimeError("database unavailable")

    monkeypatch.setattr(store, "get_counts", broken_counts)
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "degraded"
    assert body["db_status"] == "error"
    assert body["email_count"] == 0


def test_health_reports_degraded_when_table_is_missing(client: TestClient) -> None:
    from sqlalchemy import text

    with client.app.state.engine.begin() as conn:
        conn.execute(text("DROP TABLE llm_execution_logs"))
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "degraded"


def test_health_ok_when_db_healthy(client: TestClient) -> None:
    body = client.get("/api/health").json()
    assert body["status"] == "ok" and body["db_status"] == "connected"
