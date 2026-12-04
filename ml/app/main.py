"""FairView ML service. Only the FairView backend should call it; never expose it publicly.

Run:  uvicorn app.main:app --port 8000
"""
from __future__ import annotations

import os
import secrets
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from .analysis import Pair, Settings, analyse
from .tone import MODEL as TONE

VERSION = "1.1.0"
MAX_PAIRS = 200_000
MAX_COMMENTS = 5_000


@asynccontextmanager
async def lifespan(_app: FastAPI):
    TONE.start()  # trains or loads the tone model in the background; /analyze works meanwhile
    yield


# FastAPI's built-in telemetry is off: we don't export traces, and on Vercel the runtime's
# OpenTelemetry setup switched it on and crashed every request with a 500 (D-83).
app = FastAPI(
    title="FairView ML service",
    version=VERSION,
    lifespan=lifespan,
    telemetry={"tracing": False, "metrics": False, "logs": False},
)


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class PairIn(CamelModel):
    manager_id: str = Field(min_length=1, max_length=64)
    employee_id: str = Field(min_length=1, max_length=64)
    manager_score: int = Field(ge=1, le=5)
    client_score: int = Field(ge=1, le=5)


class SettingsIn(CamelModel):
    min_pair: int = Field(10, ge=2, le=1000)
    min_rest: int = Field(10, ge=2, le=100_000)
    threshold: float = Field(2.5, gt=0, le=10)


class AnalyzeRequest(CamelModel):
    pairs: list[PairIn] = Field(max_length=MAX_PAIRS)
    settings: SettingsIn = SettingsIn()


class CommentIn(CamelModel):
    id: str = Field(min_length=1, max_length=64)
    text: str = Field(min_length=1, max_length=1000)
    stars: int = Field(ge=1, le=5)


class ToneRequest(CamelModel):
    comments: list[CommentIn] = Field(max_length=MAX_COMMENTS)


def check_api_key(x_api_key: Annotated[str | None, Header()] = None) -> None:
    """If ML_API_KEY is set, every request must send the same value in the x-api-key header."""
    expected = os.environ.get("ML_API_KEY", "")
    if expected and not secrets.compare_digest(x_api_key or "", expected):
        raise HTTPException(status_code=401, detail="Wrong or missing API key.")


@app.get("/health")
def health() -> dict:
    return {"ok": True, "version": VERSION, "toneModel": "ready" if TONE.ready else ("failed" if TONE.error else "loading")}


@app.post("/analyze", dependencies=[Depends(check_api_key)])
def analyze(body: AnalyzeRequest) -> dict:
    pairs = [Pair(p.manager_id, p.employee_id, p.manager_score, p.client_score) for p in body.pairs]
    settings = Settings(body.settings.min_pair, body.settings.min_rest, body.settings.threshold)
    results = analyse(pairs, settings)
    return {
        "pairs": results,
        "model": {
            "version": VERSION,
            "isolationForest": any(r["patternScore"] is not None for r in results),
        },
    }


@app.post("/tone", dependencies=[Depends(check_api_key)])
def tone(body: ToneRequest) -> dict:
    """Says whether each comment sounds like its stars. Evidence only: it never flags anyone."""
    if not TONE.ready and not TONE.error:
        # On serverless hosting the start-up hook may not run: load the model now. From the
        # build cache this takes about a second; training from scratch takes ~20 s.
        TONE.wait(timeout=45)
    if not TONE.ready:
        if TONE.error:
            raise HTTPException(status_code=500, detail=f"The tone model could not be built: {TONE.error}")
        raise HTTPException(status_code=503, detail="The tone model is still loading. Try again in a minute.")
    results = TONE.judge([(c.text, c.stars) for c in body.comments])
    return {
        "comments": [{"id": c.id, **r} for c, r in zip(body.comments, results)],
        "model": {"version": VERSION, "name": "tfidf-logreg-sst-cr"},
    }
