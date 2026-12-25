---
title: "Excel and PDF ingestion"
week: 6
module: data-ingestion
voice: zoya
---

## Then they send Excel

And a PDF. Treat both as boxes with things inside, not as tidy databases.

For a workbook, choose the worksheet on purpose, find its header row, and check every cell the way you would check a CSV field. For a PDF, pull out the text and expect gaps that depend on the page layout. Extracting text is not OCR, so a scanned page can give you nothing. It also won't promise that a table keeps its shape.

## The two libraries

This workspace installs `openpyxl` and `pypdf` the first time your code imports them. They run in Pyodide, inside your browser, so no file is uploaded to a server.

For a table in a workbook, use `openpyxl.load_workbook(..., read_only=True, data_only=True)`. For a PDF with real text in it, use `pypdf.PdfReader`.

```python
from io import BytesIO
from openpyxl import load_workbook

workbook = load_workbook(BytesIO(file_bytes), read_only=True, data_only=True)
sheet = workbook[workbook.sheetnames[0]]
```

`BytesIO` wraps the raw bytes so they behave like an open file. For a formula cell, `data_only=True` gives you the value Excel last saved, not the formula. openpyxl calculates nothing itself, so a value that was never saved comes back as `None`.

One thing that has caught me: an empty result does not prove the document had no value there. Record the filename and send unclear documents to a queue for a person to look at.
