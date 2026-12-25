---
title: "OAuth 2.0 and OpenID Connect"
week: 4
module: oauth-oidc
voice: zoya
---

## A valet key, not the whole keyring

Some cars come with a valet key: it drives, but won't open the boot. OAuth 2.0 does that for APIs. A client gets limited access without getting your password.

OpenID Connect (OIDC) adds sign-in and identity on top.

## Two tokens, two jobs

An access token lets a client call an API. An ID token tells the client which user signed in. Mixing them up is common. I've done it in a design review, out loud.

Before you trust either one, verify its signature, then check who issued it, who it's for (the audience) and when it expires.

## Authorization Code with PKCE

This is for a person signing in from a browser app.

The app makes a random `code_verifier` and sends its SHA-256 hash, the `code_challenge`, to the sign-in page. After you agree, the provider returns a short-lived code that works once. The app sends the code with the original verifier and gets tokens. The provider checks the two match.

It's like tearing a ticket in half and keeping one piece.

## state and nonce

The app sends a random `state` and checks it when the browser comes back. OIDC adds a `nonce`, checked inside the ID token. Both tie the reply to your request and help stop faked or replayed replies.

## Client Credentials

No person involved? A service signs in with its own client ID and secret, and asks only for the scopes it needs. There's no redirect and no consent screen.

A browser app must never hold a real client secret. The values here are demo ones.

## About this simulator

Both flows run locally. Tokens use a demo HS256 key so you can read and check them. Real providers publish public keys through JWKS.

## On the job

A customer's first question is usually "does a human click something, or is it a nightly job?" That picks the flow.
