---
title: "Summarise with groups"
week: 2
module: sql-foundations
voice: zoya
---

## The question is "how many?"

Meera doesn't want twelve order rows. She wants to know how many are delivered and how many are stuck.

Aggregate functions turn many rows into a summary: `COUNT`, `SUM`, `AVG`, `MIN` and `MAX`.

## GROUP BY sorts into piles

Imagine sorting bills into one pile per status, then counting each pile.

```sql
SELECT status, COUNT(*) AS order_count
FROM orders
GROUP BY status
ORDER BY status;
```

`AS order_count` gives the number a readable column name. The checks compare names too, so use the ones in the task.

## The rule you'll trip on

Every selected column must be grouped or wrapped in an aggregate. Otherwise you'll see something like:

```
column "orders.order_id" must appear in the GROUP BY clause or be used in an aggregate function
```

A pile has one status, but many order IDs. Which one should it show?

## WHERE or HAVING

`WHERE` filters rows before they're piled. `HAVING` filters the piles afterwards, so it can use counts and sums.

## What is one row?

Check what one row of your result stands for: a customer, an order, a status? Joining two one-to-many tables can multiply rows and inflate sums.

## On the job

I say the grain out loud, "one row per status", before I send a number to anyone.
