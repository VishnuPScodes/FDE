---
title: "Values and strings"
week: 1
module: python-basics
voice: zoya
---

## Give things a name

Picture a label on a box. `customer = "Meera"` puts Meera in a box and sticks the label `customer` on it. Now you can use the label instead of typing the name again.

That labelled box is called a variable.

```python
customer = "Meera"
print(customer)
```

Output: `Meera`

## Text and numbers are different

`"1200"` is text. `1200` is a number. They look the same to us, but not to Python.

Numbers add up. Text gets stuck together:

```python
print(1000 + 180)
print("1000" + "180")
```

Output:

```
1180
1000180
```

I once sent a bill with the second kind of total. Once.

## Mixing them in a sentence

Want a name and a number in one line? Put `f` before the quote, and wrap each variable in curly braces. Python fills in the blanks.

```python
customer = "Meera"
amount = 1200
print(f"{customer}: ₹{amount}")
```

Output: `Meera: ₹1200`

This is called an f-string. You'll use it every day.

## Two errors you'll meet

`NameError: name 'ammount' is not defined` is nearly always a typo. Compare the spelling in both places.

`TypeError: can only concatenate str (not "int") to str` means you tried to `+` text and a number. Use an f-string instead.

## On the job

Keep money as numbers until the very last step, then turn it into a neat sentence. Your totals will thank you.
