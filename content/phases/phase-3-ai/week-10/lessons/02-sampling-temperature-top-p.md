---
title: "Sampling: temperature and top-p"
week: 10
module: llm-fundamentals
voice: zoya
---

## Why two answers differ

Ask a model the same thing twice and you may get two replies. Two knobs you'll see in APIs control that. You'll build both: softmax turns raw scores into probabilities, then top-p filters them.

## Logits and softmax

At each step the model gives every possible next token a score called a logit. Softmax turns scores into probabilities that add up to 1. Bigger score, bigger share.

Temperature divides the logits before softmax. It is like a nervousness dial. Low, such as 0.2, widens the gaps, so the top token wins almost every time. High, such as 1.5, flattens them, so rarer tokens appear more. Temperature 0 is greedy: always take the top one.

## Top-p

Top-p, also called nucleus sampling, sorts tokens from most to least likely and keeps them until their probabilities add up to at least `p`. The rest are dropped. With `p = 0.8`, the long tail of strange tokens is never picked.

## A small example

```python
logits = {"refund": 2.0, "sorry": 1.0, "hello": 0.0}
softmax(logits, 1.0)  # {'refund': 0.6652, 'sorry': 0.2447, 'hello': 0.09}
softmax(logits, 0.5)  # {'refund': 0.8668, 'sorry': 0.1173, 'hello': 0.0159}
```

Halving the temperature moved "refund" from 67% to 87%.

## Common mistakes

Multiplying by temperature instead of dividing. Your low temperature then makes output more random.

`math.exp(1000)` gives `OverflowError: math range error`. Subtract the largest logit first. The answer doesn't change, because softmax only cares about differences.

Floating point sums. `0.7 + 0.1` prints as `0.7999999999999999`, so `total >= 0.8` can fail. Allow a tiny tolerance.

## On the job

For extraction, classification and support, use a low temperature so the same input gives nearly the same output each time. Don't promise a customer identical replies, even at 0. Save higher values for marketing drafts. Some newer models fix sampling and reject custom values, so read the provider's docs before tuning.
