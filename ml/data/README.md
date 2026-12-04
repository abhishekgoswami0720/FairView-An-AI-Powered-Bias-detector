# FairView dataset

Two CSV files, made by `python -m sim.dataset` (run from `ml/`). The same seed (7) always gives the same files.

| File | Rows | One row is |
| --- | ---: | --- |
| `ratings.csv` | 32,400 | one piece of work rated by both the manager and the client |
| `pairs.csv` | 2,160 | one manager-employee pair, with the features the models use |

## Source: synthetic, and why

No public dataset has what FairView needs: **a manager's rating and a client's rating of the same piece of work, plus the truth about which manager was unfair.** Real appraisal data is private, and even inside a company nobody knows for certain which ratings were unfair, so there would be no labels to measure accuracy against.

So the data comes from a simulator (`sim/simulate.py`) where the truth is known by construction. It is the standard way to test a detector when ground truth can't be collected. What it can show is whether the method works and how to set it. It cannot show how real managers and clients behave; only a pilot with a real company can.

## How one synthetic company is made

60 companies, each with 6 managers, 6 employees per manager and 2 clients per manager. Every employee has 15 pieces of work rated by both sides.

| Element | How it is drawn |
| --- | --- |
| Employee's true quality | normal, mean 3.6 stars, spread 0.5 |
| Manager strictness (same for all his people) | normal, mean 0, spread 0.3 stars |
| Client strictness | normal, mean 0, spread 0.25 stars |
| Biased pairs | 15% of pairs; the manager adds or removes 1 star for that one person (half up, half down) |
| Random noise on each rating | normal, spread 0.55 stars, for managers and clients alike |
| Final rating | true quality + strictness (+ bias) + noise, rounded to 1-5 stars |

## `ratings.csv` columns

| Column | Meaning |
| --- | --- |
| `company`, `manager`, `employee` | ids (made unique across companies) |
| `piece` | the piece of work's number for that employee (1-15) |
| `manager_stars`, `client_stars` | the two ratings, 1-5 |
| `gap` | `manager_stars - client_stars` |
| `bias` | the truth: `-1` the manager rates this person down on purpose, `+1` up, `0` fair |

## `pairs.csv` columns

| Column | Meaning |
| --- | --- |
| `n` | rated pieces of work for the pair |
| `mean_gap` | the pair's average gap |
| `relative_gap` | `mean_gap` minus the same manager's average gap with his other employees |
| `gap_std` | spread of the pair's gaps |
| `big_gap_share` | share of pieces of work with a gap of 2 stars or more |
| `manager_avg`, `client_avg` | average stars from each side |
| `abs_mean_gap`, `abs_relative_gap` | engineered: absolute values, because bias goes both ways |
| `eligible` | the pair has enough data for a z-score (10 pieces, and 10 for the manager's others) |
| `z` | FairView's z-score |
| `flagged` | `|z| >= 2.5`: FairView would raise a Gap Card |
| `pattern_score` | Isolation Forest score (0.5 is ordinary, higher is unusual) |
| `biased` | the label: 1 if the manager is biased for or against this person |

Exploration of this data: [`../notebooks/eda.ipynb`](../notebooks/eda.ipynb).
