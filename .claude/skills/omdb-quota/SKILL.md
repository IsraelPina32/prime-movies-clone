---
name: omdb-quota
description: Checks how much of the OMDb API key was used in the last 24 hours and alerts Senhor Israel when it is close to the limit. Use when he asks about the key, quota, limit or OMDb usage, when OMDb starts refusing requests, and always before and after any task that spends OMDb requests (backfills, seeds, bulk searches, tests against the real API).
---

# OMDb quota alert

1. From the project root, run:

   ```bash
   bash .claude/skills/omdb-quota/scripts/check-quota.sh
   ```

2. Report in Portuguese, starting with the status:

   | Status | What to do |
   | :-- | :-- |
   | `OK` | Give the usage in one line. |
   | `WARNING` (80% or more) | Start the reply with "⚠️ **Alerta:**", the usage and what is left. Suggest avoiding new searches. |
   | `CRITICAL` (95% or more) | Start the reply with "🚨 **Alerta:**". Do not run anything that calls OMDb without his approval. |
   | `UNKNOWN` | Say the usage could not be read and why. Never report it as OK. |

3. Before a bulk task, add its cost to the current usage: 1 request per new search
   page plus 1 per movie without details. If the total reaches 80%, alert and ask first.

## Accuracy

- The number is a **minimum**, counted from what was saved in the database. Searches
  with no results, failed requests and use of the key outside this app are not counted.
  Always say "pelo menos".
- The limit defaults to 1000, the free plan as far as we know; his plan was not
  confirmed. For another plan, set `OMDB_DAILY_LIMIT` when running the script.
- If OMDb answers "Request limit reached!", the limit was hit, whatever the script says.
- Never print the API key.
