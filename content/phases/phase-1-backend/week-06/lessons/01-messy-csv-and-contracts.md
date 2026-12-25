---
title: "Messy CSVs and data contracts"
week: 6
module: data-ingestion
voice: zoya
---

## The export that looked fine

Meera's refunds team sends me a CSV. It looks tidy in Excel. Then my code says the `order_id` column is missing, while I am staring right at it.

A customer's export is an interface, like an API, even though it arrives as a file. So I don't trust it yet. I check the encoding and the headers, keep the original untouched, then read each row against rules I wrote down. Those rules are the data contract.

## Read defensively

Some programs put an invisible byte-order mark at the start of a file. It sticks to your first header. Opening with `encoding="utf-8-sig"` removes it, if it is there.

`csv.DictReader` lets you ask for columns by name, so a changed column order won't hurt you. Before you touch any row, reject the file if a required header is missing. Extra columns you didn't ask for can stay.

```python
import csv
from pathlib import Path

with Path("export.csv").open(encoding="utf-8-sig", newline="") as source:
    rows = list(csv.DictReader(source))
```

## Validate at the boundary

Think of a security guard at a gate. There are two different problems they can find.

A structural error means the whole file is wrong, such as a missing column. A row error means one line is wrong, such as a bad amount or no identifier.

Keep each rejected row with its reason, so someone can fix the source. Never quietly turn a bad value into zero or drop the row. I once did the first one, and a total looked perfectly believable and was wrong.

The original file is your evidence. Write cleaned records somewhere new, and keep enough detail to trace each one back to where it came from.
