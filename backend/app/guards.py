"""In-process request guards: optional shared API token, per-client rate limit, daily LLM budget.

Stdlib + SQLAlchemy Core only (no new dependency). State is per process: the rate limit is
per instance, the daily budget is read from ``llm_execution_logs`` and is therefore global
across instances that share one database.
"""

import hmac
import math
import threading
import time
from collections import deque
from datetime import datetime, timezone
from typing import Deque, Dict, Optional

from fastapi import Request
from sqlalchemy import Engine, func, select

from app.database import llm_execution_logs_table

# POST routes that trigger real LLM calls (each one costs money on a real provider).
LLM_ROUTES = frozenset({"/api/agent/chat", "/api/drafts/generate", "/api/inbox/process"})

# Routes that stay open even when API_AUTH_TOKEN is set (platform health probes).
AUTH_EXEMPT_PATHS = frozenset({"/api/health"})

# Bound on tracked client keys so a flood of distinct addresses cannot grow memory without limit.
MAX_TRACKED_CLIENTS = 10_000


def is_llm_route(method: str, path: str) -> bool:
    """Return True for the POST routes that may call an LLM provider."""
    return method.upper() == "POST" and path.rstrip("/") in LLM_ROUTES


def requires_auth(method: str, path: str) -> bool:
    """Return True when a request must carry the API token (if one is configured)."""
    if method.upper() == "OPTIONS":  # CORS preflight never carries credentials
        return False
    if not path.startswith("/api/"):
        return False
    return path.rstrip("/") not in AUTH_EXEMPT_PATHS


def extract_token(request: Request) -> str:
    """Read the API token from ``Authorization: Bearer <t>`` or ``X-API-Key: <t>``."""
    auth = request.headers.get("Authorization", "")
    if auth[:7].lower() == "bearer ":
        return auth[7:].strip()
    return request.headers.get("X-API-Key", "").strip()


def token_matches(provided: str, expected: str) -> bool:
    """Constant-time comparison of the presented token against the configured one."""
    if not provided or not expected:
        return False
    return hmac.compare_digest(provided.encode("utf-8"), expected.encode("utf-8"))


def client_key(request: Request, trust_forwarded_for: bool) -> str:
    """Identify the caller for rate limiting.

    Behind a proxy (TRUST_FORWARDED_FOR=true) the right-most ``X-Forwarded-For`` entry is
    used: it is the address appended by the nearest proxy, whereas left-most entries are
    whatever the client chose to send and can be rotated to dodge the limit.
    """
    if trust_forwarded_for:
        forwarded = request.headers.get("X-Forwarded-For", "")
        parts = [p.strip() for p in forwarded.split(",") if p.strip()]
        if parts:
            return parts[-1]
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


class SlidingWindowRateLimiter:
    """Thread-safe sliding-window limiter: at most ``limit`` hits per ``window_seconds`` per key."""

    def __init__(self, limit: int, window_seconds: float = 60.0) -> None:
        self.limit = limit
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = {}
        self._lock = threading.Lock()

    def hit(self, key: str, now: Optional[float] = None) -> Optional[int]:
        """Record a hit. Return None when allowed, else seconds until the next slot frees."""
        if self.limit <= 0:
            return None
        now = time.monotonic() if now is None else now
        cutoff = now - self.window_seconds
        with self._lock:
            if len(self._hits) >= MAX_TRACKED_CLIENTS and key not in self._hits:
                self._evict_stale(cutoff)
            bucket = self._hits.setdefault(key, deque())
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.limit:
                return max(1, math.ceil(bucket[0] + self.window_seconds - now))
            bucket.append(now)
            return None

    def _evict_stale(self, cutoff: float) -> None:
        for k in [k for k, b in self._hits.items() if not b or b[-1] <= cutoff]:
            del self._hits[k]
        if len(self._hits) >= MAX_TRACKED_CLIENTS:
            # Still full of active clients: drop the oldest-active half rather than grow.
            ordered = sorted(self._hits.items(), key=lambda kv: kv[1][-1])
            for k, _ in ordered[: len(ordered) // 2]:
                del self._hits[k]


def utc_day_start_iso() -> str:
    """Start of the current UTC day in the same ISO format the telemetry table stores."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT00:00:00Z")


def count_llm_calls_today(engine: Engine) -> int:
    """Count today's (UTC) non-mock LLM calls from the telemetry table."""
    stmt = (
        select(func.count())
        .select_from(llm_execution_logs_table)
        .where(llm_execution_logs_table.c.started_at >= utc_day_start_iso())
        .where(llm_execution_logs_table.c.provider != "mock")
    )
    with engine.connect() as conn:
        return int(conn.execute(stmt).scalar() or 0)
