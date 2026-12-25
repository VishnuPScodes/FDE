---
title: "Combine related tables"
week: 2
module: sql-foundations
voice: zoya
---

## Names live somewhere else

An order stores a customer ID, not a name. That way the name is kept once, not copied onto every order. A join brings the rows together by matching keys.

```sql
SELECT orders.order_id, customers.customer_name, orders.total_amount
FROM orders
JOIN customers ON customers.customer_id = orders.customer_id;
```

## Who gets to stay?

Think of a wedding guest list matched against who turned up. An inner join keeps only matching pairs.

A left join keeps every row from the left table, and fills missing right-side values with `NULL`. A right join does the same for the other side. A full join (`FULL OUTER JOIN`) keeps both. A cross join makes every possible pair.

Careful when you count after a left join. `COUNT(column)` skips `NULL`. `COUNT(*)` counts the row even when nothing matched.

## Name a step with WITH

A common table expression, written with `WITH`, gives a subquery a name. It's like labelling a bowl of chopped onions before you cook.

```sql
WITH delivered AS (
  SELECT customer_id FROM orders WHERE status = 'delivered'
)
SELECT COUNT(*) FROM delivered;
```

A long analysis becomes a few small steps you can read and test.

## A list typed into the query

`VALUES` makes a tiny table on the spot. It's handy when someone sends you a few IDs to check. Name its columns in brackets after the CTE name:

```sql
WITH sent_ids(order_id) AS (
  VALUES (104), (250)
)
SELECT order_id FROM sent_ids;
```

## On the job

The customers with no orders are often the interesting ones. An inner join hides them quietly, so choose on purpose.
