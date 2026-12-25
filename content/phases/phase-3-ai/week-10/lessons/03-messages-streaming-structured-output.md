---
title: "Messages, streaming and structured output"
week: 10
module: api-patterns
voice: zoya
---

## Talking to the API

This is where the demo becomes a product. You'll build a clean messages list, assemble a streamed reply and streamed tool calls, and make a JSON extractor that retries when the model slips.

## The messages list

Chat APIs take a list of turns, each with a `role` (`system`, `user` or `assistant`) and `content`. The system turn sets the rules, then user and assistant alternate. Empty turns and two user turns in a row cause confusing errors, so clean the list first.

## Streaming

With `"stream": true`, the reply arrives in small pieces as Server-Sent Events, like a letter arriving one line at a time. Each event is a line starting with `data:` that holds a small JSON chunk. The end is `data: [DONE]`. You join the pieces as they come.

```text
data: {"choices":[{"delta":{"content":"Your refund of "}}]}
data: {"choices":[{"delta":{"content":"₹1,499 is on the way."}}]}
data: [DONE]
```

Tool calls stream too. Their JSON arguments come as pieces of text under `delta.tool_calls`, each with an `index` saying which call it belongs to. The first piece for an index carries the call `id` and tool name. Two calls can arrive mixed, so group by `index`, join the text and parse only when the stream has finished.

## Structured output

For invoice fields you want JSON that matches a schema every time. Many providers offer a JSON mode or schema option. Still check it yourself. If it's broken, call again, say what was wrong, and after a few tries pass it to a human.

```python
reply = '{"invoice_number": "INV-118", "gstin": "SHORT", "total_inr": 11800}'
validate(json.loads(reply))   # 'gstin must be a 15 character string'
```

## Common mistakes

`json.loads("[DONE]")` raises `json.decoder.JSONDecodeError: Expecting value`. Check for the end marker first.

Trusting JSON mode blindly. Valid JSON can still miss a field or put a number in quotes.

In Python, `isinstance(True, int)` is `True`, so a total of `true` passes a lazy number check.

## On the job

Tally or a bank's core system breaks on bad data. Validation plus a bounded retry turns a demo into something a customer can run every night.
