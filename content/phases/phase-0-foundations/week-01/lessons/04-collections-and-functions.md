---
title: "Collections and functions"
week: 1
module: python-basics
voice: zoya
---

## Lists and dictionaries

A list keeps things in order, like a queue. A dictionary is more like a contact card: every detail has a name.

```python
order = {"item": "Blender", "price": 2499}
print(order["item"])
```

Output: `Blender`

You ask for a detail by its name, in square brackets. That name is called a key.

## When the detail isn't there

Ask for a key that doesn't exist and you get `KeyError: 'phone'`. Not sure it's there? Use `order.get("phone")`. It gives you `None` instead of crashing.

## Functions are recipes

Write the recipe once, then use it whenever you like. The ingredients go in the brackets. `return` hands you the finished dish.

```python
def add_delivery(price, fee):
    return price + fee

print(add_delivery(500, 40))
```

Output: `540`

## Don't forget return

No `return`, no dish. You get `None`, and then a confusing error somewhere else. If a function seems to give you nothing, check this first.

`print` shows a value on the screen. `return` gives it back so other code can use it.

## Expect bad data

`int("5")` gives you the number 5. `int("two")` crashes with a `ValueError`. When you're not sure what you'll get, have a plan B:

```python
try:
    pieces = int("two")
except ValueError:
    print("That is not a number")
```

Output: `That is not a number`

## Borrow from another file

Functions can live in their own file. If `prices.py` has `add_delivery` in it, any file next to it can use it:

```python
from prices import add_delivery
```

## Say what goes in and out

Type hints are little notes for the next person. This one says "takes a list of whole numbers, gives back a whole number":

```python
def biggest(prices: list[int]) -> int:
    return max(prices)
```

Python doesn't enforce them, but your editor and your teammates will use them.

## On the job

Small functions are easy to test and easy to explain. When a customer questions a number, I open one short function, not a wall of code.
