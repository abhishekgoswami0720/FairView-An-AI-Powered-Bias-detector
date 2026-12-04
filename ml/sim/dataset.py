"""Builds the FairView dataset as two CSV files, so it can be explored and reused.

Run from the ml/ folder:   python -m sim.dataset

    data/ratings.csv   one row per piece of work rated by both the manager and the client
    data/pairs.csv     one row per manager-employee pair, with the features the models use

Source: synthetic companies from sim/simulate.py (see data/README.md for why and how).
The same seed always gives the same files.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

from app.analysis import Settings, analyse
from sim.simulate import CompanyConfig, simulate_company

DATA = Path(__file__).resolve().parent.parent / "data"
SEED = 7
COMPANIES = 60

# The features a trained model may look at for one pair: the six numbers Isolation Forest
# uses in app/analysis.py, how many rated pieces of work the pair has, and two engineered
# ones. Bias can push ratings up OR down, so "far from zero either way" matters more than
# the sign; a linear model cannot learn that from the signed gaps alone.
FEATURES = ["n", "mean_gap", "relative_gap", "gap_std", "big_gap_share", "manager_avg", "client_avg",
            "abs_mean_gap", "abs_relative_gap"]


def make_companies(seed: int, companies: int, cfg: CompanyConfig = CompanyConfig()):
    """Yields (company id, simulated company)."""
    rng = np.random.default_rng(seed)
    for c in range(companies):
        yield f"c{c:03d}", simulate_company(rng, cfg)


def ratings_frame(companies) -> pd.DataFrame:
    """One row per piece of work. `bias` is the truth: -1 rated down, +1 rated up, 0 fair."""
    rows = []
    for cid, company in companies:
        piece = {}
        for p in company.pairs:
            key = (p.manager_id, p.employee_id)
            piece[key] = piece.get(key, 0) + 1
            rows.append({
                "company": cid,
                "manager": f"{cid}-{p.manager_id}",
                "employee": f"{cid}-{p.employee_id}",
                "piece": piece[key],
                "manager_stars": p.manager_score,
                "client_stars": p.client_score,
                "gap": p.manager_score - p.client_score,
                "bias": company.biased.get(key, 0),
            })
    return pd.DataFrame(rows)


def pairs_frame(companies, settings: Settings = Settings()) -> pd.DataFrame:
    """One row per manager-employee pair: the features, FairView's own outputs, and the label."""
    rows = []
    for cid, company in companies:
        for r in analyse(company.pairs, settings):
            key = (r["managerId"], r["employeeId"])
            rest = r["restMeanGap"] if r["restMeanGap"] is not None else 0.0
            rows.append({
                "company": cid,
                "manager": f"{cid}-{r['managerId']}",
                "employee": f"{cid}-{r['employeeId']}",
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
                "pattern_score": r["patternScore"],
                "biased": int(key in company.biased),
            })
    return pd.DataFrame(rows)


def main() -> None:
    DATA.mkdir(exist_ok=True)
    companies = list(make_companies(SEED, COMPANIES))
    ratings = ratings_frame(companies)
    pairs = pairs_frame(companies)
    ratings.to_csv(DATA / "ratings.csv", index=False)
    pairs.to_csv(DATA / "pairs.csv", index=False)
    print(f"data/ratings.csv: {len(ratings):,} rated pieces of work")
    print(f"data/pairs.csv:   {len(pairs):,} manager-employee pairs, {pairs.biased.sum()} biased")


if __name__ == "__main__":
    main()
