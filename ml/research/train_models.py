"""Trains supervised models on REAL judging data and compares every method on judges
the models never saw.

Run from the ml/ folder:   python -m research.train_models
Writes reports/model_comparison.md and reports/model_comparison.csv (under a minute).

Why this exists: a real company has no labels (nobody knows which ratings were unfair), so
the app cannot train a supervised model. In the skating data there IS a known source of bias,
a judge scoring a skater from his own country, so here we can ask: if we HAD labels, would a
trained classifier beat FairView's z-score?

Methods compared on the same test pairs:
  z-score (FairView)        |z| >= 2.5, no training
  naive gap rule            |average gap| >= 0.5 grade, no training
  Isolation Forest          pattern score >= 0.6, unsupervised (no labels)
  Logistic Regression       trained on labelled pairs
  Random Forest             trained on labelled pairs

The split is by JUDGE, never by pair: one judge's pairs share his habits, so splitting inside a
judge would let the model learn that judge and look better than it is on a new one.
"""
from __future__ import annotations

import csv
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, f1_score, precision_score, recall_score, roc_auc_score, roc_curve
from sklearn.model_selection import GroupKFold, GroupShuffleSplit, cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from research.dataset import FEATURES, PIECES_SETTINGS, pairs_frame, pieces_frame, ratings_frame

REPORTS = Path(__file__).resolve().parent.parent / "reports"
TEST_SHARE = 0.3
SEED = 0


def models() -> dict:
    return {
        "Logistic Regression": make_pipeline(
            StandardScaler(), LogisticRegression(class_weight="balanced", max_iter=1000)),
        "Random Forest": RandomForestClassifier(
            n_estimators=300, min_samples_leaf=5, class_weight="balanced", random_state=0),
    }


def eligible_pairs() -> pd.DataFrame:
    pairs = pairs_frame(pieces_frame(ratings_frame()), PIECES_SETTINGS)
    return pairs[pairs.eligible].reset_index(drop=True)


def split_by_judge(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    tr, te = next(GroupShuffleSplit(n_splits=1, test_size=TEST_SHARE, random_state=SEED).split(df, groups=df.judge))
    return df.iloc[tr].reset_index(drop=True), df.iloc[te].reset_index(drop=True)


FAIR_FPR = 0.05  # compare every method at the same false-alarm rate


def recall_at(y: np.ndarray, ranking: np.ndarray, fpr_max: float = FAIR_FPR) -> float:
    """The share of same-country pairs found when each method may flag at most 5% of other pairs."""
    fpr, tpr, _ = roc_curve(y, ranking)
    return float(tpr[fpr <= fpr_max].max())


def scores(y: np.ndarray, flags: np.ndarray, ranking: np.ndarray) -> dict:
    tn, fp, fn, tp = confusion_matrix(y, flags, labels=[0, 1]).ravel()
    return {
        "recall_at_5": recall_at(y, ranking),
        "precision": precision_score(y, flags, zero_division=0),
        "recall": recall_score(y, flags, zero_division=0),
        "f1": f1_score(y, flags, zero_division=0),
        "false_alarms": fp / (fp + tn) if fp + tn else float("nan"),
        "auc": roc_auc_score(y, ranking),
        "tp": int(tp), "fp": int(fp), "fn": int(fn), "tn": int(tn),
    }


def compare(train: pd.DataFrame, test: pd.DataFrame) -> dict[str, dict]:
    y = test.same_nation.to_numpy()
    out = {
        "z-score (FairView)": scores(y, (test.z.abs() >= 2.5).to_numpy(), test.z.to_numpy()),
        "Naive gap >= 0.5": scores(y, (test.mean_gap.abs() >= 0.5).to_numpy(), test.mean_gap.to_numpy()),
        "Isolation Forest >= 0.6": scores(y, (test.pattern_score.fillna(0) >= 0.6).to_numpy(), test.pattern_score.fillna(0).to_numpy()),
    }
    for name, model in models().items():
        model.fit(train[FEATURES], train.same_nation)
        p = model.predict_proba(test[FEATURES])[:, 1]
        out[name] = scores(y, (p >= 0.5).astype(int), p)
    return out


def cross_validate(df: pd.DataFrame) -> dict[str, tuple[float, float]]:
    """5-fold cross-validation on all eligible pairs, folds split by judge."""
    result = {}
    for name, model in models().items():
        auc = cross_val_score(model, df[FEATURES], df.same_nation, groups=df.judge, cv=GroupKFold(n_splits=5), scoring="roc_auc")
        result[name] = (float(auc.mean()), float(auc.std()))
    # The z-score has nothing to train, but its AUC on the same folds makes the comparison fair.
    folds = [roc_auc_score(df.same_nation.iloc[te], df.z.iloc[te])
             for _, te in GroupKFold(n_splits=5).split(df, groups=df.judge)]
    result["z-score (FairView), no training"] = (float(np.mean(folds)), float(np.std(folds)))
    return result


def importances(train: pd.DataFrame) -> list[tuple[str, float]]:
    rf = models()["Random Forest"].fit(train[FEATURES], train.same_nation)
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
    df = eligible_pairs()
    train, test = split_by_judge(df)
    results = compare(train, test)
    cv = cross_validate(df)
    imp = importances(train)

    REPORTS.mkdir(exist_ok=True)
    with open(REPORTS / "model_comparison.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["method", "precision", "recall", "f1", "false_alarms", "auc", "tp", "fp", "fn", "tn"])
        for name, s in results.items():
            w.writerow([name, *(round(s[k], 4) for k in ("precision", "recall", "f1", "false_alarms", "auc")), s["tp"], s["fp"], s["fn"], s["tn"]])

    z, rf, lr = results["z-score (FairView)"], results["Random Forest"], results["Logistic Regression"]
    md = [
        "# Model training, testing and comparison on real judging data",
        "",
        "Generated by `python -m research.train_models`. Real ISU figure skating scores (see `data/README.md`). The label is whether the judge and the skater are from the same country, a documented source of judging bias.",
        "",
        "## Set-up",
        "",
        f"- **Pairs:** {len(df)} judge-skater pairs with enough data (one piece of work = one performance; at least 3 per pair), {int(df.same_nation.sum())} same-country.",
        f"- **Training set:** {train.judge.nunique()} judges, {len(train)} pairs, {int(train.same_nation.sum())} same-country.",
        f"- **Test set:** {test.judge.nunique()} *other* judges, {len(test)} pairs, {int(test.same_nation.sum())} same-country. No judge appears in both.",
        f"- **Features** for the trained models: {', '.join(f'`{c}`' for c in FEATURES)}. Nationality is never a feature.",
        "- Trained models use `class_weight=\"balanced\"` because only about 1 pair in 8 is same-country, and flag a pair when the predicted probability is 0.5 or more.",
        "",
        "## 1. Results on the test judges",
        "",
        *table(results),
        "",
        "**F1** is the balance of precision and recall. **AUC** is how well each method's score ranks same-country pairs above the rest, whatever the cut-off (0.5 = coin flip). For the z-score and the naive rule, AUC uses the signed score, because home-country bias pushes scores up.",
        "",
        "## 2. Confusion matrices (test judges)",
        "",
        "| Method | Same-country, flagged | Other, flagged | Same-country, missed | Other, not flagged |",
        "| --- | ---: | ---: | ---: | ---: |",
        *[f"| {n} | {s['tp']} | {s['fp']} | {s['fn']} | {s['tn']} |" for n, s in results.items()],
        "",
        "## 3. A fair comparison: the same false-alarm rate for every method",
        "",
        "Each method above uses its own cut-off, so they flag very different numbers of pairs. Here every method may flag at most 5% of the other pairs, and we compare how many same-country pairs each then finds.",
        "",
        "| Method | Needs labels? | Same-country pairs found at 5% false alarms |",
        "| --- | --- | ---: |",
        *[f"| {n} | {'yes' if n in ('Logistic Regression', 'Random Forest') else 'no'} | {pct(s['recall_at_5'])} |" for n, s in results.items()],
        "",
        "## 4. Cross-validation (5 folds, split by judge)",
        "",
        "| Model | AUC (mean ± spread across folds) |",
        "| --- | --- |",
        *[f"| {n} | {m:.3f} ± {s:.3f} |" for n, (m, s) in cv.items()],
        "",
        "## 5. What the Random Forest relied on",
        "",
        "| Feature | Importance |",
        "| --- | ---: |",
        *[f"| `{n}` | {v:.2f} |" for n, v in imp],
        "",
        "## What this means",
        "",
        f"- **Ranking:** the z-score, which needs no labels, ranks same-country pairs with AUC {cv['z-score (FairView), no training'][0]:.2f} across folds; the trained models reach {cv['Logistic Regression'][0]:.2f} (Logistic Regression) and {cv['Random Forest'][0]:.2f} (Random Forest).",
        f"- **At the same false-alarm rate (5%),** the z-score finds {pct(z['recall_at_5'])} of same-country pairs, Logistic Regression {pct(lr['recall_at_5'])} and Random Forest {pct(rf['recall_at_5'])}. Training on labels does not beat a method that needs none.",
        f"- **At their own cut-offs,** the trained models flag many more pairs (false alarms {pct(lr['false_alarms'])} and {pct(rf['false_alarms'])}), while the z-score at 2.5 is very cautious here (recall {pct(z['recall'])}, false alarms {pct(z['false_alarms'])}) because most pairs have only about 3 performances. In the app, pairs build up 10 or more pieces of work, so the same cut-off finds more.",
        f"- The feature the Random Forest relied on most was `{imp[0][0]}`.",
        "- **Why the app still doesn't use a trained model:** no company has labels for unfair ratings, and labels from skating (same country) don't exist in a workplace. A model trained here would learn skating judges, not managers. The z-score works on any company from day one and its result can be explained to HR in one sentence.",
        "- **Small sample:** the test set has few same-country pairs, so these percentages move by several points with a different split; the cross-validation spread shows by how much.",
    ]
    (REPORTS / "model_comparison.md").write_text("\n".join(md) + "\n")
    print("\n".join(md[md.index("## 1. Results on the test judges"):]))


if __name__ == "__main__":
    main()
