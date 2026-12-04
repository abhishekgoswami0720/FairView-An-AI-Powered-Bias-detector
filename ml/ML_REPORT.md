# FairView: machine learning implementation

How the gap analysis works, from the data to the app, in eight parts, plus a ninth on the second model, the tone check. Every number here comes from a script in this folder, run on **real data**, and can be reproduced with the commands in part 6.

**Short version:** for each piece of work, *gap = manager's rating − client's rating*. A **z-score** compares one employee's gaps with the same manager's gaps for his other employees, and raises a Gap Card at |z| ≥ 2.5. **Isolation Forest** sorts the cards. Tested on 136,861 real judging scores, without being told anyone's nationality, FairView singled out judges scoring skaters from their own country, a documented bias: 8 of the 10 pairs it flagged were same-country, while only 0.3% of the other pairs were flagged. Trained models with labels did not beat it.

---

## 1. Dataset and its source

- **What the app analyses:** one record per piece of work rated by both sides: `(manager, employee, manager's rating, client's rating)`. In the app these come from the PostgreSQL database (Supabase).
- **What the method is built and tested on:** real scores from the **International Skating Union (ISU)**, 17 international figure skating competitions (Grand Prix events and Finals 2016-2017, and the 2017 European, Four Continents and World Championships). Published by the ISU as PDFs, extracted to CSV by **BuzzFeed News**, licence **CC BY 4.0**. Raw files: [`data/raw/`](data/raw/). Full description and columns: [`data/README.md`](data/README.md).
- **Size:** 136,861 element grades from 214 judges (43 countries) for 319 skaters (49 countries), in 1,726 performances. Built into [`data/pieces.csv`](data/pieces.csv) (15,526 judge × performance rows) and [`data/pairs.csv`](data/pairs.csv) (7,595 judge-skater pairs) by [`research/dataset.py`](research/dataset.py).
- **Why this data:** companies don't publish appraisals, and no public dataset has a manager's and a client's rating of the same work. Skating has the same structure with real people:

| FairView | In the skating data |
| --- | --- |
| Manager, the rater being checked | One judge |
| Employee | One skater |
| Client, an independent view of the same work | The average of the *other* judges on the same elements |
| One piece of work | One performance |
| Known source of bias (only to check results) | Judge and skater from the same country, documented in research and press |

- **Limit:** this is real rater bias in sport, not in a workplace. The label marks a known source of bias, not proof in every pair. How managers and clients behave can only be measured with a company (a pilot).

## 2. Data preprocessing and feature engineering

| Step | What and why | Where |
| --- | --- | --- |
| Join 5 raw tables | Scores → elements → performances → judges → judges' countries. Every score matched (0 unmatched) | `research/dataset.py` |
| Keep technical elements only | Graded -3 to +3 by every judge, like a star rating of one piece of work; program components use a different scale | `research/dataset.py` |
| **Leave-one-out panel average** | The "client" is the average of the *other* judges, so a judge never counts towards his own comparison | `research/dataset.py` |
| **One performance = one piece of work** | A judge's grades within one performance move together (ICC 0.19, EDA part 3); counting each element as separate evidence over-flags (part 7) | `research/dataset.py` |
| **Gap** = judge − panel | The core signal | both |
| Group by judge-skater pair, minimum data | 3 performances per pair here (10 pieces of work in the app), 10 for the judge's other skaters | `app/analysis.py` |
| **Relative gap** = pair's gap − same judge's gap for his others | Removes a judge (manager) who is harsh or generous with everyone | `app/analysis.py` |
| Spread floor of 0.5 | Stops a pair with identical gaps from getting an infinite z-score | `app/analysis.py` |
| Leave-out rounds (up to 3) | The most extreme flagged person of each manager is removed from colleagues' comparison, so one favourite can't distort the rest | `app/analysis.py` |
| **Engineered features** for the trained models: `gap_std`, `big_gap_share`, `manager_avg`, `client_avg`, `abs_mean_gap`, `abs_relative_gap` | Bias can go up or down; absolute values let a linear model see "far from zero either way" | `research/dataset.py` |
| Standard scaling | Logistic Regression only, fitted on training data inside a pipeline | `research/train_models.py` |

## 3. Exploratory data analysis

Notebook with charts and outputs: [`notebooks/eda.ipynb`](notebooks/eda.ipynb). Findings:

1. **Clean data:** no missing values, no duplicate scores, all grades between -3 and +3, panels of 9 judges.
2. **Skewed scale:** most grades are +1 or +2 (mean 0.70), so a judge must be compared with the panel on the same work, never with a fixed number.
3. **Elements of one performance are not independent:** intraclass correlation 0.19; about 9 elements carry the evidence of about 3.6. Hence one performance = one piece of work.
4. **The bias is visible:** on same-country performances the judge is **+0.25** grades above the other judges; on the rest, -0.02.
5. **Judges differ in strictness:** a judge's average gap with other countries' skaters ranges from -0.43 to +0.33 grades, so a fixed "half a grade" rule would flag strict or generous judges.
6. **Comparing with the same judge's other skaters** narrows the other pairs (spread 0.226 → 0.200) and pushes same-country pairs further out (+0.317).
7. **z-score:** same-country pairs average +1.36, others -0.11.
8. **Feature correlation with the label:** the signed relative gap is strongest (0.50).

## 4. Machine learning algorithms implemented

| Algorithm | Type | Where | Role |
| --- | --- | --- | --- |
| **z-score test** (Welch-style standard error) with leave-out rounds | Statistical test, no training | `app/analysis.py` | **Raises a Gap Card** at \|z\| ≥ 2.5 |
| **Isolation Forest** (scikit-learn, 200 trees, 6 features) | Unsupervised anomaly detection | `app/analysis.py` | **Sorts** cards by how unusual the pair looks (0.5 ordinary, higher unusual) |
| Naive rule: \|average gap\| ≥ 0.5 grade | Baseline | `research/` | Comparison only |
| **Logistic Regression** (balanced classes, scaled features) | Supervised | `research/train_models.py` | Benchmark: what training on labels would add |
| **Random Forest** (300 trees, min leaf 5, balanced classes) | Supervised | `research/train_models.py` | Benchmark |

```
z = (mean gap of this employee − mean gap of the manager's other employees)
    / sqrt( s1²/n1 + s2²/n2 )          s = spread of each group (at least 0.5), n = pieces of work
```

## 5. Justification for the algorithm selection

- **It compares a rater with himself.** A judge or manager who is strict with everyone raises nothing; one who treats *one* person differently from how others see that person's work does. On real data, the naive rule that ignores this flagged 3.3% of other pairs for a lift of 4.9x; the z-score flagged 0.3% for a lift of 27x.
- **It needs no labels.** No company knows which of its ratings were unfair. The z-score found the home-country bias without being told anyone's country.
- **Training doesn't beat it.** Given real labels, at the same 5% false-alarm rate, the z-score found 59% of same-country pairs on unseen judges; Logistic Regression 49%, Random Forest 37% (part 7).
- **It is explainable.** The result reads as one sentence, such as "this manager rates Priya well below what clients give her, while he rates his others close to clients", which HR can check and challenge.
- **Isolation Forest only sorts.** On real data it barely separates same-country pairs (AUC 0.65): it finds pairs that look unusual in general, not a rater treating one person differently.
- **Threshold 2.5:** at 2.0, 1.8% of other pairs were flagged; at 2.5, 0.3%. A card about a real person must rarely be wrong.

## 6. Model training and testing

- **z-score:** nothing to train. Tested on all 878 judge-skater pairs with enough data ([`research/evaluate.py`](research/evaluate.py)).
- **Isolation Forest:** unsupervised, fitted fresh on the pairs each time the analysis runs.
- **Supervised models** ([`research/train_models.py`](research/train_models.py)), label = same country:
  - **Training set:** 65 judges, 606 pairs (71 same-country). **Test set:** 28 *other* judges, 272 pairs (41 same-country).
  - The split is **by judge**, never by pair, so a model can't succeed by memorising one judge's habits.
  - **5-fold cross-validation** with `GroupKFold` by judge.
- **Automated tests:** 22 in [`tests/`](tests/), including checks on the real data (joins, leave-one-out panel, one row per performance, and that FairView ranks same-country pairs higher). They run on every push.

Reproduce everything (about 20 seconds):

```bash
cd ml
pip install -r requirements-notebook.txt
python -m research.dataset        # data/pieces.csv, data/pairs.csv (and data/scores.csv)
python -m research.evaluate       # reports/evaluation.md
python -m research.train_models   # reports/model_comparison.md
python -m pytest                  # 28 tests (the tone tests build the tone model once, about 20 s)
python -m research.sentiment     # reports/sentiment_comparison.md (the tone check, part 9)
jupyter notebook notebooks/eda.ipynb
jupyter notebook notebooks/sentiment.ipynb
```

## 7. Model comparison and evaluation metrics

**Metrics:** precision, recall, F1, false-alarm rate, AUC, recall at a fixed 5% false-alarm rate, confusion matrices, and lift (how many times more often same-country pairs are flagged than others). **Precision is a lower bound and false alarms an upper bound**, because the label doesn't capture every bias.

All 878 pairs ([`reports/evaluation.md`](reports/evaluation.md)):

| Method | Pairs flagged | Same-country flagged | Other pairs flagged | Lift | Precision |
| --- | ---: | ---: | ---: | ---: | ---: |
| **z-score (FairView)** | 10 | 7.1% | 0.3% | 27x | 80% |
| Naive gap ≥ 0.5 | 43 | 16.1% | 3.3% | 4.9x | 42% |
| Isolation Forest ≥ 0.6 | 10 | 3.6% | 0.8% | 4.6x | 40% |

Unseen test judges ([`reports/model_comparison.md`](reports/model_comparison.md)):

| Method | Needs labels? | Found at 5% false alarms | AUC (5-fold CV) | Recall / false alarms at its own cut-off |
| --- | --- | ---: | --- | --- |
| **z-score (FairView)** | no | **59%** | 0.889 ± 0.042 | 2% / 0% |
| Naive gap ≥ 0.5 | no | 56% | | 17% / 3% |
| Isolation Forest ≥ 0.6 | no | 10% | | 2% / 1% |
| Logistic Regression | yes | 49% | 0.897 ± 0.026 | 78% / 26% |
| Random Forest | yes | 37% | 0.870 ± 0.018 | 80% / 22% |

What these say:
- **The z-score ranks as well as trained models** (AUC about 0.89) and finds the most at a fixed false-alarm rate, with no labels.
- **At 2.5 it is very cautious on this data** (few flags) because a judge sees a skater only about 3 times. In the app a pair needs 10 rated pieces of work before it is judged.
- **Counting elements instead of performances breaks it:** treating each element as a separate piece of work, 14.1% of other pairs get flagged and the lift falls to 2.7x. Lesson for the product: count each real deliverable once (logged in Decision.md).
- **Small numbers:** 10 flagged pairs and 41 same-country test pairs. The percentages are indicative, and the cross-validation spread shows how much they move.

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

- **The same `analyse()` function** runs in the app and in every real-data experiment here, so the evaluation tests the code HR actually relies on.
- **Separate service:** Python (FastAPI) for the ML, Node for the app, joined by one HTTP call.
- **Batching:** several client ratings in a row lead to one run.
- **No repeated cards:** a pair with a card is not flagged again until 5 more pieces of work are rated.
- **Failure-safe:** if the ML service is down, the run is recorded as failed and the app keeps working.
- **Security:** the service checks a shared API key, and only the Node API calls it.
- **Tone check:** after each run, the API also sends rating comments to `POST {ML_URL}/tone` (part 9).
- Code path in detail: [`../flow.md`](../flow.md). Decisions: [`../Decision.md`](../Decision.md) (D-52 to D-55, D-67, D-70, D-71, D-77).

---

## 9. Second model: the tone check (sentiment analysis)

**What it does.** A manager who writes *"Excellent work, well tested"* and gives 2 stars has said two different things. The tone check reads each rating's comment and tells HR, on the Gap Card, when the words clearly go against the stars. It is evidence only: it never raises a Gap Card, and managers and employees never see it.

| Viva point | For the tone check |
| --- | --- |
| **Dataset and source** | Real text labelled by people, no generated data: the **Stanford Sentiment Treebank** (156,817 labelled phrases of movie-review sentences, 5 levels), the **Customer Review** data (3,771 product-review sentences, positive/negative, Hu and Liu 2004), and the **UCI Sentiment Labelled Sentences** (1,000 Yelp + 1,000 Amazon sentences, CC BY 4.0), kept apart as an unseen test. Sources, commits and licences: [`data/README.md`](data/README.md). |
| **Preprocessing and features** | 5 SST levels mapped to negative / neutral / positive; 4 empty CR reviews dropped; `normalise()` lower-cases and spells `n't` as `not` (SST is stored as `do n't`, real comments say `don't`; without this the default tokenizer loses every negation); features are TF-IDF weights of words and word pairs (min. 2 occurrences, sublinear term frequency). |
| **EDA** | [`notebooks/sentiment.ipynb`](notebooks/sentiment.ipynb): data quality and train/test overlap (0.1-0.3%), label balance, text length (comments are short, so the model trains on SST's phrases), the negation problem, the words that carry tone in each dataset. |
| **Algorithms** | VADER (a ready-made, rule-based model: a word list scored by people), TF-IDF + Complement Naive Bayes, TF-IDF + logistic regression (3 classes, balanced class weights). |
| **Why logistic regression** | Best on every test, including the unseen one, and its probabilities work as a confidence, which the "only when sure" rule needs. VADER scores "Delivered late and full of bugs" as exactly neutral and has no confidence; Naive Bayes is rarely 80% sure of anything. The synopsis planned DistilBERT with this model as the fallback: DistilBERT could not be downloaded in the build environment, would add about 260 MB plus PyTorch to a service meant for free hosting, and is not needed at this precision. |
| **Training and testing** | Trained on SST training phrases + 70% of CR; tested on the 2,210 SST test sentences, the other 30% of CR, and all 2,000 UCI sentences, which no model sees in training. The deployed model is trained the same way on all of CR. |
| **Comparison and metrics** | [`reports/sentiment_comparison.md`](reports/sentiment_comparison.md). Logistic regression: SST 3-class macro F1 0.60 (VADER 0.48, Naive Bayes 0.57); UCI unseen accuracy 80% (VADER 67%, NB 73%). The metric that matters for FairView is **precision when sure**: at 80% confidence its calls are right **96%** of the time on the unseen UCI sentences and **90%** on held-out product reviews, and it makes a call on about half of all comments. |
| **Integration** | `ml/app/tone.py`, `POST /tone` in `ml/app/main.py`. The model is built in the background at start-up and cached; the API's `updateTones()` sends unjudged comments after each gap analysis run and stores the result in `rating_tones`; HR sees a count and a note per comment on the Gap Card. |

**Limits, honestly.** None of the training text is workplace feedback; no public dataset of rated work comments exists. The model reads praise well, but much workplace criticism ("Late and needed rework") comes out neutral below the threshold, so today it mostly catches *praise with low stars*. The 80% threshold keeps those misses silent instead of wrong. Retraining on real comments from a pilot company is the fix.
