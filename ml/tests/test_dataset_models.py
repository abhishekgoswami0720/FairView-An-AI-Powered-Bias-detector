"""The dataset builder and the supervised comparison (sim/dataset.py, sim/train_models.py)."""
from sim.dataset import FEATURES, make_companies, pairs_frame, ratings_frame
from sim.simulate import CompanyConfig
from sim.train_models import compare


def test_ratings_frame_is_clean_and_labelled():
    companies = list(make_companies(seed=1, companies=2))
    df = ratings_frame(companies)
    cfg = CompanyConfig()
    assert len(df) == 2 * cfg.managers * cfg.employees_per_manager * cfg.pieces_per_employee
    assert not df.isna().any().any()
    assert df.manager_stars.between(1, 5).all() and df.client_stars.between(1, 5).all()
    assert (df.gap == df.manager_stars - df.client_stars).all()
    # The label is the same on every piece of work of one pair, and matches the simulator's truth.
    truth = {(f"{cid}-{m}", f"{cid}-{e}"): s for cid, c in companies for (m, e), s in c.biased.items()}
    per_pair = df.groupby(["manager", "employee"]).bias.agg(["min", "max"])
    assert (per_pair["min"] == per_pair["max"]).all()
    for (m, e), row in per_pair.iterrows():
        assert row["min"] == truth.get((m, e), 0)


def test_pairs_frame_has_the_model_features():
    df = pairs_frame(list(make_companies(seed=2, companies=2)))
    assert set(FEATURES) <= set(df.columns)
    assert (df.abs_mean_gap == df.mean_gap.abs()).all()
    assert (df.abs_relative_gap - df.relative_gap.abs()).abs().max() < 1e-9
    assert df.biased.isin([0, 1]).all()


def test_every_method_is_scored_on_unseen_companies():
    train = pairs_frame(list(make_companies(seed=3, companies=20)))
    test = pairs_frame(list(make_companies(seed=4, companies=10)))
    train, test = train[train.eligible], test[test.eligible]
    results = compare(train, test)
    assert set(results) == {"z-score (FairView)", "Naive gap >= 1 star", "Isolation Forest >= 0.6",
                            "Logistic Regression", "Random Forest"}
    for s in results.values():
        assert s["tp"] + s["fp"] + s["fn"] + s["tn"] == len(test)
    assert results["z-score (FairView)"]["auc"] > 0.85
