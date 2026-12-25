---
title: "Compose and a simulated registry"
week: 7
module: docker-basics
voice: zoya
---

## More than one box

Real apps come in pieces: an API, a worker, maybe a database. Compose is a file that describes them as services, including which one depends on which.

`docker compose up -d` creates the service containers together. `docker compose down` removes them. Compose here starts images you already have, so build yours first. This simulator covers a focused part of Compose, enough to practise how services relate and how they start and stop.

To hand your image to another machine, you use a registry, a shared shelf for images. Tag the image with the registry's host name, log in, then push.

Push before you log in and you get a permissions error, as you would on a real one. I have done this more than once, usually when in a hurry.

The registry here is simulated and private to this level. Nothing you push leaves your browser or reaches the public internet.
