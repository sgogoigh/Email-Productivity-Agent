"""F4 + N2: API token, per-client rate limit, daily LLM budget, CORS without wildcard, failure logging.

Offline: every app is built with all three API keys blank and llm_provider="mock".
"""

import logging
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable, Iterator

import pytest
from fastapi.testclient import TestClient

from app import guards
from app.config import Settings
from app.logging_config import request_id_ctx
from app.main import create_app
from app.repositories.store import utc_now_iso

CHAT = {"scope": "inbox", "query": "Show me all urgent emails"}


def _settings(tmp_path: Path, **overrides: Any) -> Settings:
    base = dict(
        database_path=str(tmp_path / "sec.db"),
        database_url="",
        log_file_path=str(tmp_path / "sec.log"),
        llm_provider="mock",
        llm_api_key="",
        gemini_api_key="",
        openai_api_key="",
        llm_allow_mock_fallback=True,
    )
    base.update(overrides)
    return Settings(**base)


@pytest.fixture
def make_client(tmp_path: Path) -> Iterator[Callable[..., TestClient]]:
    opened = []

    def _make(**overrides: Any) -> TestClient:
        app = create_app(custom_settings=_settings(tmp_path, **overrides))
        client = TestClient(app, raise_server_exceptions=False)
        client.__enter__()
        opened.append(client)
        return client

    yield _make
    for c in opened:
        c.__exit__(None, None, None)


def _seed_logs(client: TestClient, n: int, provider: str, started_at: str | None = None) -> None:
    store = client.app.state.store
    ts = started_at or utc_now_iso()
    for _ in range(n):
        store.record_llm_log(
            request_id=None, operation="chat", conversation_id=None, email_id=None,
            prompt_key=None, prompt_hash=None, provider=provider, model="m",
            started_at=ts, completed_at=ts, latency_ms=1.0, input_tokens=1,
            output_tokens=1, total_tokens=2, parse_valid=True, status="success",
        )


# ---------------------------------------------------------------- rate limit
def test_rate_limit_returns_429_after_limit(make_client) -> None:
    client = make_client(rate_limit_per_minute=3)
    codes = [client.post("/api/agent/chat", json=CHAT).status_code for _ in range(3)]
    assert codes == [200, 200, 200]
    blocked = client.post("/api/agent/chat", json=CHAT)
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) >= 1
    assert "X-Request-ID" in blocked.headers  # still passes through the logging middleware


def test_rate_limit_is_shared_across_llm_routes(make_client) -> None:
    client = make_client(rate_limit_per_minute=2)
    client.post("/api/inbox/load-mock")
    assert client.post("/api/inbox/process", json={"email_ids": ["email-001"]}).status_code == 200
    assert client.post("/api/drafts/generate", json={"email_id": "email-001"}).status_code == 201
    assert client.post("/api/agent/chat", json=CHAT).status_code == 429


def test_rate_limit_does_not_touch_get_routes(make_client) -> None:
    client = make_client(rate_limit_per_minute=1)
    assert all(client.get("/api/inbox/emails").status_code == 200 for _ in range(10))


def test_rate_limit_zero_disables(make_client) -> None:
    client = make_client(rate_limit_per_minute=0)
    assert all(client.post("/api/agent/chat", json=CHAT).status_code == 200 for _ in range(25))


def test_forwarded_for_uses_rightmost_entry_only_when_trusted(make_client) -> None:
    trusted = make_client(rate_limit_per_minute=1, trust_forwarded_for=True)
    h1 = {"X-Forwarded-For": "1.1.1.1, 203.0.113.7"}
    h2 = {"X-Forwarded-For": "9.9.9.9, 203.0.113.7"}  # spoofed left part, same real client
    h3 = {"X-Forwarded-For": "203.0.113.8"}
    assert trusted.post("/api/agent/chat", json=CHAT, headers=h1).status_code == 200
    assert trusted.post("/api/agent/chat", json=CHAT, headers=h2).status_code == 429
    assert trusted.post("/api/agent/chat", json=CHAT, headers=h3).status_code == 200


def test_forwarded_for_ignored_when_not_trusted(make_client) -> None:
    client = make_client(rate_limit_per_minute=1)
    assert client.post("/api/agent/chat", json=CHAT, headers={"X-Forwarded-For": "1.1.1.1"}).status_code == 200
    assert client.post("/api/agent/chat", json=CHAT, headers={"X-Forwarded-For": "2.2.2.2"}).status_code == 429


def test_sliding_window_boundaries() -> None:
    limiter = guards.SlidingWindowRateLimiter(limit=2, window_seconds=60)
    assert limiter.hit("a", now=0.0) is None
    assert limiter.hit("a", now=10.0) is None
    assert limiter.hit("a", now=20.0) == 40  # oldest hit (t=0) frees at t=60
    assert limiter.hit("b", now=20.0) is None  # other clients unaffected
    assert limiter.hit("a", now=60.5) is None  # t=0 slid out of the window


def test_rate_limiter_memory_is_bounded(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(guards, "MAX_TRACKED_CLIENTS", 50)
    limiter = guards.SlidingWindowRateLimiter(limit=5, window_seconds=60)
    for i in range(500):
        limiter.hit(f"ip-{i}", now=float(i))
    assert len(limiter._hits) <= 50


# ---------------------------------------------------------------- daily budget
def test_daily_budget_blocks_when_exhausted(make_client) -> None:
    client = make_client(llm_daily_call_budget=2)
    _seed_logs(client, 2, provider="gemini")
    resp = client.post("/api/agent/chat", json=CHAT)
    assert resp.status_code == 429
    assert resp.json()["detail"] == "Daily LLM budget exhausted"


def test_daily_budget_allows_below_limit(make_client) -> None:
    client = make_client(llm_daily_call_budget=3)
    _seed_logs(client, 2, provider="openai")
    assert client.post("/api/agent/chat", json=CHAT).status_code == 200


def test_daily_budget_ignores_mock_calls(make_client) -> None:
    client = make_client(llm_daily_call_budget=2)
    _seed_logs(client, 10, provider="mock")
    assert client.post("/api/agent/chat", json=CHAT).status_code == 200


def test_daily_budget_ignores_previous_days(make_client) -> None:
    client = make_client(llm_daily_call_budget=2)
    yesterday = (datetime.now(timezone.utc) - timedelta(days=1)).strftime("%Y-%m-%dT12:00:00Z")
    _seed_logs(client, 5, provider="gemini", started_at=yesterday)
    assert client.post("/api/agent/chat", json=CHAT).status_code == 200


def test_daily_budget_does_not_block_non_llm_routes(make_client) -> None:
    client = make_client(llm_daily_call_budget=1)
    _seed_logs(client, 3, provider="gemini")
    assert client.get("/api/inbox/emails").status_code == 200
    assert client.post("/api/inbox/load-mock").status_code == 200


def test_budget_guard_fails_closed_on_db_error(make_client, monkeypatch: pytest.MonkeyPatch) -> None:
    client = make_client(llm_daily_call_budget=10)

    def boom(engine):
        raise RuntimeError("db down")

    monkeypatch.setattr(guards, "count_llm_calls_today", boom)
    resp = client.post("/api/agent/chat", json=CHAT)
    assert resp.status_code == 503


# ---------------------------------------------------------------- API token
def test_api_token_required_when_configured(make_client) -> None:
    client = make_client(api_auth_token="s3cret-token")
    assert client.get("/api/inbox/emails").status_code == 401
    assert client.get("/api/inbox/emails").headers["WWW-Authenticate"] == "Bearer"
    assert client.get("/api/inbox/emails", headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert client.post("/api/agent/chat", json=CHAT).status_code == 401
    assert client.delete("/api/agent/history").status_code == 401
    assert client.post("/api/prompts/reset").status_code == 401


def test_api_token_accepted_via_bearer_or_x_api_key(make_client) -> None:
    client = make_client(api_auth_token="s3cret-token")
    assert client.get("/api/inbox/emails", headers={"Authorization": "Bearer s3cret-token"}).status_code == 200
    assert client.get("/api/inbox/emails", headers={"X-API-Key": "s3cret-token"}).status_code == 200


def test_health_and_preflight_stay_open_with_token(make_client) -> None:
    client = make_client(api_auth_token="s3cret-token")
    assert client.get("/api/health").status_code == 200
    pre = client.options(
        "/api/agent/chat",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "POST"},
    )
    assert pre.status_code == 200
    assert pre.headers.get("access-control-allow-origin") == "http://localhost:3000"


def test_unauthorized_response_is_readable_by_allowed_origin(make_client) -> None:
    client = make_client(api_auth_token="s3cret-token")
    resp = client.get("/api/inbox/emails", headers={"Origin": "http://localhost:3000"})
    assert resp.status_code == 401
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:3000"


def test_no_token_configured_keeps_routes_open(make_client) -> None:
    client = make_client()
    assert client.get("/api/inbox/emails").status_code == 200


# ---------------------------------------------------------------- CORS
def test_empty_cors_origins_does_not_allow_wildcard(make_client) -> None:
    client = make_client(cors_origins="")
    pre = client.options(
        "/api/agent/chat",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in pre.headers
    simple = client.get("/api/inbox/emails", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in simple.headers


def test_unlisted_origin_rejected_listed_origin_allowed(make_client) -> None:
    client = make_client()  # default dev origins
    evil = client.options(
        "/api/agent/chat",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert evil.headers.get("access-control-allow-origin") is None
    ok = client.options(
        "/api/agent/chat",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "POST"},
    )
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:3000"


# ---------------------------------------------------------------- N2 failure logging
class _ListHandler(logging.Handler):
    def __init__(self) -> None:
        super().__init__()
        self.records: list[logging.LogRecord] = []
        self.request_ids: list[str] = []

    def emit(self, record: logging.LogRecord) -> None:
        self.records.append(record)
        self.request_ids.append(request_id_ctx.get())  # what the JSON formatter would print


@pytest.fixture
def captured_logs() -> Iterator[_ListHandler]:
    handler = _ListHandler()
    logger = logging.getLogger("email_agent")  # propagate=False, so caplog cannot see it
    logger.addHandler(handler)
    yield handler
    logger.removeHandler(handler)


def test_unhandled_exception_is_logged(make_client, captured_logs: _ListHandler) -> None:
    client = make_client()

    def explode() -> None:
        raise RuntimeError("kaboom")

    client.app.add_api_route("/api/test-explode", explode, methods=["GET"])
    resp = client.get("/api/test-explode", headers={"X-Request-ID": "req-boom-1"})
    assert resp.status_code == 500
    failed = [
        (r, rid)
        for r, rid in zip(captured_logs.records, captured_logs.request_ids)
        if r.getMessage() == "http_request_failed"
    ]
    assert len(failed) == 1
    record, request_id = failed[0]
    assert record.extra_fields["path"] == "/api/test-explode"
    assert record.extra_fields["error_type"] == "RuntimeError"
    assert record.exc_info is not None
    assert request_id == "req-boom-1"


def test_normal_request_logs_http_request(make_client, captured_logs: _ListHandler) -> None:
    client = make_client()
    client.get("/api/inbox/emails")
    msgs = [r.getMessage() for r in captured_logs.records]
    assert "http_request" in msgs
    assert "http_request_failed" not in msgs
