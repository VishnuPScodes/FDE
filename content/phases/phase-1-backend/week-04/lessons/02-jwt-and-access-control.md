---
title: "JWTs, scopes, and access control"
week: 4
module: jwt-rbac
voice: zoya
---

## A visitor badge

At an office gate you get a badge: who you are, where you may go, until when. A JSON Web Token (JWT) is that badge for software.

It has three parts: header, payload and signature.

## Readable is not trustworthy

Anyone can decode a JWT and read it. Anyone can also edit what they read. Decoding proves nothing.

Check the signature with a key from a trusted issuer first.

## Then read the small print

After the signature, check who issued it (`iss`), who it's for (`aud`) and when it expires (`exp`). The `sub` claim names who the token is about, and `token_use` here says whether it's an access token or an ID token. For OIDC, check the nonce too.

A real badge for the building next door still shouldn't open yours.

## Scopes

Scopes say what a client may do, such as `api:read` or `api:write`. Ask only for what the task needs. A token that can do less can leak less.

## The API still decides

An API checks the token on every request. It also checks the user's role and whether they may see that data. A claim you only decoded grants nothing.

## The demo key

The demo provider signs with HS256 in your browser so you can watch the checks. Never put a real signing secret in browser code.

## On the job

When someone says "the token is valid", I ask "valid for whom, and until when?" It's an annoying question. It keeps finding things.
