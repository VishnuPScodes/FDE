---
title: "Run apps on Kubernetes"
week: 8
module: kubernetes-basics
voice: zoya
---

## A manager that never sleeps

Picture a food delivery app on IPL final night. Traffic jumps ten times, and you can't sit there starting copies by hand. Kubernetes is a manager: you say what you want, and it keeps the cluster matching, even when machines or programs fail.

The smallest unit is a pod, one or more containers that run together. You rarely make pods yourself. A Deployment says "keep three copies of this image running", and replaces any pod that dies. You write it in YAML and send it in:

    kubectl apply -f deployment.yaml
    kubectl get pods

Pods come and go, each with a new address. A Service gives them one steady name and finds them by labels. If its labels don't match the pods', you get no endpoints and no traffic. I've stared at that one for a long while. An Ingress sits in front and sends web requests to the right Service by host name and path.

Settings live outside the image. A ConfigMap holds plain settings, a Secret holds passwords, and pods read them as environment variables. One image, every environment.

When something is wrong, read before you guess. `kubectl get pods` shows status. `kubectl describe pod` shows events, such as "Insufficient cpu" or "ImagePullBackOff". `kubectl logs` shows what the program printed before it crashed.

A new release is a rolling update: new pods start and old ones stop in small steps. If the new ones never become ready, old ones keep serving. Watch with `kubectl rollout status`, go back with `kubectl rollout undo`.

This cluster is a small simulation in your browser. It cannot touch a real machine.
