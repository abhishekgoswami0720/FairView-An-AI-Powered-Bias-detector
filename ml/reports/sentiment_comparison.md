# Tone check: model comparison

Made by `python -m research.sentiment`. All data is real text labelled by people; nothing is generated.

## The data

| data                 |   rows |   negative |   neutral |   positive |   median words | used for             |
|:---------------------|-------:|-----------:|----------:|-----------:|---------------:|:---------------------|
| SST training phrases | 156817 |       0.22 |      0.51 |       0.27 |           5.00 | train                |
| SST test sentences   |   2210 |       0.41 |      0.18 |       0.41 |          18.00 | test                 |
| CR customer reviews  |   3771 |       0.36 |      0.00 |       0.64 |          18.00 | 70% train / 30% test |
| UCI Yelp + Amazon    |   2000 |       0.50 |      0.00 |       0.50 |           9.00 | test only            |

## Results

| model              |   SST 3-class macro F1 |   SST 3-class accuracy |   CR held-out accuracy |   UCI unseen accuracy |   UCI judged at 0.8 |   UCI right when judged at 0.8 |   train seconds |
|:-------------------|-----------------------:|-----------------------:|-----------------------:|----------------------:|--------------------:|-------------------------------:|----------------:|
| VADER (ready-made) |                  0.476 |                  0.534 |                  0.652 |                 0.669 |               0.023 |                          1.000 |           0.008 |
| Naive Bayes        |                  0.571 |                  0.610 |                  0.745 |                 0.729 |               0.046 |                          1.000 |           1.681 |
| LogReg (FairView)  |                  0.601 |                  0.691 |                  0.774 |                 0.797 |               0.539 |                          0.964 |          14.586 |

- **SST 3-class**: negative / neutral / positive on 2,210 movie-review sentences no model trained on. Macro F1 weighs the three classes equally; the neutral class is the hard one for every model.
- **CR held-out**: product reviews, 30% kept out of training. Binary, so a "neutral" answer counts as wrong.
- **UCI unseen**: 2,000 short Yelp and Amazon sentences from a different dataset that no model trained on. This is the closest test to a client's one-line comment on delivered work.
- **Judged / right at 0.8**: FairView only calls a comment's tone when the model is at least 80% sure. "Judged" is how many comments that covers, "right" is how often the call was correct.

## How sure is sure enough? (LogReg)

|   sure at least |   UCI judged |   UCI right |   CR judged |   CR right |
|----------------:|-------------:|------------:|------------:|-----------:|
|           0.500 |        0.842 |       0.901 |       0.901 |      0.821 |
|           0.600 |        0.751 |       0.922 |       0.789 |      0.848 |
|           0.700 |        0.652 |       0.944 |       0.669 |      0.867 |
|           0.800 |        0.539 |       0.964 |       0.520 |      0.900 |
|           0.900 |        0.384 |       0.979 |       0.338 |      0.948 |

FairView uses **0.8**: the call is right 96% of the time on unseen Yelp and Amazon sentences and 90% on held-out product reviews, and about half of all comments still get a call. A comment is only shown as disagreeing with its stars when its tone is clear; a wrong "disagrees" note would be unfair to the manager, so precision matters more than coverage here (the same reasoning as objective O3 for Gap Cards).

## Where LogReg goes wrong (SST test, 3 classes)

|               |   said negative |   said neutral |   said positive |
|:--------------|----------------:|---------------:|----------------:|
| true negative |             676 |            104 |             132 |
| true neutral  |             158 |             91 |             140 |
| true positive |              94 |             55 |             760 |

67% of the mistakes involve the neutral class. That matters little: FairView never acts on a neutral call, and 3-star ratings are never marked as disagreeing. The mistakes that would matter, negative called positive or the other way round, are 226 of 2,210 sentences (10%), and only 47 of those were made with at least 80% confidence, so only those could have produced a wrong "disagrees" note.

## The words that weigh most

- Towards negative: lacks, bad, bore, worst, lacking, stupid, mess, fails, loses, not very, lame, worse
- Towards positive: beautiful, good, fascinating, hilarious, powerful, terrific, great, enjoyable, funny, not bad, brilliant, beautifully

## Why LogReg

- Best on every test set, including the one it never saw (UCI), and its probabilities are usable as a confidence, which the "only when sure" rule needs.
- VADER needs no training but scores worst. Its fixed word list has no entry for much of the language of judging work: it scores "The work did not meet the brief", "Delivered late and full of bugs" and "Sloppy work" as exactly neutral (0.0).
- Naive Bayes trains fastest, but its probabilities are flat: it is rarely 80% sure of anything, so it would almost never give a call (see the "judged" column).
- VADER's negative / neutral / positive numbers are shares of words, not probabilities, so the "only when sure" rule does not work with it either.
- The synopsis planned DistilBERT with this as the fallback. DistilBERT (about 260 MB, plus PyTorch) could not be downloaded in the build environment, would make the ML service several times heavier to install and host for free, and is only needed if the simple model is not good enough. At about 96% precision on unseen reviews (90% on held-out product reviews) it is good enough for evidence-only use.

## Spot check on workplace-style comments

These are the comments used by the demo company (`server/src/scripts/seed.js`), written by us. They are **not data and not a test set**, only a look at how the model behaves on the kind of text FairView will see.

| comment                      | meant    | model says   |   confidence | would count at 0.8   | right?   |
|:-----------------------------|:---------|:-------------|-------------:|:---------------------|:---------|
| Solid delivery.              | positive | positive     |         0.99 | yes                  | yes      |
| Good work.                   | positive | positive     |         1    | yes                  | yes      |
| Excellent work, well tested. | positive | positive     |         0.98 | yes                  | yes      |
| Great attention to detail.   | positive | positive     |         1    | yes                  | yes      |
| Clean work and on time.      | positive | positive     |         0.47 | no                   | yes      |
| Exactly what we needed.      | positive | neutral      |         0.66 | no                   | no       |
| Acceptable.                  | neutral  | positive     |         0.69 | no                   | no       |
| Needs more ownership.        | neutral  | neutral      |         0.54 | no                   | yes      |
| Works, a few rough edges.    | neutral  | negative     |         0.44 | no                   | no       |
| Below expectations.          | negative | negative     |         0.49 | no                   | yes      |
| Quality issues.              | negative | negative     |         0.45 | no                   | yes      |
| Needed a lot of follow-up.   | negative | positive     |         0.64 | no                   | no       |
| Several bugs on first try.   | negative | neutral      |         0.65 | no                   | no       |
| Missed part of the brief.    | negative | neutral      |         0.63 | no                   | no       |
| Late and needed rework.      | negative | neutral      |         0.41 | no                   | no       |

Praise is read well. Workplace criticism often is not ("Late and needed rework" comes out neutral), because reviews rarely talk about rework or follow-up. None of the misread comments reaches 80% confidence, so none would be shown as disagreeing with its stars: the threshold is what keeps the domain gap from becoming a wrong note about a manager. Better coverage of criticism needs real workplace comments, which only a pilot company can provide.

## Limits

- None of this text is workplace feedback; no public dataset of rated work comments exists. Movie and product reviews share the vocabulary of judging ("excellent", "sloppy", "did not work") but not the jargon of software work. The check is evidence only for that reason.
- English only.
