# Crease • IPL 2022 cricket QA

Ask a question in English, select an innings and inspect the numbers behind the answer. A React and TypeScript client displays charts, rankings, a source table and a JSON download. FastAPI serves the built client and API together.

## Run locally

Use Python 3.11–3.13 and Node 22 or newer. Run from the repository root in PowerShell.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m database.build_ipl_db
npm.cmd ci --prefix frontend
npm.cmd run build --prefix frontend
python -m uvicorn service.app:app --port 7860
```

On Linux or macOS activate with `source .venv/bin/activate` and use `npm`. Open [Crease](http://127.0.0.1:7860) or [API docs](http://127.0.0.1:7860/docs). For frontend development run `npm run dev --prefix frontend` with the API on port 7860.

Docker users can run `docker compose up --build`. The image builds the frontend and database and needs network access at build time. Stop the local server first to free port 7860.

## Explore

| Question | Selection | Expected result |
| --- | --- | --- |
| Who scored the most runs? | Full tournament | Jos Buttler, 863 |
| Top five wicket takers | Full tournament | Yuzvendra Chahal leads with 27 |
| What was Kohli's highest score? | Full tournament | 73 |
| Points table | Full tournament | Gujarat Titans lead with 20 |
| Runs in the last five overs | Final, first innings | 36 |
| Over by over | Final, second innings | One row per over played |

```bash
curl http://127.0.0.1:7860/infer -H 'Content-Type: application/json' \
  -d '{"question":"Runs in overs 10 to 15","match_id":1312200,"innings":1}'
```

GET /matches lists IDs. Omitting match_id selects all innings in the season, including playoffs. For a selected match, innings defaults to 1. Use the selectors or API fields to set scope. Recent questions live in browser memory. GET /healthz checks the process, /readyz checks the match catalog and /metrics exports Prometheus metrics.

Set environment variables in the shell before launching the API. API_KEY enables the X-API-Key header on /infer. The client prompts for the key on a 401. Public metadata and metrics remain accessible. Requests to /infer are limited to 60 per minute per client IP per process. CRICKET_DB overrides the local database path for both builder and server.

## Data and calculation rules

[Cricsheet IPL JSON](https://cricsheet.org/downloads/ipl_json.zip) supplies the data. The first build downloads ipl.zip. Subsequent builds reuse it. Stop the API before rebuilding on Windows. Raw data, model weights and generated tables stay local. The tested snapshot contained 74 matches and 17,912 delivery records including illegal balls. Upstream corrections may change results.

- The builder converts zero-based overs to one-based numbers. Powerplay covers 1–6, middle 7–15 and death 16–20. Last N counts the last N overs actually started in each innings, including partial overs.
- Team runs include extras. Run rate uses legal balls. Dots are legal deliveries with zero team runs. Bowler figures exclude run-outs and conceded runs exclude byes and leg byes.
- Season rankings use DuckDB. Pandas groups deliveries for phases and innings. Batting average ranks require five dismissals, bowling averages five wickets, economy 120 legal balls and strike rate 100 balls. Ties use name order. Standings use league games only and count all-out innings as 120 balls for net run rate.
- Routing uses English keywords and a limited name dictionary. Prefer Cricsheet initials plus surname for ambiguous names. The confidence field is a rule weight. Unrecognized qualifiers may be ignored. Use one metric per question and check the scope and source rows. Other seasons, predictions, head-to-head comparisons and live scores are outside scope.

## Quality checks

```bash
python -m pip install pytest httpx ruff
ruff check .
python -m pytest -q
python -m evaluation.benchmark
node frontend/smoke.mjs
```

The last command needs Edge and the running local server with API_KEY unset. The ten fixed benchmark examples check exact answers and report local latency. CI requires 70% exact agreement. These fixtures are regression checks on the same dataset, not an independent scorecard audit.

## Optional local answer formatting

In a separate Python 3.11 environment install requirements-ml.txt, run `python -m training.generate_qa` and then `python -m training.train_sft`. Training downloads Qwen/Qwen2.5-0.5B-Instruct and uses TRL and PEFT with rank 8 LoRA adapters on q_proj and v_proj. The generator reserves 80 shuffled examples for validation. Training may require significant memory and time.

Set ADAPTER_PATH to the saved adapter directory and run the API in that environment. Send use_llm=true to /infer. The model loads from the local cache on demand. Only exact formatting variants of the computed answer pass validation. Failures fall back to the original answer with llm_used=false. The standard Docker image runs deterministic inference only.
