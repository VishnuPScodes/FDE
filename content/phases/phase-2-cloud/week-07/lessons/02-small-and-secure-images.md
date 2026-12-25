---
title: "Smaller images and safer defaults"
week: 7
module: docker-basics
voice: zoya
---

## Pack light

You don't carry the whole toolbox to the customer's site if one screwdriver will do. Images are the same.

Use a `slim` base when your app needs a full language runtime. If some tools are needed only to build, use a multi-stage build: build in the first stage, then copy only the results into a clean runtime stage. The build tools stay behind.

Now the part people forget. A container runs as root by default, which is like giving a visitor the master key. Add a `USER` line with a non-root account or a numeric UID. If someone breaks into your app, they get much less.

And keep secrets out. A password copied into an image layer travels wherever the image goes. Pass configuration at run time, through environment variables or a secret manager.

In this simulator you can see the base size, the added layers, the final stage and the configured user. The sizes are teaching estimates, not real registry measurements.
