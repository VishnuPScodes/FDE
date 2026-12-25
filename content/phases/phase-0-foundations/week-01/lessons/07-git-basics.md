---
title: "Git: save your work and work in parallel"
week: 1
module: git-basics
voice: zoya
---

## A save button with a memory

Git records snapshots of a project, so you can see what changed and go back. A repository is your project folder plus that history, which Git keeps in `.git`.

## The everyday loop

Edit a file and save it, then run these:

```bash
git status
git add README.md
git commit -m "Describe the change"
```

`status` shows what changed. `add` stages a change: you're packing the box. `commit` seals the box and saves the snapshot. Staging lets you choose exactly what goes in.

`git log --oneline` shows the recent history.

## Branches

A branch is a movable name for a line of work. Think of it as a rough copy where you can make a mess.

`git switch -c feature/name` creates one and moves you there. `git switch main` takes you back.

## When two edits collide

`git merge feature/name` brings that branch into the one you're on. If both changed the same lines, Git marks the file:

```
<<<<<<< HEAD
one version
=======
the other version
>>>>>>> feature/name
```

Edit the file until it says what you mean, markers gone. Save, then `git add` and `git commit`. Git isn't angry. It just won't guess.

## Rebase

`git rebase main` replays your branch's commits on top of `main`. This practice runtime supports a local subset of it, and keeps all data in your browser.

## Pull requests

A pull request asks someone to look before your work goes in. Here the remote is a teaching tool. Run `git push origin`, use Push & open pull request, approve it, check the target branch and merge. No GitHub account or network is involved.

## On the job

I write commit messages for the person reading them at midnight during a problem. Sometimes that person is me.
