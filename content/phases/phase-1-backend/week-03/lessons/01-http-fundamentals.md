---
title: "HTTP API fundamentals"
week: 3
module: rest-api-design
voice: zoya
---

## Two systems, one conversation

The first time I connected a customer's tool to ours, it "didn't work". The reply said exactly why. I hadn't read it.

HTTP is how web APIs talk. A request is like a parcel: a method (what to do), a path (where), optional headers (the label) and sometimes a body (what's inside). The response has a status code, headers and often a JSON body.

```
GET /api/health

200 OK
content-type: application/json
```

## Read the status first

- `2xx` means it worked. `200 OK` is the usual answer to a read.
- `4xx` means fix the request. `404 Not Found` means the route or resource isn't there. `429 Too Many Requests` means slow down.
- `5xx` means the server failed. `500 Internal Server Error` may be temporary, so retry only when it's safe.

## Follow the pages

An API may hand over a big collection a few records at a time, like pages of a register. Read `page`, `total_pages` and `next_page`, and keep asking until there's no next page. The first page is rarely everything.

## Retry carefully

On a `429`, wait as long as the `Retry-After` header says. On a temporary `5xx`, retry a limited number of times and wait longer each time.

Don't blindly retry something like "create a payment". You might pay twice.

## Make retries safe

For that kind of write, send an `Idempotency-Key`. It's a ticket number: if the same request arrives again with the same key, the API returns the original result instead of making a second payment.

## About the practice API

`api.fde.test` runs entirely in your browser. Nothing goes to the public internet.

## On the job

"Your API is broken" usually comes with no details. I ask for the status code first. It tells me whose side to look at.
