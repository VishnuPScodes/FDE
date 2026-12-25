---
title: "Prompt caching and batch requests"
week: 10
module: api-patterns
voice: zoya
---

## Paying twice for the same page

Many apps send the same long opening on every call: a system prompt, tool definitions, a 6,000-token rulebook. I've watched that bill. You'll work out when caching saves money, and build a batch file for overnight jobs.

## Prompt caching

Caching lets the provider reuse its work on that prefix, like keeping a book open at the right page. The first call writes the cache and costs a little more. Later calls read it for a small fraction of the price, often around 10%.

It only hits when the prefix is byte-for-byte identical. A timestamp in the system prompt, or tool JSON with keys in another order, breaks it silently. You pay full price and nothing warns you. So put fixed text first, sort JSON keys and put the changing question last.

```python
without, with_cache = caching_cost(6000, 200, calls=1000, input_usd_per_m=4.0)
print(without, with_cache)   # 24.8 3.2276
```

## Batch requests

If nobody is waiting for the answer, use a batch API. You upload a file of requests, each with your own `custom_id`, and collect results later, usually within a day. Batches are often about half price.

Results come back in any order and some fail. Match them by `custom_id`, and keep a row for every input, failed ones included.

## Common mistakes

`datetime.now()` or a request ID at the top of the system prompt. Your hit rate drops to zero.

Caching a prefix you use once. The write costs more than a normal call.

Matching batch results by position. You tag the wrong complaint, and the numbers look fine until a customer calls.

## On the job

A Kerala logistics company tagging 5,000 complaints overnight doesn't need instant answers. Batching plus caching the instructions can cut that bill by more than half. Say so early.
