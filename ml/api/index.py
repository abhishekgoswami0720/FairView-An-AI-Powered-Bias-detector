"""Entry point for hosting the ML service on Vercel (Python serverless). Locally and in
Docker the same app runs with uvicorn (see ml/README.md); this file only re-exports it."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.main import app  # noqa: E402,F401
