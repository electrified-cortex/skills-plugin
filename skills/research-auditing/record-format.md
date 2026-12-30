# The record file (`count.js --record <file>`)

A record is what the tools of the research run wrote themselves. A list written by the researcher is no record.

One JSON object with a list `events`, one entry for each search, page fetch and quote check:

```json
{"events": [
 {"order": 1, "kind": "search", "words": "bridge length", "address": ["https://a.example.org/x"]},
 {"order": 2, "kind": "fetch", "address": "https://a.example.org/x", "ok": true},
 {"order": 3, "kind": "fetch", "address": "https://b.example.org/y", "ok": false, "reason": "HTTP 403"},
 {"order": 4, "kind": "quote check", "address": "https://a.example.org/x", "quote": "the words", "found": true}
]}
```

| Field | In | Meaning |
| --- | --- | --- |
| `order` | all | a number, rising with time |
| `kind` | all | `search`, `fetch` or `quote check`; other kinds are ignored |
| `address` | all | the page; for a search, the list of addresses it returned |
| `words` | search | what was searched; the same words in any order are one search |
| `ok`, `reason` | fetch | `true` if the page was opened and its content came back; else `false` and why. An empty reply, raw PDF bytes, or a short reply that only says the page needs JavaScript, access is denied or it is empty = `false` |
| `quote`, `found` | quote check | the words looked for, as the row has them, and `true` or `false` |

A row is **found** only if a fetch of its page is `ok` and the last quote check of its address and quote says `found: true`. It is **not found** if that check says `false`, and **not opened** if every fetch of its page failed. A row without a quote on an opened page is `no quote`: it counts for the letter only. Else a row has no result and counts for nothing. Quotes are compared whole; letter case, runs of spaces and the kind of quote mark do not matter.
