from agents.duckdb_engine import ALIASES, DuckDBEngine
from agents.query_router import QueryRouter


class CricketOrchestrator:
    def __init__(self):
        self.db = DuckDBEngine()
        self.router = QueryRouter()

    def ask(self, question, match_id=None, innings=1, use_llm=False, max_tokens=64):
        q = question.lower().strip()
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
