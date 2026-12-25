---
title: "Conditions and loops"
week: 1
module: python-basics
voice: zoya
---

## Big bills need a second look

At most companies, small bills go straight through and big ones get checked. Let's teach Python that rule.

## if is a bouncer

Think of `if` as a bouncer at a door. Condition true? The code inside runs. False? Python walks past to `else`.

```python
amount = 700
if amount > 500:
    print("check it")
else:
    print("fine")
```

Output: `check it`

Need a third option? Put `elif` in between.

## Those four spaces matter

The spaces at the start of a line show Python what's inside the `if`. Forget them and you get this:

```
IndentationError: expected an indented block after 'if' statement on line 2
```

Press space four times, and you're good.

## for goes one by one

Imagine a pile of bills. You pick up one, add it, and pick up the next. That's a `for` loop.

```python
bills = [100, 250, 50]
total = 0
for bill in bills:
    total += bill
print(total)
```

Output: `400`

`total += bill` means "add this bill to the total".

## Put them together

An `if` can live inside a `for`. Look at each bill, and only act on some of them. That's how you count things: start at 0, and add 1 each time you find a match.

## One = or two?

One `=` puts a value in a box. Two, `==`, asks "are these the same?" Mixing them up is a classic. I still catch myself.

## On the job

Write rules so a customer could almost read them. One day they'll ask, "Why was this bill checked?" You'll want the answer to be right there.
