import os
import secrets
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest
from pydantic import BaseModel, ConfigDict, Field
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from agents.orchestrator import CricketOrchestrator

app = FastAPI(title="Crease · IPL 2022")
limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
engine = CricketOrchestrator()
duration = Histogram("cricket_inference_seconds", "Inference duration")
queries = Counter("cricket_queries", "Queries", ["outcome"])


class Query(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    question: str = Field(min_length=1, max_length=300)
    match_id: int | None = Field(None, gt=0)
    innings: int = Field(1, ge=1, le=2)
    use_llm: bool = False
    max_tokens: int = Field(64, ge=8, le=256)


@app.get("/healthz")
def health():
    return {"ok": True}


@app.get("/season")
def overview():
    return engine.db.overview()


@app.get("/matches")
def matches():
    return engine.db.matches()


@app.get("/readyz")
def ready():
    try:
        if len(matches()) == 74:
            return health()
    except Exception:
        pass
    raise HTTPException(503, "Build the IPL database first")


@app.get("/metrics")
def metrics():
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.post("/infer")
@limiter.limit("60/minute")
def infer(request: Request, query: Query, x_api_key: str = Header("")):
    key = os.getenv("API_KEY")
    if key and not secrets.compare_digest(key.encode(), x_api_key.encode()):
        raise HTTPException(401, "API key required")
    with duration.time():
        try:
            result = engine.ask(**query.model_dump())
        except ValueError as e:
            queries.labels("unsupported").inc()
            raise HTTPException(422, str(e)) from e
        queries.labels("success").inc()
        return result


if Path("frontend/dist/index.html").exists():
    app.mount("/", StaticFiles(directory="frontend/dist", html=True))
