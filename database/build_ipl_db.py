import json
import os
import zipfile
from pathlib import Path
from urllib.request import urlretrieve

import duckdb
import pandas as pd

DB = os.getenv("CRICKET_DB", "season.duckdb")


def build():
    if not Path("ipl.zip").exists():
        urlretrieve("https://cricsheet.org/downloads/ipl_json.zip", "ipl.zip")
    matches = []
    balls = []
    with zipfile.ZipFile("ipl.zip") as z:
        for line in z.read("README.txt").decode().splitlines():
            if not line.startswith("2022-"):
                continue
            mid = int(line.split(" - ")[4])
            m = json.loads(z.read(f"{mid}.json"))
            i = m["info"]
            event = i["event"]
            matches.append(
                (
                    mid,
                    i["dates"][0],
                    " vs ".join(i["teams"]),
                    i["venue"],
                    i["outcome"]["winner"],
                    str(event.get("match_number", event.get("stage"))),
                )
            )
            for n, inn in enumerate(m["innings"], 1):
                team = inn["team"]
                opponent = next(t for t in i["teams"] if t != team)
                for over in inn["overs"]:
                    for k, d in enumerate(over["deliveries"], 1):
                        r = d["runs"]
                        ex = d.get("extras", {})
                        wickets = [w for w in d.get("wickets", []) if w["kind"] != "retired hurt"]
                        wicket = wickets[0] if wickets else {}
                        assert len(wickets) <= 1
                        balls.append(
                            (
                                mid,
                                n,
                                team,
                                opponent,
                                over["over"] + 1,
                                k,
                                d["batter"],
                                d["bowler"],
                                r["total"],
                                r["batter"],
                                r["extras"],
                                r["batter"] + ex.get("wides", 0) + ex.get("noballs", 0),
                                int(not {"wides", "noballs"}.intersection(ex)),
                                int("wides" not in ex),
                                int(r["batter"] == 4 and not r.get("non_boundary")),
                                int(r["batter"] == 6 and not r.get("non_boundary")),
                                wicket.get("player_out"),
                                int(bool(wicket)),
                                int(
                                    wicket.get("kind")
                                    in (
                                        "bowled",
                                        "caught",
                                        "caught and bowled",
                                        "lbw",
                                        "stumped",
                                        "hit wicket",
                                    )
                                ),
                            )
                        )
    if len(matches) != 74:
        raise ValueError("Expected all 74 IPL 2022 games")
    with duckdb.connect(DB + ".building") as db:
        for name, rows, cols in [
            ("matches", matches, "match_id played title venue winner stage"),
            (
                "deliveries",
                balls,
                "match_id innings_no team opponent over_no ball_no batter bowler runs bat extras conceded legal faced fours sixes dismissed wickets credited",
            ),
        ]:
            db.register("frame", pd.DataFrame(rows, columns=cols.split()))
            db.execute(f"create or replace table {name} as select * from frame")
        db.execute(Path(__file__).with_name("schema.sql").read_text())
        for t in (
            "matches",
            "deliveries",
            "standings",
            "tournament_batting",
            "tournament_bowling",
        ):
            print(
                t,
                db.execute(f"select * from {t} limit 1").fetchone(),
                db.execute(f"select count(*) from {t}").fetchone(),
            )
    os.replace(DB + ".building", DB)


if __name__ == "__main__":
    build()
