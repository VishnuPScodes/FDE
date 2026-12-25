---
title: "Load data and show it clearly"
week: 5
module: typescript-essentials
voice: zoya
---

## The data isn't here yet

Most browser requests finish later. A Promise is the token you get at a food counter: your order isn't ready, but it's coming.

Mark a function `async` and use `await` to wait for the result.

```ts
async function getCity(): Promise<string> {
  return 'Kochi';
}

async function show(): Promise<void> {
  const city = await getCity();
  console.log(city);
}
```

Calling `show()` prints `Kochi`.

## When it fails

A rejected Promise throws at the `await`. Wrap it in `try` and `catch` to handle it. What you catch is `unknown`, because code can throw anything, so check it's an `Error` before reading its message. A real admin page shows a loading state and handles failed requests. The exercises use local data, so they work offline.

## Together or one by one

Awaiting inside a loop runs requests one after another. `Promise.all` waits for many that are already running, and keeps your order:

```ts
const cities = await Promise.all([getCity(), getCity()]);
```

## Components

React builds a page from components. A component is a function that returns elements. JSX is a compact way to write them, and this workspace converts it before running your code.

```tsx
function InvoiceList({ names }: { names: string[] }) {
  return <ul>{names.map((name) => <li key={name}>{name}</li>)}</ul>;
}
```

`ReactDOM.createRoot` takes an element from the page, and `render` puts your component in it.

## Keep data and display apart

Do the maths in plain functions and let components only show it. Then you can test the sums, and swap sample data for a real API later.

## On the job

The demo always runs on fast Wi-Fi. The customer's warehouse doesn't. Show something while it loads, and something kind when it fails.
