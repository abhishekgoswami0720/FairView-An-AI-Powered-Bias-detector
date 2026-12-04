# FairView dataset: real judging scores

## Source

| | |
| --- | --- |
| **What** | Every judge's score for every element of every performance at 17 major international figure skating competitions: the Grand Prix events and Finals of 2016 and 2017, and the 2017 European, Four Continents and World Championships (October 2016 to December 2017) |
| **Who made it** | The scores are published by the International Skating Union (ISU) as PDF "protocols". BuzzFeed News extracted them into CSV files and matched each judge to their country. |
| **Where** | [BuzzFeedNews/figure-skating-scores](https://github.com/BuzzFeedNews/figure-skating-scores) (commit `6aacc68`): `judge-scores.csv`, `judged-aspects.csv`, `performances.csv`. [BuzzFeedNews/2018-02-figure-skating-analysis](https://github.com/BuzzFeedNews/2018-02-figure-skating-analysis) (commit `75f11db`): `judges.csv`, `judge-country.csv`. |
| **Licence** | Data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), credit BuzzFeed News. Copied unchanged into `raw/`. |

## Why this data

FairView needs **two independent ratings of the same piece of work, from people in different roles, plus a known source of bias** to check its results. Companies don't publish appraisals, and no public dataset pairs a manager's rating with a client's rating of the same work.

Skating judging has the same structure, with real people and real scores:

| FairView | In this data |
| --- | --- |
| Manager, the one rater being checked | One judge |
| Employee | One skater (or pair, or dance couple) |
| Client, an independent view of the same work | The average of the **other** judges on the same elements |
| One piece of work | One performance (a short or free program) |
| A known source of bias, used only to check results | The judge and the skater are from the same country. Home-country bias in skating judging is documented in research (e.g. Zitzewitz) and was reported by BuzzFeed News in 2018. |

**Limits.** This is real rater bias, but in sport, not in a workplace. The label marks a *known source* of bias; not every same-country pair is biased, and other biases (rivalries, alliances) are not labelled. How managers and clients behave can only be measured with a company.

## Files

Built by `python -m research.dataset` (run from `ml/`, about 5 seconds).

| File | Rows | One row is | In git? |
| --- | ---: | --- | --- |
| `raw/*.csv` | | the source files, unchanged | yes (5.8 MB) |
| `pieces.csv` | 15,526 | one judge's view of one performance: **the main dataset** | yes |
| `pairs.csv` | 7,595 | one judge-skater pair, with FairView's outputs and the model features | yes |
| `scores.csv` | 136,861 | one judge's grade for one element | no (20 MB, rebuilt from `raw/`) |

Only **technical elements** are used: each gets a grade of execution from -3 to +3 from every judge, which is the closest match to a 1-5 star rating of one piece of work. Program component scores (a different 0-10 scale) are left out.

### `pieces.csv`

| Column | Meaning |
| --- | --- |
| `competition`, `program`, `performance_id` | which performance |
| `judge_name`, `judge_country` | the judge (the "manager") |
| `skater`, `skater_nation` | the skater (the "employee") |
| `elements` | how many elements were graded in the performance |
| `judge_score` | the judge's average grade over those elements |
| `panel_avg` | the other judges' average over the same elements (the "client"; the judge himself is left out) |
| `gap` | `judge_score - panel_avg` |
| `same_nation` | 1 if judge and skater are from the same country (the label) |

### `pairs.csv`

FairView's own analysis (`app/analysis.py`) run on `pieces.csv`, one row per judge-skater pair: `n` (performances), `mean_gap`, `relative_gap` (the pair's gap minus the judge's gap with his other skaters), `gap_std`, `big_gap_share`, `manager_avg`, `client_avg`, engineered `abs_mean_gap` and `abs_relative_gap`, then FairView's `eligible`, `z`, `flagged`, `direction`, `pattern_score`, and the label `same_nation`. A pair is `eligible` with 3 or more performances (the app needs 10 pieces of work; a judge sees the same skater only about twice here).

Exploration: [`../notebooks/eda.ipynb`](../notebooks/eda.ipynb).

---

# Tone-check data: real text labelled by people

Used by the tone check (`app/tone.py`): does a rating's comment sound like its stars? Copied unchanged into `raw/sentiment/` (8.4 MB).

| File | What | Rows | Labels | Used for |
| --- | --- | ---: | --- | --- |
| `stsa.fine.phrases.train` | **Stanford Sentiment Treebank (SST)**: every labelled phrase of the 8,544 training sentences (movie reviews), Socher et al., 2013 | 156,817 | 5 levels | training |
| `stsa.fine.train`, `.dev`, `.test` | SST sentences | 8,544 / 1,101 / 2,210 | 5 levels | test (`.test`); EDA |
| `custrev.all` | **Customer Review data (CR)**: sentences from reviews of cameras, MP3 players and other products, Hu and Liu, 2004 | 3,775 (4 empty, dropped) | positive / negative | training (research: 70/30 split) |
| `yelp_labelled.txt`, `amazon_cells_labelled.txt` | **UCI Sentiment Labelled Sentences**: 1,000 Yelp and 1,000 Amazon review sentences, Kotzias et al., 2015 | 2,000 | positive / negative | **unseen test only** |

SST levels map to tone as: very negative and negative → negative, neutral → neutral, positive and very positive → positive.

**Where from:**
- SST and CR: [harvardnlp/sent-conv-torch](https://github.com/harvardnlp/sent-conv-torch) (commit `d61ded0`, MIT licence), which packages them as used in Kim (2014). Originals: [nlp.stanford.edu/sentiment](https://nlp.stanford.edu/sentiment/) and [Bing Liu's opinion mining page](https://www.cs.uic.edu/~liub/FBS/sentiment-analysis.html), both released by their authors for research.
- UCI: [athrvkk/UCI-Sentiment-Analysis](https://github.com/athrvkk/UCI-Sentiment-Analysis) (commit `122d636`, MIT), a copy of the [UCI Machine Learning Repository dataset](https://archive.ics.uci.edu/dataset/331/sentiment+labelled+sentences) (CC BY 4.0).

**Limits.** None of this is feedback on delivered work: no public dataset of rated work comments exists. Reviews are people judging something they received, the closest real stand-in. English only.

Exploration: [`../notebooks/sentiment.ipynb`](../notebooks/sentiment.ipynb). Model comparison: [`../reports/sentiment_comparison.md`](../reports/sentiment_comparison.md).
