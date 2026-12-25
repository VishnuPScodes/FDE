---
title: "Structured logging: logs a machine can search"
week: 9
module: structured-logging
voice: zoya
---

## 10:40 on a Monday

I'm at a Pune fintech, customers say UPI payments are failing, and my phone is buzzing. The first thing I open is the logs. Good logs: I find the problem in five minutes. Bad logs: I scroll for an hour.

## Plain text vs structured

A plain text log looks like this:

    Payment failed for Meera at 10:25 because npci timed out

You can read it. A computer can't easily count it. A structured log is one JSON object per line, like a form with every box labelled:

    {"ts":"2026-11-09T10:25:02+05:30","service":"payments","level":"error","msg":"npci collect failed","request_id":"req-7a00093e","status":502,"peer":"npci-upi"}

Now a tool can answer "how many error lines came from payments?" at once.

## The fields every line should have

`ts` is the time with its zone (+05:30 for India). `service` is which program wrote the line. `level` is `debug`, `info`, `warn` or `error`. `msg` is a short fixed sentence, with no changing values stuffed into it. `request_id` is one id for one customer request, passed from service to service.

Add what else is useful: `route`, `status`, `latency_ms`, `peer` (the outside service you were calling), `error_type`.

## Log levels in one minute

`error` means something failed and a user probably noticed. `warn` means something is odd but the request still worked, like a slow call to a tax portal. `info` is normal events, such as "request completed". `debug` is detail for developers, usually off in production.

Warnings are your early signal. In many outages they start 10 minutes before the first error.

## Never log secrets or personal data

Logs travel far, to dashboards, backups and vendor tools. Never write passwords, API keys or tokens, full card numbers, Aadhaar or PAN, or full phone numbers and UPI IDs (mask them: `98xxxxxx21`). Log a `request_id` and a reason instead. Support can still trace the problem.

## The request_id habit

One payment touches the gateway, the payments service and a bank, and each writes its own lines. If all carry the same `request_id`, one search shows the whole story in order. When a customer sends you `req-7a00093e`, that is your way in.

## Querying in the simulator

The Logs tab has a small query language:

- Filter: `service:payments level:error`
- Number compare: `latency_ms:>1000`
- Exact phrase: `msg:"config reloaded"`
- Group and count: `level:error | count by service`
- Stats: `stats p95(latency_ms) by route`
- Also: `| sort latency_ms desc`, `| limit 5`, `| fields time,service,msg`

Go wide, then narrow: count errors by service, then by status, then read a few raw lines.

## Try it

You'll find which service fails, group errors by status and type, spot a slow dependency from warnings, and follow one request by its id.
