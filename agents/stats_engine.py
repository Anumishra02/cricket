def summary(d):
    legal = int(d.legal.sum())
    result = {k: int(d[k].sum()) for k in ["runs", "wickets", "fours", "sixes", "extras"]}
    return dict(
        **result,
        balls=legal,
        dots=int(((d.legal == 1) & (d.runs == 0)).sum()),
        boundaries=result["fours"] + result["sixes"],
        run_rate=round(result["runs"] * 6 / legal, 2) if legal else None,
    )


class StatsEngine:
    def __init__(self, d, plan):
        if plan.start < 0:
            cutoff = d.groupby(["match_id", "innings_no"]).over_no.transform("max") + plan.start
            self.data = d[d.over_no > cutoff]
        else:
            self.data = d[d.over_no.between(plan.start, plan.end)]
        if self.data.empty:
            raise ValueError("No deliveries in this selection.")

    def compute(self, p):
        d = self.data
        if p.intent == "overs":
            return [dict(over=int(k), **summary(group)) for k, group in d.groupby("over_no")]
        if p.intent in ("leaders", "teams"):
            key = (
                ("opponent" if p.metric == "wickets" else "team")
                if p.intent == "teams"
                else ("bowler" if p.metric == "wickets" else "batter")
            )
            col = (
                {"runs": "bat", "wickets": "credited"}.get(p.metric, p.metric)
                if p.intent == "leaders"
                else p.metric
            )
            if col not in (
                "runs",
                "bat",
                "wickets",
                "credited",
                "fours",
                "sixes",
                "boundaries",
            ):
                raise ValueError("Try a runs or wickets ranking.")
            values = (
                d.assign(boundaries=d.fours + d.sixes)
                .groupby(key)[col]
                .sum()
                .sort_values(ascending=False, kind="stable")
            )
            return [{key: str(k), p.metric: int(v)} for k, v in values.head(p.limit).items()]
        return [summary(d)]
