---
title: "Keep detail while calculating a group value"
week: 2
module: sql-foundations
voice: zoya
---

## Keep every row, add a number

`GROUP BY` squashes a group into one row. Sometimes you want every order and also its place in the customer's history.

A window function looks across related rows and leaves each row in place. It's like writing a queue number on each person without moving anyone.

## The shape of it

```sql
ROW_NUMBER() OVER (
  PARTITION BY customer_id
  ORDER BY order_date DESC, order_id DESC
)
```

`PARTITION BY` starts a fresh window for each customer. The `ORDER BY` inside sets the sequence. Here the newest order gets number 1.

`WHERE` runs before window functions, so it can't use that number. Put the query in a `WITH` step first, then filter the result.

## Look back, or add up

`LAG` reads a value from an earlier row. On the first row there's nothing earlier, so you get `NULL`.

A running total is `SUM` with a frame:

```sql
ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
```

It means "from the start up to here".

## Ranking

`RANK()` numbers rows by a value, and ties share a number. After a tie, the next number is skipped. `RANK() OVER (ORDER BY price DESC)` puts the dearest first.

## Break the ties

Dates repeat. Add a second column to the window order, or two rows may swap places between runs. I've chased that "bug" for an afternoon.

## On the job

"What was their last order?" and "what was the one before?" come up all the time. Windows answer both without a spreadsheet.
