import json
import random
from pathlib import Path

import duckdb

from agents.analyst import prompt
from agents.duckdb_engine import ALIASES
from database.build_ipl_db import DB


def generate():
    with duckdb.connect(DB, read_only=True) as db:
        games = db.execute(
            "select match_id, innings_no, runs, wickets from innings order by all"
        ).fetchall()
        players = db.execute(
            "select player,runs,fours,sixes from tournament_batting order by player"
        ).fetchall()
    samples = []

    def add(question, answer):
        samples.append(
            {
                "messages": [
                    {"role": "user", "content": prompt(question, answer)},
                    {"role": "assistant", "content": f"The result is {answer}."},
                ]
            }
        )

    for mid, inn, runs, wickets in games:
        for metric, value in [("runs", runs), ("wickets", wickets)]:
            add(f"How many {metric} in match {mid}, innings {inn}?", f"{value} {metric}")
    for name, *values in players:
        name = ALIASES.get(name, name)
        for metric, value in zip(["runs", "fours", "sixes"], values):
            add(f"How many {metric} for {name}?", f"{name} · {value} {metric}")
    random.Random(22).shuffle(samples)
    for path, items in [("train.jsonl", samples[80:]), ("validation.jsonl", samples[:80])]:
        Path(path).write_text("".join(json.dumps(row) + "\n" for row in items), encoding="utf8")
        print(path, len(items))


if __name__ == "__main__":
    generate()
