"""Tone check: does a rating's comment sound like its stars?

A manager who writes "Great work, delivered early" and gives 2 stars has said two
different things. FairView never flags anyone for this; it only shows such comments as
extra evidence next to a Gap Card, so HR can ask the manager about them.

Model: TF-IDF on words and word pairs, then logistic regression with three classes
(negative, neutral, positive). Trained on real, human-labelled text:
  - Stanford Sentiment Treebank (SST), every labelled phrase of the training sentences
  - Customer Review data (Hu and Liu, 2004): product reviews, the closest public text to
    "a client judging delivered work"
Why this model and not VADER or Naive Bayes: research/sentiment.py and
reports/sentiment_comparison.md.

Training takes 10-30 seconds, so it runs in the background when the service starts and
the result is saved in ml/.cache/ (rebuilt automatically if the data or scikit-learn
version changes). Until it is ready, /tone answers 503 and the API tries again later.
"""
from __future__ import annotations

import hashlib
import re
import threading
from pathlib import Path

RAW = Path(__file__).resolve().parent.parent / "data" / "raw" / "sentiment"
CACHE = Path(__file__).resolve().parent.parent / ".cache"

LABELS = {-1: "negative", 0: "neutral", 1: "positive"}
# A comment "disagrees" with its stars only when the model is at least this sure of its tone.
# At 0.8 the call is right 96% of the time on reviews from a dataset it never saw (UCI Yelp
# and Amazon sentences) and 90% on held-out product reviews, and about half of all comments
# still get a call. See reports/sentiment_comparison.md.
SURE = 0.8

_NEG_CONTRACTION = re.compile(r"\s*n['’]t\b")
_TOKEN_EDGE = re.compile(r"([.,!?;:()\"])")


def normalise(text: str) -> str:
    """Lower-case and spell out "n't" as "not", so "don't", "do n't" and "do not" match.

    SST is stored pre-tokenised ("do n't"), real comments are not ("don't"). Without this,
    the default tokenizer turns "n't" into nothing and the word "not" is lost.
    """
    text = text.lower()
    text = _NEG_CONTRACTION.sub(" not", text)
    text = _TOKEN_EDGE.sub(r" \1 ", text)
    return " ".join(text.split())


def _read_sst(name: str) -> tuple[list[str], list[int]]:
    texts, tones = [], []
    with open(RAW / name, encoding="latin-1") as f:
        for line in f:
            label, text = line.rstrip("\n").split(" ", 1)
            texts.append(text)
            tones.append({0: -1, 1: -1, 2: 0, 3: 1, 4: 1}[int(label)])
    return texts, tones


def _read_cr() -> tuple[list[str], list[int]]:
    texts, tones = [], []
    with open(RAW / "custrev.all", encoding="latin-1") as f:
        for line in f:
            label, text = line.rstrip("\n").split(" ", 1)
            if not text.strip():  # CR has 4 empty reviews
                continue
            texts.append(text)
            tones.append(1 if label == "1" else -1)
    return texts, tones


def training_data() -> tuple[list[str], list[int]]:
    """Everything the deployed model learns from: SST training phrases plus all of CR."""
    a_text, a_tone = _read_sst("stsa.fine.phrases.train")
    b_text, b_tone = _read_cr()
    return a_text + b_text, a_tone + b_tone


def make_model():
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import make_pipeline

    return make_pipeline(
        TfidfVectorizer(preprocessor=normalise, ngram_range=(1, 2), min_df=2, sublinear_tf=True),
        LogisticRegression(max_iter=3000, C=4, class_weight="balanced"),
    )


def _cache_path() -> Path:
    import sklearn

    h = hashlib.sha256(sklearn.__version__.encode())
    h.update(Path(__file__).read_bytes())  # a change to this file retrains
    for name in ("stsa.fine.phrases.train", "custrev.all"):
        h.update((RAW / name).read_bytes())
    return CACHE / f"tone-{h.hexdigest()[:16]}.joblib"


class ToneModel:
    """Loads (or trains) the model once, in the background, and answers questions about tone."""

    def __init__(self) -> None:
        self._model = None
        self._error: str | None = None
        self._lock = threading.Lock()
        self._thread: threading.Thread | None = None

    @property
    def ready(self) -> bool:
        return self._model is not None

    @property
    def error(self) -> str | None:
        return self._error

    def start(self) -> None:
        with self._lock:
            if self._thread is None and self._model is None:
                self._thread = threading.Thread(target=self._load, name="tone-model", daemon=True)
                self._thread.start()

    def wait(self, timeout: float | None = None) -> bool:
        self.start()
        if self._thread is not None:
            self._thread.join(timeout)
        return self.ready

    def _load(self) -> None:
        import joblib

        try:
            path = _cache_path()
            if path.exists():
                try:
                    self._model = joblib.load(path)
                    return
                except Exception:  # an unreadable cache is rebuilt, never trusted
                    path.unlink(missing_ok=True)
            texts, tones = training_data()
            model = make_model()
            model.fit(texts, tones)
            CACHE.mkdir(exist_ok=True)
            tmp = path.with_suffix(".tmp")
            joblib.dump(model, tmp)
            tmp.replace(path)
            self._model = model
        except Exception as exc:  # reported by /health and /tone, never crashes the service
            self._error = f"{type(exc).__name__}: {exc}"

    def judge(self, items: list[tuple[str, int]]) -> list[dict]:
        """items: (comment, stars) pairs. Returns the tone of each comment and whether it disagrees."""
        if not items:
            return []
        model = self._model
        probs = model.predict_proba([text for text, _ in items])
        order = [int(c) for c in model.classes_]
        out = []
        for (_, stars), p in zip(items, probs):
            by = {LABELS[c]: float(p[i]) for i, c in enumerate(order)}
            out.append({**tone_of(by), "disagrees": disagrees(stars, by), "probabilities": _round(by)})
        return out


def tone_of(by: dict[str, float]) -> dict:
    label = max(by, key=by.get)
    return {"tone": label, "confidence": round(by[label], 3)}


def disagrees(stars: int, by: dict[str, float]) -> bool:
    """High stars with a clearly negative comment, or low stars with a clearly positive one.

    3 stars never disagrees: "fine, some problems" fits any tone.
    """
    if stars >= 4:
        return by["negative"] >= SURE
    if stars <= 2:
        return by["positive"] >= SURE
    return False


def _round(by: dict[str, float]) -> dict[str, float]:
    return {k: round(v, 3) for k, v in by.items()}


MODEL = ToneModel()

