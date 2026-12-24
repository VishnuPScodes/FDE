---
title: "Files and tests"
week: 1
module: python-basics
voice: zoya
---

## Customers love spreadsheets

Sooner or later, someone sends you a file called `final_FINAL.csv`. A CSV is just a table saved as text, with commas between the columns.

## Let Python read it

You could split each line at the commas. Then someone types `"Patil, Asha"` and everything shifts one column. The `csv` module already handles that, so let it.

```python
import csv

with open("stock.csv", "r", newline="") as file:
    for row in csv.DictReader(file):
        print(row["item"], row["count"])
```

Each `row` is a dictionary. The keys come from the first line of the file.

## Everything arrives as text

Even numbers. The `count` in that row is `"12"`, not `12`. Wrap it in `int()` before you add it up, or you'll be gluing text together again.

## Tests: a friend who checks your work

A test runs your code with an input you know, and checks the answer.

```python
def double(number):
    return number * 2

def test_double():
    assert double(4) == 8
```

`assert` means "this had better be true". If it isn't, pytest shows you both values, so you can see how far off you were.

## When it goes red

`FileNotFoundError` means the file isn't where Python is looking. Check the name, letter by letter.

`AssertionError` means your code ran but gave a different answer. That's the test doing its job, not a disaster.

## On the job

Customers change their files without telling you. A tiny test has saved me from sending wrong totals at 6 in the morning. More than once.
