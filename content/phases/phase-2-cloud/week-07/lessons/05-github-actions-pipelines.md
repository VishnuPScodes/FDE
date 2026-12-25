---
title: "Build a CI/CD pipeline with GitHub Actions"
week: 7
module: github-actions-cicd
voice: zoya
---

## A robot that checks your work

CI, continuous integration, means a robot checks your code every time someone pushes. CD, continuous delivery, means that if the checks pass, the robot can ship it too. Think of a tiffin service: before a box leaves, someone checks it is full and sealed.

GitHub Actions reads a workflow file from `.github/workflows/`. It is YAML, where spaces matter.

    name: CI
    on:
      push:
        branches: [main]
    jobs:
      test:
        runs-on: ubuntu-latest
        steps:
          - uses: actions/checkout@v4
          - uses: actions/setup-python@v5
            with:
              python-version: '3.12'
          - run: pip install -r requirements.txt
          - run: pytest

## Triggers, jobs and steps

`on:` says when to run: a push, a pull request, a tag, or by hand with `workflow_dispatch`. Add `branches` or `paths` to be picky, so a scratch branch is ignored.

A job is a group of steps on one fresh, empty machine. That is why `actions/checkout` nearly always comes first. A step uses a ready-made action (`uses`) or runs a command (`run`). If one fails, later steps are skipped unless they say `if: always()`.

Jobs run side by side. `needs: test` makes a job wait.

## Matrix builds

A matrix runs the same job once for each value.

    strategy:
      matrix:
        python-version: ['3.10', '3.11', '3.12']

Read it with `${{ matrix.python-version }}`. Keep the quotes: YAML reads 3.10 as the number 3.1, and Python 3.1 is not on the runner.

## Caching and artifacts

Downloading the same packages every run wastes minutes. `cache: pip` in setup-python saves them after the first run and restores them next time.

An artifact is a file a run keeps, such as a test report, uploaded with `actions/upload-artifact`. Add `if: always()`, because a failed test is when you want the report most.

## Secrets

Never write a password or API key in the workflow. Store it under Settings, then Secrets, read it with `${{ secrets.NAME }}`, and pass it to a step through `env`. GitHub hides it in logs, but still never `echo` it.

## Environments and approvals

An environment is a named place to deploy, such as `staging` or `production`, with its own secrets and reviewers. If `production` has a required reviewer, as it does here, a job with `environment: production` pauses until they approve. Nothing half-tested reaches customers mid festival sale.

## Deploying and rolling back

A typical pipeline builds a Docker image, pushes it to a registry, then deploys that exact version. Log in to the registry first, and tag each image with a version such as `1.5.0`.

When a release is bad, roll back first and investigate later. A rollback workflow with `workflow_dispatch` re-deploys the last healthy version in one click. Run it in `production` too, so the same approval applies.

## Reading a red pipeline

Start at the first red step. The first error is usually the cause, the rest are side effects. I once fixed the last one for an hour. Usual suspects: a mistyped runner label, an action version that doesn't exist, a missing checkout or secret, or a real failing test. Fix one thing, push, read again.

Here, press Run workflow to push your files to main. Use the terminal for `pr`, `tag`, `dispatch`, `approve` and `reject`. Nothing runs on real GitHub.
