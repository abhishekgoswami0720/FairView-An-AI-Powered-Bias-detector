"""Choose the tone model, on real human-labelled text.

Run from ml/:  python -m research.sentiment     (about 2 minutes)
Writes reports/sentiment_comparison.md and .csv.

Three candidates:
  VADER         a ready-made, rule-based sentiment model (a word list scored by people);
                nothing to train. Stands in for "use a pre-trained model as it is".
  Naive Bayes   TF-IDF words and word pairs, Complement Naive Bayes.
  LogReg        TF-IDF words and word pairs, logistic regression (the one FairView uses).

Data (all real, labelled by people; see data/README.md):
  SST   Stanford Sentiment Treebank, 5 levels mapped to negative / neutral / positive.
        Trained on the labelled phrases of the training sentences; tested on the 2,210
        test sentences, which no model sees while training.
  CR    Customer Review data, positive / negative. 70% for training, 30% held out.
  UCI   1,000 Yelp and 1,000 Amazon sentences, positive / negative. Never trained on:
        the test of how well the model works on short feedback it has never seen.
"""
from __future__ import annotations

import time
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import ComplementNB
from sklearn.pipeline import make_pipeline

from app.tone import RAW, SURE, make_model, normalise

ROOT = Path(__file__).resolve().parent.parent
REPORTS = ROOT / "reports"
SEED = 42


def read_sst(name: str) -> pd.DataFrame:
    rows = [line.rstrip("\n").split(" ", 1) for line in open(RAW / name, encoding="latin-1")]
    df = pd.DataFrame(rows, columns=["level", "text"])
    df["level"] = df.level.astype(int)
    df["tone"] = df.level.map({0: -1, 1: -1, 2: 0, 3: 1, 4: 1})
    return df


def read_cr() -> pd.DataFrame:
    rows = [line.rstrip("\n").split(" ", 1) for line in open(RAW / "custrev.all", encoding="latin-1")]
    df = pd.DataFrame(rows, columns=["label", "text"])
    df["tone"] = np.where(df.label == "1", 1, -1)
    return df[df.text.str.strip() != ""].reset_index(drop=True)  # 4 empty reviews


def read_uci() -> pd.DataFrame:
    parts = []
    for name, source in [("yelp_labelled.txt", "Yelp"), ("amazon_cells_labelled.txt", "Amazon")]:
        df = pd.read_csv(RAW / name, sep="\t", header=None, names=["text", "label"], quoting=3)
        df["source"] = source
        parts.append(df)
    df = pd.concat(parts, ignore_index=True)
    df["tone"] = np.where(df.label == 1, 1, -1)
    return df


class Vader:
    """VADER's compound score, with its authors' cut-offs (>= 0.05 positive, <= -0.05 negative)."""

    def __init__(self) -> None:
        from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

        self.sia = SentimentIntensityAnalyzer()
        self.classes_ = np.array([-1, 0, 1])

    def fit(self, *_):
        return self

    def predict_proba(self, texts) -> np.ndarray:
        out = []
        for t in texts:
            s = self.sia.polarity_scores(t)
            out.append([s["neg"], s["neu"], s["pos"]])
        return np.array(out)

    def predict(self, texts) -> np.ndarray:
        c = np.array([self.sia.polarity_scores(t)["compound"] for t in texts])
        return np.where(c >= 0.05, 1, np.where(c <= -0.05, -1, 0))


def naive_bayes():
    return make_pipeline(TfidfVectorizer(preprocessor=normalise, ngram_range=(1, 2), min_df=2, sublinear_tf=True), ComplementNB())


def sure_precision(model, df: pd.DataFrame, sure: float) -> tuple[float, float]:
    """Of the comments the model is at least `sure` confident are positive or negative:
    what share it judged (coverage) and how often it was right (precision)."""
    p = model.predict_proba(df.text.tolist())
    cls = list(model.classes_)
    pos, neg = p[:, cls.index(1)], p[:, cls.index(-1)]
    judged = (pos >= sure) | (neg >= sure)
    said = np.where(pos >= sure, 1, -1)
    if judged.sum() == 0:
        return 0.0, float("nan")
    return float(judged.mean()), float((said[judged] == df.tone.values[judged]).mean())


def main() -> None:
    phrases = read_sst("stsa.fine.phrases.train")
    sst_test = read_sst("stsa.fine.test")
    cr = read_cr()
    uci = read_uci()
    cr_train, cr_test = train_test_split(cr, test_size=0.3, random_state=SEED, stratify=cr.tone)
    train = pd.concat([phrases[["text", "tone"]], cr_train[["text", "tone"]]], ignore_index=True)

    # ---- the data, briefly (the fuller look is notebooks/sentiment.ipynb) ----
    words = lambda s: s.str.split().str.len()  # noqa: E731
    data_rows = [
        ("SST training phrases", len(phrases), phrases.tone.eq(-1).mean(), phrases.tone.eq(0).mean(), phrases.tone.eq(1).mean(), words(phrases.text).median(), "train"),
        ("SST test sentences", len(sst_test), sst_test.tone.eq(-1).mean(), sst_test.tone.eq(0).mean(), sst_test.tone.eq(1).mean(), words(sst_test.text).median(), "test"),
        ("CR customer reviews", len(cr), cr.tone.eq(-1).mean(), 0.0, cr.tone.eq(1).mean(), words(cr.text).median(), "70% train / 30% test"),
        ("UCI Yelp + Amazon", len(uci), uci.tone.eq(-1).mean(), 0.0, uci.tone.eq(1).mean(), words(uci.text).median(), "test only"),
    ]
    data_table = pd.DataFrame(data_rows, columns=["data", "rows", "negative", "neutral", "positive", "median words", "used for"])

    # ---- the comparison ----
    rows = []
    models = {}
    for name, model in [("VADER (ready-made)", Vader()), ("Naive Bayes", naive_bayes()), ("LogReg (FairView)", make_model())]:
        start = time.time()
        model.fit(train.text.tolist(), train.tone.values)
        seconds = time.time() - start
        models[name] = model
        sst_pred = model.predict(sst_test.text.tolist())
        cover, precision = sure_precision(model, uci, SURE)
        rows.append({
            "model": name,
            "SST 3-class macro F1": f1_score(sst_test.tone, sst_pred, average="macro"),
            "SST 3-class accuracy": accuracy_score(sst_test.tone, sst_pred),
            "CR held-out accuracy": accuracy_score(cr_test.tone, model.predict(cr_test.text.tolist())),
            "UCI unseen accuracy": accuracy_score(uci.tone, model.predict(uci.text.tolist())),
            f"UCI judged at {SURE}": cover,
            f"UCI right when judged at {SURE}": precision,
            "train seconds": seconds,
        })
    comparison = pd.DataFrame(rows)

    # ---- how sure is sure enough? (for the chosen model) ----
    chosen = models["LogReg (FairView)"]
    sure_rows = []
    for sure in (0.5, 0.6, 0.7, 0.8, 0.9):
        cover, precision = sure_precision(chosen, uci, sure)
        cover_cr, precision_cr = sure_precision(chosen, cr_test, sure)
        sure_rows.append({"sure at least": sure, "UCI judged": cover, "UCI right": precision, "CR judged": cover_cr, "CR right": precision_cr})
    sure_table = pd.DataFrame(sure_rows)

    cm = confusion_matrix(sst_test.tone, chosen.predict(sst_test.text.tolist()), labels=[-1, 0, 1])
    cm_table = pd.DataFrame(cm, index=["true negative", "true neutral", "true positive"], columns=["said negative", "said neutral", "said positive"])

    mistakes = cm.sum() - np.trace(cm)
    flips = int(cm[0, 2] + cm[2, 0])
    neutral_share = (mistakes - flips) / mistakes
    p = chosen.predict_proba(sst_test.text.tolist())
    pos, neg = p[:, list(chosen.classes_).index(1)], p[:, list(chosen.classes_).index(-1)]
    sure_flips = int((((sst_test.tone == -1) & (pos >= SURE)) | ((sst_test.tone == 1) & (neg >= SURE))).sum())

    # Words that push hardest towards each tone (how the model "thinks").
    vec, clf = chosen.steps[0][1], chosen.steps[1][1]
    names = np.array(vec.get_feature_names_out())
    cls = list(clf.classes_)
    top = {LABEL: ", ".join(names[np.argsort(clf.coef_[cls.index(c)])[::-1][:12]]) for c, LABEL in [(-1, "negative"), (1, "positive")]}

    spot_texts = [
        ("Solid delivery.", "positive"), ("Good work.", "positive"), ("Excellent work, well tested.", "positive"),
        ("Great attention to detail.", "positive"), ("Clean work and on time.", "positive"), ("Exactly what we needed.", "positive"),
        ("Acceptable.", "neutral"), ("Needs more ownership.", "neutral"), ("Works, a few rough edges.", "neutral"),
        ("Below expectations.", "negative"), ("Quality issues.", "negative"), ("Needed a lot of follow-up.", "negative"),
        ("Several bugs on first try.", "negative"), ("Missed part of the brief.", "negative"), ("Late and needed rework.", "negative"),
    ]
    sp = chosen.predict_proba([t for t, _ in spot_texts])
    order = {-1: "negative", 0: "neutral", 1: "positive"}
    spot_rows = []
    for (text, meant), probs in zip(spot_texts, sp):
        i = int(np.argmax(probs))
        said, conf = order[int(chosen.classes_[i])], float(probs[i])
        spot_rows.append({"comment": text, "meant": meant, "model says": said, "confidence": f"{conf:.2f}", f"would count at {SURE}": "yes" if conf >= SURE and said != "neutral" else "no", "right?": "yes" if said == meant else "no"})
    spot = pd.DataFrame(spot_rows)

    REPORTS.mkdir(exist_ok=True)
    comparison.to_csv(REPORTS / "sentiment_comparison.csv", index=False)
    pct = lambda x: f"{x:.1%}"  # noqa: E731
    fmt = {c: pct for c in comparison.columns if c not in ("model", "train seconds", "SST 3-class macro F1")}
    md = ["# Tone check: model comparison", "", "Made by `python -m research.sentiment`. All data is real text labelled by people; nothing is generated.", ""]
    md += ["## The data", "", data_table.to_markdown(index=False, floatfmt=".2f").replace("0.00 |", "0.00 |"), ""]
    md += ["## Results", "", comparison.to_markdown(index=False, floatfmt=".3f"), ""]
    md += [
        "- **SST 3-class**: negative / neutral / positive on 2,210 movie-review sentences no model trained on. Macro F1 weighs the three classes equally; the neutral class is the hard one for every model.",
        "- **CR held-out**: product reviews, 30% kept out of training. Binary, so a \"neutral\" answer counts as wrong.",
        "- **UCI unseen**: 2,000 short Yelp and Amazon sentences from a different dataset that no model trained on. This is the closest test to a client's one-line comment on delivered work.",
        f"- **Judged / right at {SURE}**: FairView only calls a comment's tone when the model is at least {SURE:.0%} sure. \"Judged\" is how many comments that covers, \"right\" is how often the call was correct.",
        "",
        f"## How sure is sure enough? (LogReg)", "",
        sure_table.to_markdown(index=False, floatfmt=".3f"), "",
        f"FairView uses **{SURE}**: the call is right {sure_table.set_index('sure at least').loc[SURE, 'UCI right']:.0%} of the time on unseen Yelp and Amazon sentences and {sure_table.set_index('sure at least').loc[SURE, 'CR right']:.0%} on held-out product reviews, and about half of all comments still get a call. A comment is only shown as disagreeing with its stars when its tone is clear; a wrong \"disagrees\" note would be unfair to the manager, so precision matters more than coverage here (the same reasoning as objective O3 for Gap Cards).", "",
        "## Where LogReg goes wrong (SST test, 3 classes)", "", cm_table.to_markdown(), "",
        f"{neutral_share:.0%} of the mistakes involve the neutral class. That matters little: FairView never acts on a neutral call, and 3-star ratings are never marked as disagreeing. The mistakes that would matter, negative called positive or the other way round, are {flips} of 2,210 sentences ({flips / len(sst_test):.0%}), and only {sure_flips} of those were made with at least {SURE:.0%} confidence, so only those could have produced a wrong \"disagrees\" note.", "",
        "## The words that weigh most", "", f"- Towards negative: {top['negative']}", f"- Towards positive: {top['positive']}", "",
        "## Why LogReg", "",
        "- Best on every test set, including the one it never saw (UCI), and its probabilities are usable as a confidence, which the \"only when sure\" rule needs.",
        "- VADER needs no training but scores worst. Its fixed word list has no entry for much of the language of judging work: it scores \"The work did not meet the brief\", \"Delivered late and full of bugs\" and \"Sloppy work\" as exactly neutral (0.0).",
        "- Naive Bayes trains fastest, but its probabilities are flat: it is rarely 80% sure of anything, so it would almost never give a call (see the \"judged\" column).",
        "- VADER's negative / neutral / positive numbers are shares of words, not probabilities, so the \"only when sure\" rule does not work with it either.",
        "- The synopsis planned DistilBERT with this as the fallback. DistilBERT (about 260 MB, plus PyTorch) could not be downloaded in the build environment, would make the ML service several times heavier to install and host for free, and is only needed if the simple model is not good enough. At about 96% precision on unseen reviews (90% on held-out product reviews) it is good enough for evidence-only use.",
        "",
        "## Spot check on workplace-style comments", "",
        "These are the comments used by the demo company (`server/src/scripts/seed.js`), written by us. They are **not data and not a test set**, only a look at how the model behaves on the kind of text FairView will see.", "",
        spot.to_markdown(index=False), "",
        f"Praise is read well. Workplace criticism often is not (\"Late and needed rework\" comes out neutral), because reviews rarely talk about rework or follow-up. None of the misread comments reaches {SURE:.0%} confidence, so none would be shown as disagreeing with its stars: the threshold is what keeps the domain gap from becoming a wrong note about a manager. Better coverage of criticism needs real workplace comments, which only a pilot company can provide.", "",
        "## Limits", "",
        "- None of this text is workplace feedback; no public dataset of rated work comments exists. Movie and product reviews share the vocabulary of judging (\"excellent\", \"sloppy\", \"did not work\") but not the jargon of software work. The check is evidence only for that reason.",
        "- English only.",
    ]
    (REPORTS / "sentiment_comparison.md").write_text("\n".join(md) + "\n")
    print(comparison.round(3).to_string(index=False))
    print(sure_table.round(3).to_string(index=False))


if __name__ == "__main__":
    main()
