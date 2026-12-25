---
title: "Secrets and personal data"
week: 4
module: secrets-management
voice: zoya
---

## A secret is a house key

An API key or client secret lets whoever holds it into a service. It doesn't ask who you are.

Keep private credentials on a server or in a secret manager. Keep them out of browser code, source control, screenshots and logs. A public key is safe to share only when its permissions are limited and the server enforces the rules.

## One key per person

Give each service its own identity, with only the permissions it needs. If something leaks, you change one lock, not all of them.

Rotate a credential when it may have leaked, and remove old ones. Removing a secret from a file doesn't take it back from anyone who already copied it.

## Personal data

Email addresses and phone numbers can identify or contact a person. That's personal data.

Think of packing light: what you don't carry, you can't lose. Collect only what the feature needs, limit who can see it, decide how long to keep it, and redact it from logs and error messages.

## Logs travel

A log line gets copied into tickets, chats and dashboards. A useful one might look like this:

```
export failed: reason=timeout, request_id=req-12ab
```

It says what broke and how to trace it, and nothing about who.

## On the job

A customer once sent me a screenshot to report a bug. Their API key was in the corner of it. We rotated it before we fixed the bug.
