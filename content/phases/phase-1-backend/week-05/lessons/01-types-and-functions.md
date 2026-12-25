---
title: "Make data contracts clear with TypeScript"
week: 5
module: typescript-essentials
voice: zoya
---

## Labels on every jar

JavaScript will let you pass almost anything to a function, and you find out later. TypeScript adds a check before the code runs, like a label on a kitchen jar. A type says what a function accepts and returns.

On internal tools full of customer records, that catches real mistakes.

```ts
type Invoice = { id: string; amountPaise: number; paid: boolean };

function outstanding(invoices: Invoice[]): number {
  return invoices.filter((invoice) => !invoice.paid)
    .reduce((total, invoice) => total + invoice.amountPaise, 0);
}
```

`filter` keeps the unpaid ones. `reduce` walks the list carrying a total, starting at 0.

## Money in paise

This example keeps money as whole paise. `125050` means ₹1,250.50, with no floating point surprises. `Math.round` brings a fraction back to a whole number.

## Optional fields and unions

`nickname?: string` may be missing. A union lists the allowed alternatives:

```ts
type Result = { ok: true; value: string } | { ok: false; error: string };
```

Narrow it before you use a value only one side has. After `if (result.ok)`, TypeScript knows `value` is there. A `switch` on a shared field narrows the same way.

## Types you'll meet later

`Record<'open' | 'closed', number>` is an object with a number for each listed key. A generic such as `<T>` is a blank you fill in: one function, any item type.

`unknown` means "could be anything". Check it with `typeof`, and rule out `null`, before reading it. A type guard returns `value is Invoice`, so the check is remembered.

## What this workspace checks

TypeScript checks types during development. This browser workspace only turns TypeScript into JavaScript. It does not run the full type checker, so your tests do the proving.

## On the job

Customer data lies. I once trusted a type on an API reply, and the "number" arrived as a string. Check at the door.
