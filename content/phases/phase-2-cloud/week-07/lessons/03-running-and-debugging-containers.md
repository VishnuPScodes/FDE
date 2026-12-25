---
title: "Run and debug containers"
week: 7
module: docker-basics
voice: zoya
---

## Start it, then look at it

This command starts a container in the background, names it `api`, and connects host port 8080 to port 8000 inside:

`docker run --name api -d -p 8080:8000 app:local`

Then I look. `docker ps` lists running containers. `docker ps -a` includes the stopped ones, which is where the crashed one is hiding. `docker logs api` shows what it printed. Stop a container before you remove it.

A host port is like a parking spot: one car at a time. Ask for a port that is taken and Docker reports a bind error. Check `docker ps`, then either change the left-hand number or stop the container that holds it.

The simulator keeps its state in your own workspace in the browser. No real container starts on your computer and no service is exposed there.
