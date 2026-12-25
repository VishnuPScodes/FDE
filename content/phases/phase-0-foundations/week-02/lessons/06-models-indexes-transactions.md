---
title: "Model, index, and change data safely"
week: 2
module: data-modelling
voice: zoya
---

## Where does each fact live?

In a normalized model, each fact has one home and keys link the tables. A star schema keeps facts in a central table, with descriptions in dimension tables around it.

Each choice trades storage, safe updates and query simplicity.

## An index is the back of a book

To find "coffee" in a book you check the index, not every page. A database index speeds up a selective lookup the same way.

```sql
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
```

It takes storage, and every write must update it.

## Ask for the plan

Put `EXPLAIN` before a query to see the plan PostgreSQL chose. A sequential scan can be right for a small table, or when you're reading most of it.

## Try, then decide

A transaction groups changes into one unit. Think pencil before ink.

`BEGIN` starts it. `COMMIT` keeps the changes. `ROLLBACK` throws them away.

```sql
BEGIN;
UPDATE orders SET status = 'cancelled' WHERE order_id = 103;
ROLLBACK;
```

Order 103 is still `shipped` afterwards. Check what you're about to change before you commit.

## On the job

I once ran an update without a `WHERE`. I was inside a transaction. I still think about the other timeline.
