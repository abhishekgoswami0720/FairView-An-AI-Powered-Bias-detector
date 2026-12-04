"""The tone check: text clean-up, the "disagrees" rule, and the /tone endpoint."""
import pytest
from fastapi.testclient import TestClient

from app import main
from app.tone import MODEL, SURE, ToneModel, disagrees, normalise

client = TestClient(main.app)


@pytest.fixture(scope="module")
def ready_model():
    assert MODEL.wait(timeout=300), MODEL.error
    return MODEL


def test_contractions_become_not():
    # SST is stored as "do n't"; real comments say "don't". Both must reach the model as "not".
    assert normalise("Didn't work, WASN'T tested") == "did not work , was not tested"
    assert normalise("do n't like it") == "do not like it"
    assert normalise("Don’t ship this") == "do not ship this"  # curly apostrophe


def test_disagree_rule():
    clear_pos = {"negative": 0.05, "neutral": 0.05, "positive": 0.9}
    clear_neg = {"negative": 0.9, "neutral": 0.05, "positive": 0.05}
    unsure_neg = {"negative": SURE - 0.01, "neutral": 0.1, "positive": 0.11}
    assert disagrees(1, clear_pos) and disagrees(2, clear_pos)
    assert disagrees(4, clear_neg) and disagrees(5, clear_neg)
    assert not disagrees(5, clear_pos) and not disagrees(1, clear_neg)
    assert not disagrees(3, clear_pos) and not disagrees(3, clear_neg)  # 3 stars fits any tone
    assert not disagrees(5, unsure_neg)  # only when the model is sure


def test_tone_waits_politely_while_the_model_loads(monkeypatch):
    loading = ToneModel()  # a model that has not loaded, and does not finish within the wait
    monkeypatch.setattr(loading, "wait", lambda timeout=None: False)
    monkeypatch.setattr(main, "TONE", loading)
    res = client.post("/tone", json={"comments": [{"id": "a", "text": "great", "stars": 5}]})
    assert res.status_code == 503
    assert "still loading" in res.json()["detail"]


def test_tone_endpoint(ready_model):
    comments = [
        {"id": "low-but-praised", "text": "Excellent work, delivered early and the client loved it", "stars": 2},
        {"id": "high-but-criticised", "text": "Late, sloppy and full of bugs. It did not meet the brief.", "stars": 5},
        {"id": "consistent", "text": "Excellent work, delivered early", "stars": 5},
        {"id": "three-stars", "text": "Excellent work", "stars": 3},
    ]
    res = client.post("/tone", json={"comments": comments})
    assert res.status_code == 200
    out = {c["id"]: c for c in res.json()["comments"]}
    assert out["low-but-praised"]["tone"] == "positive" and out["low-but-praised"]["disagrees"] is True
    assert out["high-but-criticised"]["tone"] == "negative" and out["high-but-criticised"]["disagrees"] is True
    assert out["consistent"]["disagrees"] is False
    assert out["three-stars"]["disagrees"] is False
    for c in out.values():
        assert abs(sum(c["probabilities"].values()) - 1) < 0.01


def test_tone_validates_input(ready_model):
    assert client.post("/tone", json={"comments": [{"id": "a", "text": "", "stars": 5}]}).status_code == 422
    assert client.post("/tone", json={"comments": [{"id": "a", "text": "ok", "stars": 6}]}).status_code == 422
    assert client.post("/tone", json={"comments": [{"id": "a", "text": "x" * 1001, "stars": 5}]}).status_code == 422
    assert client.post("/tone", json={"comments": []}).json()["comments"] == []


def test_health_reports_the_tone_model(ready_model):
    assert client.get("/health").json()["toneModel"] == "ready"
