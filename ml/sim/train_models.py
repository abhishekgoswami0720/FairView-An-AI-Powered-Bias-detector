"""Trains supervised models on labelled synthetic companies and compares every method
on companies none of them saw.

Run from the ml/ folder:   python -m sim.train_models
Writes reports/model_comparison.md and reports/model_comparison.csv (about a minute).

Why this exists: a real company has no labels (nobody knows which ratings were unfair),
so the app itself cannot train a supervised model. The simulator does know the truth,
so here we can ask: if we HAD labels, would a trained classifier beat FairView's z-score?

Methods compared on the same test companies:
  z-score (FairView)        |z| >= 2.5, no training
  naive gap rule            |average gap| >= 1 star, no training
  Isolation Forest          pattern score >= 0.6, unsupervised (no labels)
  Logistic Regression       trained on labelled pairs
  Random Forest             trained on labelled pairs

The split is by company, never by pair: pairs from one company share a manager and
clients, so splitting inside a company would leak information into the test set.
"""
from __future__ import annotations

import csv
from dataclasses import replace
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import GroupKFold, cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from sim.dataset import FEATURES, make_companies, pairs_frame
from sim.simulate import CompanyConfig

REPORTS = Path(__file__).resolve().parent.parent / "reports"
TRAIN_SEED, TEST_SEED = 101, 202     # different seeds = different companies
TRAIN_COMPANIES, TEST_COMPANIES = 150, 100


def models() -> dict:
    return {
        "Logistic Regression": make_pipeline(
            StandardScaler(), LogisticRegression(class_weight="balanced", max_iter=1000)),
        "Random Forest": RandomForestClassifier(
            n_estimators=300, min_samples_leaf=5, class_weight="balanced", random_state=0),
    }


def build(seed: int, companies: int, cfg: CompanyConfig) -> pd.DataFrame:
    """Eligible pairs only: the same pairs the z-score can judge, so every method sees the same rows."""
    df = pairs_frame(list(make_companies(seed, companies, cfg)))
    return df[df.eligible].reset_index(drop=True)


def scores(y: np.ndarray, flags: np.ndarray, ranking: np.ndarray) -> dict:
    tn, fp, fn, tp = confusion_matrix(y, flags, labels=[0, 1]).ravel()
    return {
        "precision": precision_score(y, flags, zero_division=0),
        "recall": recall_score(y, flags, zero_division=0),
        "f1": f1_score(y, flags, zero_division=0),
        "false_alarms": fp / (fp + tn) if fp + tn else float("nan"),
        "auc": roc_auc_score(y, ranking),
        "tp": int(tp), "fp": int(fp), "fn": int(fn), "tn": int(tn),
    }


def compare(train: pd.DataFrame, test: pd.DataFrame) -> dict[str, dict]:
    y = test.biased.to_numpy()
    out = {
        "z-score (FairView)": scores(y, test.flagged.to_numpy(), test.z.abs().to_numpy()),
        "Naive gap >= 1 star": scores(y, (test.mean_gap.abs() >= 1).to_numpy(), test.mean_gap.abs().to_numpy()),
        "Isolation Forest >= 0.6": scores(y, (test.pattern_score.fillna(0) >= 0.6).to_numpy(), test.pattern_score.fillna(0).to_numpy()),
    }
    for name, model in models().items():
        model.fit(train[FEATURES], train.biased)
        p = model.predict_proba(test[FEATURES])[:, 1]
        out[name] = scores(y, (p >= 0.5).astype(int), p)
    return out


def cross_validate(train: pd.DataFrame) -> dict[str, tuple[float, float]]:
    """5-fold cross-validation on the training companies (folds split by company)."""
    cv = GroupKFold(n_splits=5)
    result = {}
    for name, model in models().items():
        auc = cross_val_score(model, train[FEATURES], train.biased, groups=train.company, cv=cv, scoring="roc_auc")
        result[name] = (float(auc.mean()), float(auc.std()))
    return result


def importances(train: pd.DataFrame) -> list[tuple[str, float]]:
    rf = models()["Random Forest"].fit(train[FEATURES], train.biased)
    return sorted(zip(FEATURES, rf.feature_importances_), key=lambda t: -t[1])


def pct(x: float) -> str:
    return "n/a" if x != x else f"{100 * x:.0f}%"


def table(results: dict[str, dict]) -> list[str]:
    lines = ["| Method | Needs labels? | Precision | Recall | F1 | False alarms | AUC |",
             "| --- | --- | ---: | ---: | ---: | ---: | ---: |"]
    for name, s in results.items():
        labels = "yes" if name in ("Logistic Regression", "Random Forest") else "no"
        lines.append(f"| {name} | {labels} | {pct(s['precision'])} | {pct(s['recall'])} | {s['f1']:.2f} | {pct(s['false_alarms'])} | {s['auc']:.2f} |")
    return lines


def main() -> None:
    base = CompanyConfig()  # 15 pieces of work per pair, 1-star bias, 15% of pairs biased
    print("Building training and test companies...")
    train = build(TRAIN_SEED, TRAIN_COMPANIES, base)
    test = build(TEST_SEED, TEST_COMPANIES, base)
    main_results = compare(train, test)
    cv = cross_validate(train)
    imp = importances(train)

    # Robustness: train on 1-star bias as above, test on companies where the bias is a different size.
    shifted = {}
    for size in (0.5, 1.5):
        print(f"Testing on {size}-star bias...")
        shifted[size] = compare(train, build(TEST_SEED, TEST_COMPANIES, replace(base, bias_size=size)))

    REPORTS.mkdir(exist_ok=True)
    with open(REPORTS / "model_comparison.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["test_bias_stars", "method", "precision", "recall", "f1", "false_alarms", "auc", "tp", "fp", "fn", "tn"])
        for size, res in [(1.0, main_results), *shifted.items()]:
            for name, s in res.items():
                w.writerow([size, name, *(round(s[k], 4) for k in ("precision", "recall", "f1", "false_alarms", "auc")), s["tp"], s["fp"], s["fn"], s["tn"]])

    z, rf = main_results["z-score (FairView)"], main_results["Random Forest"]
    md = [
        "# Model training, testing and comparison (synthetic data)",
        "",
        "Generated by `python -m sim.train_models`. Made-up companies where we know which pairs are biased.",
        "",
        "## Set-up",
        "",
        f"- **Training set:** {TRAIN_COMPANIES} companies (seed {TRAIN_SEED}), {len(train):,} pairs, {int(train.biased.sum())} biased.",
        f"- **Test set:** {TEST_COMPANIES} different companies (seed {TEST_SEED}), {len(test):,} pairs, {int(test.biased.sum())} biased. No company appears in both.",
        "- Each company: 6 managers x 6 employees, 15 rated pieces of work per pair, 15% of pairs biased by 1 star (half up, half down).",
        f"- **Features** for the trained models: {', '.join(f'`{c}`' for c in FEATURES)}.",
        "- Trained models use `class_weight=\"balanced\"` because only about 1 pair in 7 is biased. They flag a pair when the predicted probability is 0.5 or more.",
        "",
        "## 1. Results on the test companies",
        "",
        *table(main_results),
        "",
        "**F1** is the balance of precision and recall. **AUC** is how well each method's score ranks biased pairs above fair ones, whatever the cut-off (0.5 = coin flip, 1.0 = perfect).",
        "",
        "## 2. Confusion matrices (test companies)",
        "",
        "| Method | Biased, flagged | Fair, flagged (false alarm) | Biased, missed | Fair, not flagged |",
        "| --- | ---: | ---: | ---: | ---: |",
        *[f"| {n} | {s['tp']} | {s['fp']} | {s['fn']} | {s['tn']} |" for n, s in main_results.items()],
        "",
        "## 3. Cross-validation on the training companies",
        "",
        "5 folds, split by company (`GroupKFold`).",
        "",
        "| Model | AUC (mean ± spread across folds) |",
        "| --- | --- |",
        *[f"| {n} | {m:.3f} ± {s:.3f} |" for n, (m, s) in cv.items()],
        "",
        "## 4. What the Random Forest relied on",
        "",
        "| Feature | Importance |",
        "| --- | ---: |",
        *[f"| `{n}` | {v:.2f} |" for n, v in imp],
        "",
        "## 5. When the bias in real life differs from the training data",
        "",
        "The trained models learned on 1-star bias. Here they are tested on companies where biased managers move ratings by a different amount. The z-score needs no training, so it is unaffected by this choice.",
        "",
    ]
    for size, res in shifted.items():
        md += [f"**Test bias {size} stars**", "", *table(res), ""]
    md += [
        "## What this means",
        "",
        f"- With perfect labels, the Random Forest reaches F1 {rf['f1']:.2f} (false alarms {pct(rf['false_alarms'])}) against the z-score's {z['f1']:.2f} (false alarms {pct(z['false_alarms'])}). That is the best a trained model could do *if* someone had labelled real ratings as fair or unfair.",
        f"- The feature the Random Forest relied on most was `{imp[0][0]}`: how far this employee's gap is from the manager's gap for his other people. That is the quantity the z-score already measures, so training mostly rediscovers the z-score.",
        "- No company has those labels, and labels would themselves be someone's judgement of fairness. A trained model would also learn this simulator's assumptions (how big a bias is, how noisy ratings are), not real behaviour.",
        "- So the app keeps the z-score to raise cards (no labels, explainable to HR, works the same on any company) and uses Isolation Forest only to sort them. The trained models stay here as a benchmark.",
    ]
    (REPORTS / "model_comparison.md").write_text("\n".join(md) + "\n")
    print("\n".join(table(main_results)))
    print("Wrote reports/model_comparison.md and .csv")


if __name__ == "__main__":
    main()
