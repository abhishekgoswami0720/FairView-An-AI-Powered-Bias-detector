"""The real-data pipeline (research/) on the ISU judging scores in data/raw."""
import pandas as pd
import pytest
from sklearn.metrics import roc_auc_score

from research.dataset import FEATURES, PIECES_SETTINGS, pairs_frame, pieces_frame, ratings_frame
from research.train_models import compare, split_by_judge


@pytest.fixture(scope="module")
def ratings():
    return ratings_frame()


@pytest.fixture(scope="module")
def pairs(ratings):
    return pairs_frame(pieces_frame(ratings), PIECES_SETTINGS)


def test_scores_are_clean_and_joined(ratings):
    assert len(ratings) > 100_000
    assert not ratings[["judge_name", "judge_country", "skater", "skater_nation", "judge_score", "panel_avg"]].isna().any().any()
    assert ratings.judge_score.between(-3, 3).all()
    assert (ratings.panel_size >= 3).all()
    # The "client" is the OTHER judges: re-derive it for one element and check.
    one = ratings[ratings.aspect_id == ratings.aspect_id.iloc[0]]
    for _, row in one.iterrows():
        others = one[one.judge_name != row.judge_name].judge_score
        assert row.panel_avg == pytest.approx(others.mean(), abs=1e-3)


def test_one_piece_of_work_is_one_performance(ratings):
    pieces = pieces_frame(ratings)
    assert not pieces.duplicated(["judge_name", "performance_id"]).any()
    assert (pieces.gap - (pieces.judge_score - pieces.panel_avg)).abs().max() < 1e-3


def test_pairs_have_the_model_features(pairs):
    assert set(FEATURES) <= set(pairs.columns)
    assert pairs.same_nation.isin([0, 1]).all()


def test_fairview_ranks_same_country_pairs_higher(pairs):
    e = pairs[pairs.eligible]
    same = e.same_nation.astype(bool)
    assert e[same].z.mean() > 1.0 > 0 > e[~same].z.mean() - 0.3
    assert roc_auc_score(same, e.z) > 0.8
    flagged = e[e.flagged]
    assert flagged.same_nation.mean() > 0.5          # most flags are same-country pairs
    assert (e[~same].z.abs() >= 2.5).mean() < 0.02   # few flags elsewhere


def test_models_are_tested_on_unseen_judges(pairs):
    e = pairs[pairs.eligible].reset_index(drop=True)
    train, test = split_by_judge(e)
    assert not set(train.judge) & set(test.judge)
    results = compare(train, test)
    for s in results.values():
        assert s["tp"] + s["fp"] + s["fn"] + s["tn"] == len(test)
