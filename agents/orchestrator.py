import re

from agents.duckdb_engine import ALIASES, DuckDBEngine
from agents.query_router import QueryRouter


class CricketOrchestrator:
    def __init__(self):
        self.db = DuckDBEngine()
        self.router = QueryRouter()

    def ask(self, question, match_id=None, innings=1, use_llm=False, max_tokens=64):
        q = question.lower().strip()
        numbered = re.search(r"\bmatch\s*#?\s*(\d+)\b", q)
        if numbered or re.search(r"\bfinal\b", q):
            stage = numbered[1] if numbered else "Final"
            game = next((m for m in self.db.matches() if m["stage"] == stage), None)
            if not game:
                raise ValueError("Choose match 1–70 or the final.")
            if match_id and match_id != game["match_id"]:
                raise ValueError(
                    "The question and selected match differ. Choose full tournament first."
                )
            match_id = game["match_id"]
        if re.search(r"\b(second|2nd) innings", q):
            innings = 2
        elif re.search(r"\b(first|1st) innings", q):
            innings = 1
        p = self.router.route(q)
        data = self.db.query(q, p, match_id, innings)
        if not data or p.metric not in data[0]:
            raise ValueError("No matching statistic in this selection.")
        for r in data:
            for k in ("player", "batter", "bowler"):
                if k in r:
                    r[k] = ALIASES.get(r[k], r[k])

        def label(r):
            name = next(
                (r[k] for k in ("player", "batter", "bowler", "team", "opponent") if k in r),
                "",
            )
            if "over" in r:
                name = f"Over {r['over']}"
            value = r[p.metric]
            if p.intent == "bowling_figures":
                return f"{name} · {value}/{r['conceded']}"
            if (
                match_id
                and p.intent == "total"
                and "score" in q
                and "wickets" in r
                and p.metric == "runs"
            ):
                return f"{value}/{r['wickets']}"
            if p.metric == "winner":
                return value
            unit = p.metric.replace("_", " ")
            if value == 1 and unit in (
                "runs",
                "wickets",
                "sixes",
                "fours",
                "dots",
                "balls",
                "points",
            ):
                unit = "six" if unit == "sixes" else unit[:-1]
            return (f"{name} · " if name else "") + f"{value} {unit}"

        answer = "; ".join(map(label, data))
        used = False
        if use_llm:
            from agents.analyst import format_answer

            answer, used = format_answer(question, answer, max_tokens)
        return dict(
            status="success",
            answer=answer,
            intent=p.intent + "_" + p.metric,
            metric=p.metric,
            confidence=0.95,
            llm_used=used,
            source_data=data,
            source="Cricsheet · IPL 2022",
            match_id=match_id,
            innings=innings if match_id else None,
        )
