---
title: "Printing: how Python talks to you"
week: 1
module: python-basics
voice: zoya
---

## Hi, I'm Zoya

I build software inside other people's companies. My first day on every new machine starts the same way: I make Python say something. If it answers, we're in business.

So that's your first job too.

## Meet print

`print` puts words on the screen. You give it something inside brackets, and it shows it.

```python
print("hello")
```

Output: `hello`

## Why the quotes?

Quotes tell Python "this is text, just show it". Without them, Python thinks `hello` is the name of something, goes looking for it, and finds nothing.

Single or double quotes both work. Just use the same kind at both ends.

## You'll see this error. Everyone does.

```
SyntaxError: unterminated string literal
```

It sounds scary. It means you opened a quote and never closed it. Here it opened with `"` and closed with `'`, so Python kept waiting:

```python
print("Vishnu')
```

## On the job

When something breaks at a customer's office, I add a `print` and look. Fancy tools come later. This one never lets me down.
