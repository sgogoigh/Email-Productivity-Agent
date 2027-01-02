"""F5 (custom prompts reach ingestion and drafts) and F12 (extraction failure handling).

Offline: mock mode with all keys blank, or a fake key with ``httpx.AsyncClient.post`` faked.
"""

import json
from pathlib import Path
from typing import Any, Iterator

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.services.email_agent import CUSTOM_RULES_HEADER

VIP_RULE = "Emails from maya.lin@fernhill.example categorized as VIP."


def _settings(tmp_path: Path, **overrides: Any) -> Settings:
    base = dict(
        database_path=str(tmp_path / "agent.db"),
        database_url="",
        log_file_path=str(tmp_path / "agent.log"),
        llm_provider="mock",
        llm_api_key="",
        gemini_api_key="",
        openai_api_key="",
        llm_allow_mock_fallback=True,
        rate_limit_per_minute=0,
    )
    base.update(overrides)
    return Settings(**base)


@pytest.fixture
def client(tmp_path: Path) -> Iterator[TestClient]:
    with TestClient(create_app(custom_settings=_settings(tmp_path))) as c:
        c.post("/api/inbox/load-mock")
        yield c


def _create_vip_rule(client: TestClient) -> None:
    resp = client.post(
        "/api/prompts",
        json={"key": "vip_rule", "name": "VIP Rule", "description": "", "template": VIP_RULE},
    )
    assert resp.status_code == 201


# ------------------------------------------------------------------ F5
def test_custom_prompt_changes_ingestion(client: TestClient) -> None:
    before = client.post("/api/inbox/process", json={"email_ids": ["email-002"]}).json()
    assert before["emails"][0]["category"] != "VIP"

    _create_vip_rule(client)
    after = client.post("/api/inbox/process", json={"email_ids": ["email-002"]}).json()
    assert after["emails"][0]["category"] == "VIP"
    assert CUSTOM_RULES_HEADER in after["prompts_used"]["categorization"]
    assert VIP_RULE in after["prompts_used"]["categorization"]
    assert VIP_RULE in after["prompts_used"]["action_item"]


def test_custom_prompt_reaches_draft_generation(client: TestClient) -> None:
    _create_vip_rule(client)
    draft = client.post("/api/drafts/generate", json={"email_id": "email-001"}).json()
    assert VIP_RULE in draft["metadata"]["prompt_used"]


def test_deleting_custom_prompt_restores_default_behaviour(client: TestClient) -> None:
    _create_vip_rule(client)
    assert client.delete("/api/prompts/vip_rule").status_code == 204
    proc = client.post("/api/inbox/process", json={"email_ids": ["email-002"]}).json()
    assert proc["emails"][0]["category"] != "VIP"
    assert CUSTOM_RULES_HEADER not in proc["prompts_used"]["categorization"]


def test_no_custom_prompts_keeps_default_templates(client: TestClient) -> None:
    stored = {p["key"]: p["template"] for p in client.get("/api/prompts").json()}
    proc = client.post("/api/inbox/process", json={"email_ids": ["email-001"]}).json()
    assert proc["prompts_used"]["categorization"] == stored["categorization"]
    assert proc["prompts_used"]["action_item"] == stored["action_item"]
    draft = client.post("/api/drafts/generate", json={"email_id": "email-001"}).json()
    assert draft["metadata"]["prompt_used"] == stored["auto_reply"]


# ------------------------------------------------------------------ F12
def _real_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, fail_stage: str) -> TestClient:
    async def fake_post(self, url, json=None, headers=None, **kwargs):  # noqa: A002
        system = json["messages"][0]["content"].lower()
        request = httpx.Request("POST", url)
        stage = "categorize" if "categorization assistant" in system else "extract_actions"
        if stage == fail_stage:
            return httpx.Response(500, text="upstream exploded", request=request)
        content = (
            {"category": "VIP", "urgency": "high", "reason": "Exec sender"}
            if stage == "categorize"
            else {"tasks": [{"task": "Reply", "deadline": "Today"}]}
        )
        return httpx.Response(
            200, json={"choices": [{"message": {"content": _dumps(content)}}]}, request=request
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    settings = _settings(
        tmp_path, llm_provider="openai", llm_api_key="fake-test-key-not-real", llm_allow_mock_fallback=False
    )
    return TestClient(create_app(custom_settings=settings))


def _dumps(obj: Any) -> str:
    return json.dumps(obj)


def test_extract_failure_keeps_new_category_and_logs_extract_actions(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    with _real_client(tmp_path, monkeypatch, fail_stage="extract_actions") as c:
        c.post("/api/inbox/load-mock")
        proc = c.post("/api/inbox/process", json={"email_ids": ["email-001"]}).json()
        assert proc["error_count"] == 1
        email = c.get("/api/inbox/emails/email-001").json()
        assert email["category"] == "VIP"
        assert email["urgency"] == "high"
        assert email["processing_error"] and "HTTP 500" in email["processing_error"]
        assert email["action_items"] == []
        logs = c.get("/api/observability/logs", params={"email_id": "email-001"}).json()
        errors = [l for l in logs if l["status"] == "error"]
        assert len(errors) == 1
        assert errors[0]["operation"] == "extract_actions"
        assert errors[0]["prompt_key"] == "action_item"
        assert any(l["operation"] == "categorize" and l["status"] == "success" for l in logs)


def test_categorize_failure_still_logs_categorize(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    with _real_client(tmp_path, monkeypatch, fail_stage="categorize") as c:
        c.post("/api/inbox/load-mock")
        proc = c.post("/api/inbox/process", json={"email_ids": ["email-001"]}).json()
        assert proc["error_count"] == 1
        email = c.get("/api/inbox/emails/email-001").json()
        assert email["category"] is None  # nothing new to keep
        logs = c.get("/api/observability/logs", params={"email_id": "email-001"}).json()
        assert [l["operation"] for l in logs] == ["categorize"]
        assert logs[0]["status"] == "error" and logs[0]["prompt_key"] == "categorization"


def test_process_with_no_emails_is_a_no_op(tmp_path: Path) -> None:
    with TestClient(create_app(custom_settings=_settings(tmp_path))) as c:
        proc = c.post("/api/inbox/process").json()
        assert proc["total_requested"] == 0 and proc["error_count"] == 0
