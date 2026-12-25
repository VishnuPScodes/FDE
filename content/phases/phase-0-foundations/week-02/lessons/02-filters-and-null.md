---
title: "Filter rows carefully"
week: 2
module: sql-foundations
voice: zoya
---

## Only the rows that matter

Nobody wants every order. They want the delivered ones, or the big ones. `WHERE` keeps the rows that match a condition. `>= 500` means 500 or more.

```sql
SELECT order_id, total_amount
FROM orders
WHERE status = 'delivered' AND total_amount >= 500
ORDER BY order_id;
```

## AND, OR, brackets

`AND` needs both sides true. `OR` needs either. When you mix them, use parentheses, because `AND` is applied first. I once emailed the wrong city's customers that way.

## NULL is an empty form field

Picture a paper form with one box left blank. That's `NULL`: unknown or missing. It isn't zero, and it isn't an empty string.

Test for it with `IS NULL` or `IS NOT NULL`.

```sql
WHERE shipping_note IS NULL
```

`= NULL` never matches. There's no error, you just get no rows, which is sneakier.

## Order before you cut

When many rows match, add an `ORDER BY` before `LIMIT`. Then the same sample comes back each time.

## On the job

Before you trust a filtered total, ask what happens to the blanks. Customers have more of them than they think.
