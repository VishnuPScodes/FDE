---
title: "Tokens, context windows and cost"
week: 10
module: llm-fundamentals
voice: zoya
---

## The CFO's question

At every customer, someone asks me what this will cost per month. In the next levels you'll work out one call, project a month and trim chat history so it fits.

## What a token is

Models don't read characters or words. They read tokens, chunks of text that are often part of a word. For English, a rule of thumb is about 4 characters per token. Hindi, Tamil and code often use more for the same meaning, so it's a rough guide.

You pay per token. Input (what you send) and output (what the model writes) have different prices, and output usually costs four to five times more. Prices are in US dollars per one million tokens.

## The context window

The context window is the model's desk: the most tokens it can handle in one call, your input and its answer together. Pile on too much and the API returns an error. So trim the oldest turns, keep the system prompt and leave room for the reply.

## A worked example

A Bengaluru fintech bot reads 900 input tokens and writes 250 per chat, at $0.10 input and $0.50 output per million:

```python
per_call = (900 * 0.10 + 250 * 0.50) / 1_000_000
print(per_call)               # 0.000215
print(per_call * 2000 * 30)   # 12.9  -> dollars a month at 2,000 chats a day
```

The same traffic on a $4 / $20 model costs $516 a month. Same feature, forty times the bill.

## Common mistakes

Rounding tokens down undercounts: `len(text) // 4` turns 10 characters into 2 tokens, not 3. Use `math.ceil`.

One price for both input and output gives a number that looks fine and is wrong.

Forgetting to reserve output space. Fill the whole window with history and you get an error like `maximum context length is 8192 tokens. However, you requested 8400 tokens`.

## On the job

Answer the CFO from token counts in a few minutes, and show the cheaper model that is good enough.
