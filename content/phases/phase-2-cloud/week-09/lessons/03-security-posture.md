---
title: "Security posture: be hard to hurt"
week: 9
module: security-posture
voice: zoya
---

## Harder than the next door

No system is perfectly safe. The goal is to be a harder target than the next one, and to recover fast. That is your security posture.

## Think like an attacker: threat modeling

A threat model is a short document that answers four questions: what are we protecting (money, customer data, admin access), where can someone get in (APIs, app, admin panel, webhooks), what can go wrong, and what do we do about it. Draw boxes for services and arrows for data first, with a line where the internet ends and your network begins.

## STRIDE: six kinds of threat

- Spoofing: pretending to be someone else, say with a stolen login token.
- Tampering: changing data that should not change (₹500 becomes ₹50,000).
- Repudiation: denying an action, with no log to prove it.
- Information disclosure: data leaks, such as phone numbers in an error page.
- Denial of service: making the service unavailable with a flood of requests.
- Elevation of privilege: gaining rights you should not have.

Give each threat a control: rate limits for floods, server-side checks for tampering, audit logs for repudiation.

## Secrets handling

A secret is anything that proves who you are: passwords, API keys, tokens, private keys. It's a house key, so never leave it under the mat. Never put secrets in Git; bots scan public repos within minutes. Keep them in the platform's secret store or environment variables. Use different keys for test and production, and rotate them.

If one leaks, revoke it first. Deleting the file does not remove it from Git history. I learned that order the uncomfortable way.

## Least privilege

Give every person and program only the permissions for its job, only on the things it touches. A reports job that reads one bucket gets `s3:GetObject` on that bucket, not admin. Stolen credentials then give the attacker only that small power. That limits the blast radius. Warning signs: `*` for actions, `*` for resources, or one key shared by the whole team.

## Basics that stop most attacks

Update libraries, because many breaches use old, known bugs. Use HTTPS everywhere and watch certificate expiry dates: an expired certificate is an outage. Validate on the server and never trust amounts, ids or roles from the client. Turn on multi-factor login for admin and cloud accounts. Back up, and test the restore.

## India context

India's Digital Personal Data Protection Act expects you to protect personal data and report a breach. RBI rules cover payments, including how card data may be stored. When in doubt, store less. What you don't keep cannot leak.

## Blameless postmortems

After an incident, write what happened without blame. People did what seemed right with what they knew. If one command could break production, the system was too fragile.

A good postmortem has a summary with impact numbers, a timeline in IST, the root cause, what went well and what didn't (often detection time), and action items with an owner role and a date.

## Try it

You'll name threats, handle a leaked key, trim a wildcard permission, write a threat model for a UPI refund service and a postmortem. Then you'll deploy your Week 6 ETL service with a `/health` route and structured logs, the Phase 2 project.
