---
title: "Incremental loads and legacy feeds"
week: 6
module: etl-patterns
voice: zoya
---

## Only fetch what is new

Nobody wants to reload five years of refunds every night. An incremental load handles only records newer than a saved checkpoint, like a bookmark.

Order by something stable such as `(updated_at, source_id)`. Move the bookmark only after the batch is safely committed. Some updates arrive late, so re-reading a little overlap is safer than missing them. That means writing the same record twice must change nothing. The word for this is idempotent.

## Simulated enterprise interfaces

In these exercises the `incoming/` folder stands in for an SFTP drop. It is a local file, with no network involved. The XML sample is the body of a SOAP response, and you parse it with `xml.etree.ElementTree` from the standard library. The CSV export plays the scheduled report from an old system.

On a real job, SFTP passwords, SOAP logins, retries, file retention and ODBC drivers each need their own work.

Here, do one thing well: turn every source into the same record shape, and say clearly which parts failed. My first legacy feed had three spellings for one customer field. Old systems have history, and you read it patiently.
