---
title: "Webhooks and signatures"
week: 3
module: webhook-security
voice: zoya
---

## Don't call us, we'll call you

A webhook is an HTTP request one service sends to tell another that something happened, like "order created". The catch: anyone who finds your address can send one too. Treat every request as untrusted.

## A wax seal

The sender and receiver share a secret. The sender runs HMAC-SHA256 over the exact request body and puts the result in the `X-FDE-Signature` header. Think of it as a wax seal on a letter.

The receiver makes the signature again and compares. Change one character of the body and they no longer match.

## Check before you act

Readable JSON proves nothing. Check the signature safely, then check the data. Reject a missing or bad signature with `401`, and a request with no body with `400`.

## The same letter twice

A valid signed request can be copied and sent again. That's a replay. Keep each delivery ID and process it once. Reject a repeat, for example with `409 Conflict`. In production, also check the event is recent.

## Keep the secret secret

The signing secret here is a public training value. Real ones live in a server-side secret manager, never in browser code.

## On the job

Senders retry, networks repeat, and someone will click "resend". If your receiver can't handle the same event twice, a customer gets charged twice and I get a phone call.
