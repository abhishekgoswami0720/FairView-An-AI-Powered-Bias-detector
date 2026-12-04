# FairView ML service

The full ML write-up (dataset, preprocessing, EDA, algorithms, training and testing, comparison, integration) is in [ML_REPORT.md](ML_REPORT.md).

Compares managers' ratings with clients' ratings of the same work and finds manager-employee pairs that are unusual. Only the FairView API calls it; never expose it to the internet.

## Run

Python 3.10 or newer.

```bash
cd ml
python -m venv .venv
.venv\Scripts\activate              # Windows   (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

Set the same `ML_API_KEY` here (as an environment variable) and in `server/.env`, and `ML_URL=http://localhost:8000` in `server/.env`. Without `ML_API_KEY` the service accepts every call.

```bash
# Windows PowerShell
$env:ML_API_KEY="the-same-value-as-in-server-env"; uvicorn app.main:app --port 8000
# macOS/Linux
ML_API_KEY=the-same-value-as-in-server-env uvicorn app.main:app --port 8000
```

## API

`GET /health` → `{ "ok": true }`

`POST /analyze` (header `x-api-key` when `ML_API_KEY` is set)

```json
{
  "pairs": [{ "managerId": "m1", "employeeId": "e1", "managerScore": 2, "clientScore": 5 }],
  "settings": { "minPair": 10, "minRest": 10, "threshold": 2.5 }
}
```

One row per piece of work rated by both sides. The answer has one result per manager-employee pair: `n`, `managerAvg`, `clientAvg`, `meanGap`, `restN`, `restMeanGap`, `z`, `eligible`, `flagged`, `direction` (`lower` or `higher`) and `patternScore`.

## The method, in plain words

For each piece of work, **gap = manager stars − client stars**.

1. **z-score (raises the Gap Card).** For one manager and one employee, compare the average gap with the same manager's average gap for his other employees. A manager who is strict with everyone is not flagged; a manager who is strict with one person is. A pair needs 10 rated pieces of work, and the manager 10 more with other people. A card appears at |z| ≥ 2.5. If one colleague is strongly flagged, they are left out of the others' comparison and everything is worked out again, so one favourite can't make the whole team look under-rated.
2. **Isolation Forest (ranks cards, never raises one).** Scores how unusual each pair's pattern is compared with every other pair in the company, from six numbers. About 0.5 is ordinary; clearly higher is unusual.

Details and the reasons for each choice: `app/analysis.py` and [../Decision.md](../Decision.md) (D-52 to D-54, D-70, D-71).

## Tests and evaluation on real data

```bash
pip install -r requirements-notebook.txt
python -m pytest                  # 28 tests
python -m research.dataset        # data/pieces.csv, data/pairs.csv from the real ISU scores in data/raw
python -m research.evaluate       # reports/evaluation.md
python -m research.train_models   # reports/model_comparison.md
python -m research.sentiment      # reports/sentiment_comparison.md (tone check)
jupyter notebook notebooks/eda.ipynb
jupyter notebook notebooks/sentiment.ipynb
```

The method is tested on 136,861 real figure skating judge scores (ISU, October 2016 to December 2017, via BuzzFeed News, CC BY 4.0): a judge plays the manager, the other judges the client, and a judge scoring his own country's skater is the known bias to find. Data and why: [data/README.md](data/README.md). Results: [reports/evaluation.md](reports/evaluation.md), [reports/model_comparison.md](reports/model_comparison.md). Everything in one place: [ML_REPORT.md](ML_REPORT.md).
