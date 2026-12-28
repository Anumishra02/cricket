import re
from dataclasses import dataclass


@dataclass
class QueryPlan:
    intent: str
    metric: str
    limit: int = 1
    start: int = 1
    end: int = 20


class QueryRouter:
    def route(self, q):
        q = q.lower().replace("power play", "powerplay")
        for n, s in enumerate(
            [
                "one",
                "two",
                "three",
                "four",
                "five",
                "six",
                "seven",
                "eight",
                "nine",
                "ten",
            ],
            1,
        ):
            q = re.sub(rf"\b{s}\b(?= overs?\b)|(?<=top ){s}\b", str(n), q)
        if re.search(r"\b20\d\d\b", q.replace("2022", "")):
            raise ValueError("Only IPL 2022 is available.")
        top = re.search(r"\btop\s+(\d+)", q)
        limit = int(top[1]) if top else 1
        if not 1 <= limit <= 50:
            raise ValueError("Choose 1 to 50 results.")
        for pattern, metric in [
            ("bowling average", "bowling_average"),
            ("average", "batting_average"),
            ("strike rate", "strike_rate"),
            ("econom", "economy"),
            ("wicket|purple cap", "wickets"),
            ("sixes|6s", "sixes"),
            ("fours|4s", "fours"),
            ("dot", "dots"),
            ("boundar", "boundaries"),
            ("extras", "extras"),
            ("run rate", "run_rate"),
            (r"\bruns?\b|scor|orange cap|batsm|batter", "runs"),
        ]:
            if re.search(pattern, q):
                break
        else:
            metric = ""
        if "bowling figures" in q:
            return QueryPlan("bowling_figures", "wickets")
        if "individual innings" in q:
            return QueryPlan("individual", "runs", limit)
        if "playoff" in q and re.search("qualif|team|made", q):
            return QueryPlan("standings", "points", 4)
        if re.search(r"\b(who won|champions?|winner)\b", q) and "cap" not in q:
            return QueryPlan("winner", "winner")
        if re.search(r"\b(standings|points|wins|losses|nrr)\b", q):
            metric = next((m for m in ("wins", "losses", "nrr") if m in q), "points")
            return QueryPlan("standings", metric, 1 if "finished top" in q else 10)
        if re.search("over.by.over|each over|every over", q):
            return QueryPlan("overs", "runs")
        span = re.search(r"overs?\s*(\d+)\s*(?:to|through|[-–])\s*(\d+)", q)
        tail = re.search(r"(last|first)\s+(\d+)\s+over", q)
        single = re.search(r"\bover\s+(\d+)|\b(\d+)(?:st|nd|rd|th) over", q)
        if span:
            a, b = map(int, span.groups())
        elif tail:
            n = int(tail[2])
            a, b = (-n, 20) if tail[1] == "last" else (1, n)
            if not 1 <= n <= 20:
                raise ValueError("Choose 1 to 20 overs.")
        elif single:
            a = b = int(single[1] or single[2])
        elif "powerplay" in q:
            a, b = 1, 6
        elif "death" in q:
            a, b = 16, 20
        elif "middle" in q:
            a, b = 7, 15
        else:
            a, b = 1, 20
        if a == 0 or a > b or b > 20:
            raise ValueError("Use an ascending over range within 1–20.")
        if not metric and (a, b) != (1, 20):
            metric = "runs"
        if not metric:
            raise ValueError("Try asking about runs, wickets, boundaries or the points table.")
        if (
            re.search("highest|lowest|biggest", q)
            and re.search(r"\bscores?\b", q)
            and "scorer" not in q
            and (a, b) == (1, 20)
        ):
            intent = (
                "individual" if re.search("individual|player|batter|batsman", q) else "team_score"
            )
        elif top or re.search("most|best|top|highest|leader| cap|who |lowest", q):
            intent = "teams" if "team" in q else "leaders"
        else:
            intent = "total"
        return QueryPlan(intent, metric, limit, a, b)
