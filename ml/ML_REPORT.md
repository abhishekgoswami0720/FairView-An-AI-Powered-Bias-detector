# FairView: machine learning implementation

How the gap analysis works, from the data to the app, in eight parts. Every number here comes from a script in this folder and can be reproduced with the commands in part 6.

**Short version:** for each piece of work, *gap = manager stars − client stars*. A **z-score** compares one employee's gaps with the same manager's gaps for his other employees, and raises a Gap Card at |z| ≥ 2.5. **Isolation Forest** sorts the cards. On synthetic companies, the z-score finds 76% of biased pairs with 83% precision (15 rated pieces of work, 1-star bias). A Random Forest trained with perfect labels does no better (F1 0.83 vs 0.82), so the app keeps the method that needs no labels.

---

## 1. Dataset and its source

- **What the app analyses:** one record per piece of work rated by both sides: `(manager, employee, manager stars 1-5, client stars 1-5)`. In the app these come from MongoDB.
- **What the models are built and tested on:** a **synthetic dataset**, [`data/ratings.csv`](data/ratings.csv) (32,400 rated pieces of work) and [`data/pairs.csv`](data/pairs.csv) (2,160 manager-employee pairs, 341 biased), made by [`sim/dataset.py`](sim/dataset.py) from the simulator [`sim/simulate.py`](sim/simulate.py).
- **Why synthetic:** no public dataset pairs a manager's and a client's rating of the same work, and no real dataset says which ratings were unfair. The simulator knows the truth, so accuracy can be measured. Full description and columns: [`data/README.md`](data/README.md).
- **Limit:** synthetic data shows the method works and how to set it. It does not show how real people rate; that needs a pilot.

## 2. Data preprocessing and feature engineering

Done in [`app/analysis.py`](app/analysis.py) (the app) and [`sim/dataset.py`](sim/dataset.py) (the dataset).

| Step | What and why |
| --- | --- |
| Keep only pieces of work rated by both sides | A gap needs both ratings |
| **Gap** = manager stars − client stars | The core signal: how far the manager is from what the client saw |
| Group by manager-employee pair | Bias is about one manager and one person |
| Minimum data: 10 pieces for the pair, 10 for the manager's other employees | One gap is noise (EDA part 3); below this the test is unreliable |
| **Relative gap** = pair's gap − same manager's gap for his others | Removes a manager who is simply strict or generous with everyone |
| Spread floor of 0.5 stars | Stops a pair with identical gaps from getting an infinite z-score |
| Leave-out rounds (up to 3) | The most extreme flagged employee of each manager is removed from colleagues' comparison, so one favourite can't make the team look under-rated |
| **Engineered features** for the models: `gap_std`, `big_gap_share` (share of gaps ≥ 2 stars), `manager_avg`, `client_avg`, `abs_mean_gap`, `abs_relative_gap` | Bias goes up *or* down, so "far from zero either way" (absolute value) carries the signal; signed gaps don't (EDA part 7) |
| Standard scaling | For Logistic Regression only (in a pipeline, fitted on training data only) |

## 3. Exploratory data analysis

Notebook with charts and outputs: [`notebooks/eda.ipynb`](notebooks/eda.ipynb). Findings:

1. The data is clean: no missing values, no duplicates, all ratings 1-5. Managers average 3.59 stars, clients 3.61.
2. **One piece of work proves nothing:** even fair pairs' gaps spread about ±1 star (standard deviation 0.94). Hence the 10-piece minimum.
3. **Managers differ in strictness:** with fairly treated employees, a manager's average gap ranges from −1.4 to +0.9 stars. A fixed "1-star gap" rule would flag strict managers, not biased ones.
4. **Comparing with the same manager's other employees** narrows fair pairs from a spread of 0.40 to 0.27 stars, while biased pairs stay about 0.9 stars away.
5. **Signed gaps barely correlate with bias; absolute ones do** (0.75 for the absolute relative gap).
6. At |z| ≥ 2.5, 3% of fair pairs and 79% of biased pairs are flagged.

## 4. Machine learning algorithms implemented

| Algorithm | Type | Where | Role |
| --- | --- | --- | --- |
| **z-score test** (Welch-style standard error) with leave-out rounds | Statistical test, no training | `app/analysis.py` | **Raises a Gap Card** when \|z\| ≥ 2.5 |
| **Isolation Forest** (scikit-learn, 200 trees, 6 features) | Unsupervised anomaly detection | `app/analysis.py` | **Sorts** cards by how unusual the pair's pattern is (0.5 ordinary, higher unusual) |
| Naive rule: \|average gap\| ≥ 1 star | Baseline | `sim/evaluate.py`, `sim/train_models.py` | Comparison only |
| **Logistic Regression** (balanced classes, scaled features) | Supervised | `sim/train_models.py` | Benchmark: what a trained model could do with labels |
| **Random Forest** (300 trees, min leaf 5, balanced classes) | Supervised | `sim/train_models.py` | Benchmark |

z-score for one pair:

```
z = (mean gap of this employee − mean gap of the manager's other employees)
    / sqrt( s1²/n1 + s2²/n2 )          s = spread of each group (at least 0.5), n = pieces of work
```

## 5. Justification for the algorithm selection

- **The z-score compares a manager with himself.** A manager who is strict with everyone raises nothing; one who treats *one* person differently from how clients see that person does. That is exactly the question FairView asks.
- **It needs no labels.** No company knows which of its ratings were unfair, so a supervised model can't be trained on real data. The z-score works the same on any company from day one.
- **It is explainable.** HR sees "Rahul rates Priya 1.5 stars below clients, but his others 0.2 above." A card about a real person must be explainable and challengeable.
- **Training doesn't beat it.** Given perfect synthetic labels, Random Forest reaches F1 0.83 vs the z-score's 0.82, with more false alarms (5% vs 3%). Its most important feature was the absolute relative gap, the quantity the z-score measures (part 7).
- **Isolation Forest only sorts.** On its own it finds about a third of biased pairs (high precision, low recall), and its score is hard to explain. It is useful for putting the strangest cards first.
- **Threshold 2.5, not 2.0:** at 2.0 about 3 in 10 cards were false alarms; at 2.5 about 2 in 10. A false alarm about a real person costs more than a missed one.

## 6. Model training and testing

- **z-score:** nothing to train. It is tested on 60 synthetic companies per setting ([`sim/evaluate.py`](sim/evaluate.py)), over a grid of 5-30 pieces of work and 0.5-1.5-star bias, with a fixed seed.
- **Isolation Forest:** unsupervised, fitted fresh on each company's own pairs every time the analysis runs.
- **Supervised models** ([`sim/train_models.py`](sim/train_models.py)):
  - **Training set:** 150 companies (seed 101). **Test set:** 100 *different* companies (seed 202).
  - The split is **by company**, never by pair, because pairs in one company share a manager and clients; splitting inside a company would leak information.
  - **5-fold cross-validation** on the training companies with `GroupKFold` (folds split by company): AUC 0.973 ± 0.010 (Logistic Regression), 0.980 ± 0.006 (Random Forest).
  - **Robustness test:** trained on 1-star bias, tested on 0.5- and 1.5-star bias.
- **Automated tests:** 22 in [`tests/`](tests/), run on every push by GitHub Actions.

Reproduce everything:

```bash
cd ml
pip install -r requirements-notebook.txt
python -m sim.dataset         # data/ratings.csv, data/pairs.csv
python -m sim.evaluate        # reports/evaluation.md (about 5 minutes)
python -m sim.train_models    # reports/model_comparison.md (about 1.5 minutes)
python -m pytest              # 22 tests
jupyter notebook notebooks/eda.ipynb
```

## 7. Model comparison and evaluation metrics

**Metrics:** precision (of flagged pairs, the share really biased), recall (of biased pairs, the share flagged), F1 (balance of the two), false-alarm rate (of fair pairs, the share flagged anyway), AUC (how well the score ranks biased above fair; 0.5 is a coin flip), and confusion matrices.

Test companies, 15 pieces of work per pair, 1-star bias ([`reports/model_comparison.md`](reports/model_comparison.md)):

| Method | Needs labels? | Precision | Recall | F1 | False alarms | AUC |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| **z-score (FairView)** | no | 82% | 81% | 0.82 | 3% | 0.96 |
| Naive gap ≥ 1 star | no | 81% | 47% | 0.59 | 2% | 0.90 |
| Isolation Forest ≥ 0.6 | no | 85% | 30% | 0.44 | 1% | 0.91 |
| Logistic Regression | yes | 71% | 90% | 0.79 | 7% | 0.97 |
| Random Forest | yes | 78% | 89% | 0.83 | 5% | 0.98 |

More results:
- **How much data is needed** ([`reports/evaluation.md`](reports/evaluation.md), 1-star bias): z-score recall rises from 67% at 10 pieces of work to 89% at 20, with false alarms steady at about 3%.
- **Small biases are hard:** at 0.5 star, every method misses most biased pairs (z-score recall 28%, Random Forest 35%).
- **When bias is rare** (5% of pairs), precision falls to 75%: more of the cards are false alarms.

## 8. Integration of the ML model with the application

```
Client rates a piece of work (React page)
  → Node API saves the locked rating (server/src/services/workflow.js)
  → a few seconds later, analysis.js sends all of the company's rated pairs
      POST {ML_URL}/analyze   header x-api-key   body {pairs, settings: {minPair 10, minRest 10, threshold 2.5}}
  → FastAPI (ml/app/main.py) validates the input and runs analyse() (ml/app/analysis.py)
  → returns one result per pair: averages, z, flagged, direction, patternScore
  → Node creates a Gap Card for each new flagged pair; HR sees it in the app
```

- **Separate service:** the ML runs in Python (FastAPI) and the app in Node, joined by one HTTP call. Each can be changed and tested on its own.
- **Batching:** several client ratings in a row lead to one run, not one per rating.
- **No repeated cards:** a pair that already has a card is not flagged again until 5 more pieces of work are rated.
- **Failure-safe:** if the ML service is down, the run is recorded as failed and the rest of the app keeps working.
- **Security:** the service checks a shared API key, and only the Node API calls it.
- Code path in detail: [`../flow.md`](../flow.md). Design decisions: [`../Decision.md`](../Decision.md) (D-52 to D-55, D-67 to D-69).
