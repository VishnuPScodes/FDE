---
title: "Project A: enterprise integration service"
week: 6
module: legacy-systems
voice: zoya
---

## Your first whole job

This is the one I'd show a customer. Build a small ingestion job you can run again and again. It reads a messy CSV export, a simulated SFTP file drop and a SOAP XML response. It turns them into one shape of customer record, settles duplicates using stable identifiers and update time, and writes two things: the accepted records and a quarantine report.

## Acceptance criteria

These are the promises you are making.

- A rerun gives the same output and creates no duplicate records.
- Invalid rows are kept, each with a rejection reason.
- Each accepted record says which source it came from.
- The checkpoint does not move past a failed batch.
- Tests cover broken input, duplicate identities, schema drift and an empty feed.

Then write a README: the business problem, how the data flows, your quality rules, the limits, and what you would change before connecting real systems.

Be honest in it. This project runs in your browser and imitates the point where data comes in. It does not create a hosted Postgres service or a production API, and you should not claim it does.
