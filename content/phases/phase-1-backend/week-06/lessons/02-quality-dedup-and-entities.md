---
title: "Data quality, deduplication, and entity resolution"
week: 6
module: etl-patterns
voice: zoya
---

## The same row, twice

Exports repeat rows. Retries repeat them again. Pick a business key, the thing that says "this is the same customer", and decide which copy wins.

The rule must give the same answer every time. "Keep the first row" breaks the day the files arrive in a different order. "Keep the latest update" does not.

## Normalize before matching

`" 27abcde1234f1z5 "` and `"27ABCDE1234F1Z5"` are one GSTIN. Python disagrees until you trim the spaces and fix the case.

Parse money into integer minor units, which means paise. Whole numbers don't drift the way floats can: `float("19.99") * 100` gives `1998.9999999999998`. Use `Decimal` on the way.

Don't use names as your only identity rule. Names change, and two shops can share one. Prefer an official identifier such as GSTIN. If a match is uncertain, note it for a person to review.

## Preserve the audit trail

Picture a bank passbook: every rupee is accounted for. Do that with rows.

For each accepted record, keep its source and its identifier there. For each rejected one, keep the original row and a reason a human can read.

Then count. The numbers have to reconcile:

```text
read = accepted + duplicates + rejected
```

If they don't, a row went missing somewhere, and you want to know before Meera does.

The rules you choose here change what the customer sees, so write them down where they can be read. Then test the awkward cases: blank strings, the text `NULL`, broken dates and columns you did not expect.
