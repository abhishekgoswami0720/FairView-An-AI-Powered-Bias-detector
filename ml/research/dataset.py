"""Builds FairView's dataset from REAL judging scores (ISU figure skating, Oct 2016 to Dec 2017).

Run from the ml/ folder:   python -m research.dataset

    data/pieces.csv    one row per judge per performance: the judge's average grade for the
                       skater's elements, next to the other judges' average (the main dataset)
    data/pairs.csv     one row per judge-skater pair, with the features the models use
    data/scores.csv    one row per element score (20 MB, not in git; rebuilt from data/raw)

How the skating data maps onto FairView (see data/README.md):
    judge                      -> manager (the one person whose rating we check)
    skater                     -> employee (the person being rated)
    the other judges' average  -> client (an independent view of the same piece of work)
    one performance (program)  -> one piece of work. Not one element: a judge's grades for the
                                  elements of one program move together (EDA part 3), so they
                                  are not independent pieces of evidence
    judge and skater from the same country -> the known, documented source of bias (the label)
"""
from __future__ import annotations

from pathlib import Path

import pandas as pd

from app.analysis import Pair, Settings, analyse

ML = Path(__file__).resolve().parent.parent
RAW = ML / "data" / "raw"
DATA = ML / "data"

# The features a trained model may look at for one pair: the six numbers Isolation Forest
# uses in app/analysis.py, how many scored elements the pair has, and two engineered ones.
# Bias can push scores up OR down, so "far from zero either way" can matter more than the
# sign; a linear model cannot learn that from signed gaps alone.
FEATURES = ["n", "mean_gap", "relative_gap", "gap_std", "big_gap_share", "manager_avg", "client_avg",
            "abs_mean_gap", "abs_relative_gap"]


def load_raw(raw: Path = RAW) -> dict[str, pd.DataFrame]:
    names = ["judge-scores", "judged-aspects", "performances", "judges", "judge-country"]
    return {n: pd.read_csv(raw / f"{n}.csv") for n in names}


# The app needs 10 rated pieces of work per pair. Here a judge scores the same skater in
# 2 performances on average and 10 at most, so the check uses 3; everything else is the app's.
PIECES_SETTINGS = Settings(min_pair=3, min_rest=10, threshold=2.5)


def ratings_frame(raw: dict[str, pd.DataFrame] | None = None) -> pd.DataFrame:
    """One row per judge score on a technical element (grade of execution, -3 to +3)."""
    raw = raw or load_raw()
    elements = raw["judged-aspects"].query("section == 'elements'")[["aspect_id", "performance_id", "aspect_desc"]]
    perf = raw["performances"][["performance_id", "competition", "program", "name", "nation"]]
    judges = raw["judges"].assign(judge=lambda d: "J" + d.role.str.strip().str[-1])
    judges = judges.merge(raw["judge-country"], on="clean_judge_name", how="left")

    df = (raw["judge-scores"]
          .merge(elements, on="aspect_id")
          .merge(perf, on="performance_id")
          .merge(judges[["competition", "program", "judge", "clean_judge_name", "judge_country"]],
                 on=["competition", "program", "judge"]))

    # The "client": the average of every OTHER judge on the same element (leave-one-out),
    # so the judge being checked never counts towards his own comparison.
    by_element = df.groupby("aspect_id").score
    df["panel_size"] = by_element.transform("count")
    df = df[df.panel_size >= 3].copy()
    df["panel_avg"] = ((by_element.transform("sum").loc[df.index] - df.score) / (df.panel_size - 1)).round(4)
    df["gap"] = (df.score - df.panel_avg).round(4)
    df["same_nation"] = (df.judge_country == df.nation).astype(int)
    df = df.rename(columns={"clean_judge_name": "judge_name", "name": "skater", "nation": "skater_nation",
                            "score": "judge_score", "aspect_desc": "element"})
    cols = ["competition", "program", "performance_id", "aspect_id", "element", "judge_name", "judge_country",
            "skater", "skater_nation", "judge_score", "panel_avg", "panel_size", "gap", "same_nation"]
    return df[cols].sort_values(["competition", "program", "performance_id", "aspect_id", "judge_name"]).reset_index(drop=True)


def pieces_frame(ratings: pd.DataFrame) -> pd.DataFrame:
    """One piece of work = one performance: the judge's average grade over its elements,
    against the other judges' average over the same elements."""
    keys = ["competition", "program", "performance_id", "judge_name", "judge_country", "skater", "skater_nation"]
    out = (ratings.groupby(keys, sort=False)
           .agg(elements=("judge_score", "size"), judge_score=("judge_score", "mean"),
                panel_avg=("panel_avg", "mean"), same_nation=("same_nation", "max"))
           .reset_index())
    out["judge_score"] = out.judge_score.round(4)
    out["panel_avg"] = out.panel_avg.round(4)
    out["gap"] = (out.judge_score - out.panel_avg).round(4)
    return out


def pairs_frame(pieces: pd.DataFrame, settings: Settings = PIECES_SETTINGS) -> pd.DataFrame:
    """Runs FairView's own analysis (app/analysis.py) on every judge-skater pair.
    Works on pieces_frame() (one row per performance) or ratings_frame() (one per element)."""
    pairs = [Pair(r.judge_name, r.skater, r.judge_score, r.panel_avg) for r in pieces.itertuples()]
    label = pieces.groupby(["judge_name", "skater"]).same_nation.max()
    rows = []
    for r in analyse(pairs, settings):
        rest = r["restMeanGap"] if r["restMeanGap"] is not None else 0.0
        rows.append({
            "judge": r["managerId"],
            "skater": r["employeeId"],
            "n": r["n"],
            "mean_gap": r["meanGap"],
            "relative_gap": round(r["meanGap"] - rest, 3),
            "gap_std": r["gapStd"],
            "big_gap_share": r["bigGapShare"],
            "manager_avg": r["managerAvg"],
            "client_avg": r["clientAvg"],
            "abs_mean_gap": abs(r["meanGap"]),
            "abs_relative_gap": round(abs(r["meanGap"] - rest), 3),
            "eligible": r["eligible"],
            "z": r["z"],
            "flagged": r["flagged"],
            "direction": r["direction"],
            "pattern_score": r["patternScore"],
            "same_nation": int(label[(r["managerId"], r["employeeId"])]),
        })
    return pd.DataFrame(rows)


def main() -> None:
    ratings = ratings_frame()
    pieces = pieces_frame(ratings)
    pairs = pairs_frame(pieces)
    ratings.to_csv(DATA / "scores.csv", index=False)
    pieces.to_csv(DATA / "pieces.csv", index=False)
    pairs.to_csv(DATA / "pairs.csv", index=False)
    print(f"data/scores.csv: {len(ratings):,} element scores from {ratings.judge_name.nunique()} judges, "
          f"{ratings.skater.nunique()} skaters, {ratings.competition.nunique()} competitions")
    print(f"data/pieces.csv: {len(pieces):,} judge x performance rows")
    print(f"data/pairs.csv:  {len(pairs):,} judge-skater pairs, {int(pairs.eligible.sum()):,} with enough data, "
          f"{int(pairs[pairs.eligible].same_nation.sum())} of those same-country")


if __name__ == "__main__":
    main()
