---
title: "Build a container image"
week: 7
module: docker-basics
voice: zoya
---

## "It works on my machine"

I have said that sentence, and the person listening did not enjoy it. A container image is how you stop saying it: your app and what it needs, packed together.

An image is a read-only template made of layers. A container is a running copy of an image. Think of a recipe and the dish: one recipe, as many dishes as you like.

A Dockerfile is the recipe's written form. Docker reads its instructions from the top and applies them in order, and each one can add a layer.

Start from a small base you trust. Set the working folder, copy only your application files, and say clearly which command should run.

    FROM python:3.12-slim
    WORKDIR /app
    COPY app.py .
    CMD ["python", "app.py"]

The simulator here tracks a rough image size, so you can compare bases and layers. It does not download real images, and it does not run arbitrary shell commands from `RUN`.
