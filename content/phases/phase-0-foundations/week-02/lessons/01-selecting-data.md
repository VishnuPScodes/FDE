---
title: "Start with the question"
week: 2
module: sql-foundations
voice: zoya
---

## Someone wants a list

A customer almost never says "write me a query". They say "can I see our customers?". Your job is to turn that into one.

A database stores facts in tables. A query asks for a useful view of them.

## Say what you want

Start with the columns and rows you need. Filters and joins come later.

```sql
SELECT customer_name, city
FROM customers
ORDER BY customer_name;
```

`SELECT` names the columns. `FROM` names the table. `ORDER BY` puts the rows in a clear order. Without it, the database may hand them back in any order it likes.

## Peek first

On a big table, add `LIMIT` while you explore. `LIMIT 10` gives you ten rows, like lifting the lid before you serve.

## Name your columns

`SELECT *` means every column. It's fine for a quick look. In application code, name the columns. The query is easier to review, and less likely to break when someone changes the table.

## On the job

I ask "which columns, and in what order?" before I type. It has saved me from sending the wrong list twice. Well, the third time.
