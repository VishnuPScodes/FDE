---
title: "Build an API with FastAPI"
week: 3
module: fastapi-basics
voice: zoya
---

## Your turn to answer

So far you've sent requests. Now you write the thing that replies. FastAPI links a Python function to a method and a path.

```python
from fastapi import FastAPI

app = FastAPI()

@app.get("/ping")
async def ping():
    return {"message": "pong"}
```

`GET /ping` gets `{"message":"pong"}` with status 200. You return data, and FastAPI builds the response.

## Types do the checking

Put `{item_id}` in the path and declare `item_id: int`. FastAPI reads the value and converts it. A request with `abc` there gets `422`.

A function argument that isn't in the path is read from the query string. `Query(10, ge=1)` gives it a default of 10 and refuses anything below 1.

A JSON body is described by a Pydantic model, a class that lists each field and its type:

```python
from pydantic import BaseModel

class Ticket(BaseModel):
    subject: str
    priority: int
```

Use it as an argument type, `ticket: Ticket`, and a body that doesn't fit also gets `422`.

## Status codes on purpose

For "not there", raise an error. Import `HTTPException` from `fastapi`, like `Query`:

```python
raise HTTPException(status_code=404, detail="Not found")
```

To change the success code, add `status_code` to the decorator. To limit which fields go out, add a `response_model`. It works like a guest list: unlisted fields stay inside.

## Test without a server

An in-process client calls your app directly. Tests check status codes and JSON with no port and no internet. Here that's HTTPX `ASGITransport` with async tests.

Write handlers with `async def`. Pyodide can't start threads, and a plain `def` handler makes FastAPI reach for one.

The first run loads FastAPI and HTTPX, and your app can't open ports or call public services.

## On the job

I once returned a whole user record, password field included. In a demo. Choose what goes out before a customer sees it for you.
