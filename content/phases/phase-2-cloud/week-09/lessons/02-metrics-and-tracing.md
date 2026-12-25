---
title: "Metrics, traces and alerts"
week: 9
module: metrics-tracing
voice: zoya
---

## Three kinds of clue

Logs tell you what happened to one request. Metrics tell you how the whole system is doing, as numbers over time. Traces show where one request spent its time. I want all three.

## Metrics: numbers over time

A metric is a name, some labels and a number sampled every minute or so.

    http_requests_total{service="payments", status="503"}

A counter only goes up, like a car's odometer: total requests, total errors. The raw number is not much use. A gauge goes up and down, like a fuel needle: memory used, connections in use, queue length.

## rate(): turn a counter into a speed

`rate(http_requests_total[5m])` means requests per second, averaged over the last 5 minutes. It is the most used function in PromQL, the metrics query language. The share of requests that failed:

    sum(rate(http_requests_total{service="payments",status=~"5.."}[5m]))
    /
    sum(rate(http_requests_total{service="payments"}[5m]))

`status=~"5.."` matches 500, 502, 503 and so on. A result of 0.25 means 25% failed.

## Percentiles, not averages

100 customers pay. Ninety-five finish in 200 ms, five wait 10 seconds. The average, about 700 ms, looks fine, but five people are angry. The p95 is the time 95 out of 100 requests beat, here about 200 ms. The p99 shows the 10 second wait.

    histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{service="invoices"}[5m])))

## The golden signals

Watch latency (how slow), traffic (how many), errors (how many fail) and saturation (how full: memory, CPU, connection pool). Memory that climbs, then drops to zero at a pod restart, is a leak. A pool gauge stuck at its maximum is saturation.

## Traces: one request, many spans

A trace is one request's story. Each step is a span with a start and a duration. In a waterfall, the widest bar is the first suspect. If `db.pool.acquire` takes 5 seconds, the request is waiting for a database connection, not doing slow work.

Traces share the `trace_id` in your logs, so you can jump between them. In the Traces tab: `slowest 5`, `errors 5`, then `trace <id>`.

## SLOs and error budgets

An SLO is a promise: "99.9% of payment requests succeed over 30 days". The leftover 0.1% is your error budget, about 43 minutes of full failure a month. Burn rate is how fast you spend it. At 1 it lasts exactly 30 days; at 100, about 7 hours. If one hour-long incident burns 20% of the month, stop risky launches.

## Alerts people can live with

A good alert fires when users hurt, and not otherwise. It has an `expr` (the condition, such as error ratio above 0.05), a `for` time (how long it must hold) and a severity (page now, or open a ticket).

Too sensitive, and people learn to ignore 3 a.m. pages. I did. Too relaxed, and customers tell you first. Alert on what users feel (errors, latency); make causes (CPU, memory) tickets.

## Putting it together

A page comes in. Metrics say how bad and since when, logs say which error and service, a trace says which step is slow. Then write it down: that is your incident report.
