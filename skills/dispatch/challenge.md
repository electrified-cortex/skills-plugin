# Challenging a small model's findings

Modelled on `swarm`: author, challenger, arbiter. Here you are the arbiter.

1. Report in a file. Author returned text → save it yourself. A sub-agent cannot write a
   file named `report.md` or `findings.md`.
2. Challenge file: `challenge-<first 8 hex of the report's git hash-object>.md` beside the
   report. Already there and ending `END OF REPORT` → reuse it.
3. Else dispatch one fresh haiku-class `swarm-worker` (else the dispatch agent):
   `Read and follow <abs path of ../swarm/challenger-contract.md>`, the review packet
   (every file the author was given and reviewed), the report path, the challenge file
   path, budget and 403 lines. Writing the challenge file is required.
4. Trust the verdicts. Spot-check up to three against the source; one wrong → check the
   rest yourself. Check every `UNSURE` yourself, and everything if there is no usable
   challenge file.
5. Give a fixer no `REJECTED` finding. Say how many were rejected, above any return line.
6. Verdict gates something and over half are `REJECTED` or `UNSURE` → run the author again
   at standard. Every finding rejected is never a pass.

Skip it: no findings; lookups; mechanical work (compression, lint fixes); a pipeline with
its own challenger.
