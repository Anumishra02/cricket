import re

import duckdb

from agents.stats_engine import StatsEngine
from database.build_ipl_db import DB

ALIASES = {
    "JC Buttler": "Jos Buttler",
    "YS Chahal": "Yuzvendra Chahal",
    "V Kohli": "Virat Kohli",
    "RG Sharma": "Rohit Sharma",
    "HH Pandya": "Hardik Pandya",
    "KL Rahul": "KL Rahul",
    "MS Dhoni": "MS Dhoni",
    "DA Warner": "David Warner",
    "Shubman Gill": "Shubman Gill",
    "JJ Bumrah": "Jasprit Bumrah",
    "AD Russell": "Andre Russell",
    "SV Samson": "Sanju Samson",
    "S Dhawan": "Shikhar Dhawan",
}


def rows(cursor):
    keys = [c[0] for c in cursor.description]
    return [dict(zip(keys, row)) for row in cursor.fetchall()]


def identify(q, names):
    def includes(name):
        return re.search(r"\b" + re.escape(name.lower()) + r"\b", q)

    found = [n for n in names if includes(n) or includes(ALIASES.get(n, n))]
    if not found:
        found = [n for n in names if len(n.split()[-1]) > 2 and includes(n.split()[-1])]
    if len(found) > 1:
        raise ValueError(
            "Specify one player using initials and surname. Matches include "
            + ", ".join(sorted(found)[:6])
        )
    return found[0] if found else None


class DuckDBEngine:
    def overview(self):
        with duckdb.connect(DB, read_only=True) as db:
            return rows(
                db.execute("""select (select count(*) from matches) matches,
                count(*) deliveries, count(distinct team) teams,
                (select count(*) from (select batter from deliveries union select bowler from deliveries)) players
                from deliveries""")
            )[0]

    def matches(self):
        with duckdb.connect(DB, read_only=True) as db:
            return rows(db.execute("select * from matches order by played desc,match_id desc"))

    def query(self, q, p, mid, inn):
        with duckdb.connect(DB, read_only=True) as db:
            if p.intent == "bowling_figures":
                where = "where match_id=? and innings_no=?" if mid else ""
                return rows(
                    db.execute(
                        f"""select player,team,wickets,conceded,balls,title,played,match_id
                    from bowling_performances join matches using(match_id) {where}
                    order by wickets desc, conceded, balls, player limit 1""",
                        [mid, inn] if mid else [],
                    )
                )
            if p.intent == "winner":
                if mid:
                    return rows(
                        db.execute(
                            "select winner,title,played from matches where match_id=?", [mid]
                        )
                    )
                return rows(
                    db.execute("select winner,title,played from matches where stage='Final'")
                )
            teams = [t[0] for t in db.execute("select team from standings").fetchall()]
            selected = [
                t
                for t in teams
                if t.lower() in q
                or re.search(r"\b" + "".join(word[0].lower() for word in t.split()) + r"\b", q)
            ]
            if len(selected) > 1 or (selected and re.search(r"\b(vs|against)\b", q)):
                raise ValueError("Choose a single team or select a match.")
            if p.intent == "standings":
                if mid:
                    raise ValueError("Select the season for standings.")
                if selected:
                    return rows(db.execute("select * from standings where team=?", selected))
                order = "nrr desc" if p.metric == "nrr" else "points desc,nrr desc"
                return rows(
                    db.execute(f"select * from standings order by {order} limit ?", [p.limit])
                )
            names = [
                r[0]
                for r in db.execute(
                    "select player from tournament_batting union select player from tournament_bowling"
                ).fetchall()
            ]
            player = identify(q, names)
            if player and selected:
                raise ValueError("Choose either a player or a team.")
            if selected:
                q = q.replace(selected[0].lower(), "")
            if player and p.intent == "team_score":
                p.intent = "individual"
            if p.intent in ("team_score", "individual"):
                table = "innings" if p.intent == "team_score" else "batting_performances"
                order = "asc" if "lowest" in q else "desc"
                where = "where match_id=? and innings_no=?" if mid else ""
                args = [mid, inn] if mid else []
                if player or selected:
                    where += (" and " if where else "where ") + ("player=?" if player else "team=?")
                    args.append(player or selected[0])
                return rows(
                    db.execute(
                        f"select {table}.*,title,played from {table} join matches using(match_id) {where} order by runs {order},match_id limit ?",
                        args + [p.limit],
                    )
                )
            metric = p.metric
            bowling = metric in ("economy", "wickets", "bowling_average")
            table = "tournament_bowling" if bowling else "tournament_batting"
            phase = (p.start, p.end) != (1, 20)
            if (
                not mid
                and not selected
                and not phase
                and (player or p.intent == "leaders")
                and metric
                in (
                    "runs",
                    "wickets",
                    "fours",
                    "sixes",
                    "strike_rate",
                    "economy",
                    "batting_average",
                    "bowling_average",
                )
            ):
                order = (
                    "asc" if metric in ("economy", "bowling_average") or "lowest" in q else "desc"
                )
                where = (
                    "player=?"
                    if player
                    else {
                        "economy": "balls>=120",
                        "batting_average": "dismissals>=5",
                        "bowling_average": "wickets>=5",
                        "strike_rate": "balls>=100",
                    }.get(metric, "true")
                )
                return rows(
                    db.execute(
                        f"select * from {table} where {where} and {metric} is not null order by {metric} {order},player limit ?",
                        ([player] if player else []) + [p.limit],
                    )
                )
            if (
                not player
                and not selected
                and re.search(r"\b(did|does|his|her|by)\b", q)
                and p.intent == "total"
                and "over by over" not in q
            ):
                raise ValueError("Player not recognized. Use the Cricsheet surname or initials.")
            if metric in (
                "economy",
                "strike_rate",
                "batting_average",
                "bowling_average",
            ):
                raise ValueError(
                    "Select the season and a player or ranking for averages and rates."
                )
            where = "where match_id=? and innings_no=?" if mid else ""
            df = db.execute("select * from deliveries " + where, [mid, inn] if mid else []).df()
            if selected:
                field = "opponent" if bowling and not re.search(r"fell|lost", q) else "team"
                df = df[df[field] == selected[0]]
            stats = StatsEngine(df, p)
            if player:
                d = stats.data
                if metric not in ("runs", "wickets", "sixes", "fours", "boundaries"):
                    raise ValueError("Try player runs or wickets.")
                d = d[d.bowler == player] if bowling else d[d.batter == player]
                if d.empty:
                    return []
                stats.data = d.assign(runs=d.bat, wickets=d.credited)
                p.intent = "total"
                return [dict(player=player, **{metric: stats.compute(p)[0][metric]})]
            return stats.compute(p)
