"""FastAPI entrypoint with SQLAlchemy DB connectivity and structured request logging."""

import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator, Optional

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import guards
from app.config import Settings, get_settings
from app.database import create_db_engine, init_database
from app.logging_config import configure_logging, request_id_ctx
from app.repositories.store import EmailStore
from app.routers import agent, drafts, health, inbox, observability, prompts
from app.services.email_agent import EmailAgentService
from app.services.llm_client import LLMGateway


def create_app(custom_settings: Optional[Settings] = None) -> FastAPI:
    """Application factory enabling clean testing and standalone deployment."""
    settings = custom_settings or get_settings()
    logger = configure_logging(settings.log_level, settings.resolved_log_file_path)
    engine = create_db_engine(settings.resolved_database_url)
    store = EmailStore(engine)
    llm_gateway = LLMGateway(settings)
    agent_service = EmailAgentService(store=store, llm=llm_gateway)
    rate_limiter = guards.SlidingWindowRateLimiter(settings.rate_limit_per_minute)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        init_database(engine)
        store.seed_default_prompts(Path(settings.default_prompts_path), overwrite=False)
        logger.info(
            "service_started",
            extra={
                "extra_fields": {
                    "dialect": engine.dialect.name,
                    "llm_mode": settings.effective_llm_mode,
                    "auth_enabled": bool(settings.api_auth_token.strip()),
                    "rate_limit_per_minute": settings.rate_limit_per_minute,
                    "llm_daily_call_budget": settings.llm_daily_call_budget,
                }
            },
        )
        if not settings.cors_origin_list:
            logger.warning(
                "cors_origins_empty",
                extra={"extra_fields": {"detail": "CORS_ORIGINS is empty; no browser origin is allowed"}},
            )
        if not settings.api_auth_token.strip():
            logger.info(
                "api_auth_disabled",
                extra={"extra_fields": {"detail": "API_AUTH_TOKEN is empty; /api routes are open (local dev default)"}},
            )
        yield
        engine.dispose()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Prompt-driven Email Productivity Agent backend (FastAPI + SQLAlchemy).",
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.engine = engine
    app.state.store = store
    app.state.llm_gateway = llm_gateway
    app.state.agent_service = agent_service
    app.state.rate_limiter = rate_limiter

    # Registered before the logging middleware so it runs inside it: every 401/429/503 it
    # returns is still logged as an http_request line and carries X-Request-ID.
    @app.middleware("http")
    async def request_guard_middleware(request: Request, call_next):
        method, path = request.method, request.url.path
        expected_token = settings.api_auth_token.strip()
        if expected_token and guards.requires_auth(method, path):
            if not guards.token_matches(guards.extract_token(request), expected_token):
                return JSONResponse(
                    status_code=401,
                    content={"detail": "Missing or invalid API token"},
                    headers={"WWW-Authenticate": "Bearer"},
                )
        if guards.is_llm_route(method, path):
            retry_after = rate_limiter.hit(guards.client_key(request, settings.trust_forwarded_for))
            if retry_after is not None:
                return JSONResponse(
                    status_code=429,
                    content={"detail": "Rate limit exceeded; try again shortly"},
                    headers={"Retry-After": str(retry_after)},
                )
            if settings.llm_daily_call_budget > 0:
                try:
                    used = guards.count_llm_calls_today(engine)
                except Exception:
                    logger.exception("llm_budget_check_failed")
                    # Fail closed: an unknown spend must not allow more paid calls.
                    return JSONResponse(
                        status_code=503,
                        content={"detail": "LLM budget check unavailable"},
                    )
                if used >= settings.llm_daily_call_budget:
                    return JSONResponse(
                        status_code=429,
                        content={"detail": "Daily LLM budget exhausted"},
                    )
        return await call_next(request)

    @app.middleware("http")
    async def request_logging_middleware(request: Request, call_next):
        req_id = request.headers.get("X-Request-ID") or f"req-{uuid.uuid4().hex[:10]}"
        token = request_id_ctx.set(req_id)
        t0 = time.perf_counter()
        try:
            response = await call_next(request)
            duration_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            response.headers["X-Request-ID"] = req_id
            response.headers["X-Response-Time-Ms"] = str(duration_ms)
            logger.info(
                "http_request",
                extra={
                    "extra_fields": {
                        "method": request.method,
                        "path": request.url.path,
                        "status_code": response.status_code,
                        "duration_ms": duration_ms,
                    }
                },
            )
            return response
        except Exception as exc:
            logger.error(
                "http_request_failed",
                exc_info=exc,
                extra={
                    "extra_fields": {
                        "method": request.method,
                        "path": request.url.path,
                        "status_code": 500,
                        "duration_ms": round((time.perf_counter() - t0) * 1000.0, 2),
                        "error_type": type(exc).__name__,
                    }
                },
            )
            raise
        finally:
            request_id_ctx.reset(token)

    app.add_middleware(
        CORSMiddleware,
        # No wildcard fallback: an empty CORS_ORIGINS allows no browser origin (logged at startup).
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router)
    app.include_router(inbox.router)
    app.include_router(prompts.router)
    app.include_router(agent.router)
    app.include_router(drafts.router)
    app.include_router(observability.router)

    return app


app = create_app()
