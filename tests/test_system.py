import duckdb
import pytest
from fastapi.testclient import TestClient

from database.build_ipl_db import DB
from service.app import app, engine

client = TestClient(app)
FINAL = 1312200


def test_source():
    with duckdb.connect(DB, read_only=True) as db:
        assert db.execute("select count(*),sum(legal) from deliveries").fetchone()[0] == 17912
        assert db.execute("select count(*) from standings where played=14").fetchone()[0] == 10
        assert db.execute("select sum(wickets)-sum(credited) from deliveries").fetchone()[0] > 0
        assert db.execute("select count(*) from innings where balls>120").fetchone()[0] == 0
        assert (
            db.execute("select sum(runs) from tournament_batting").fetchone()
            == db.execute("select sum(runs-extras) from deliveries").fetchone()
        )


@pytest.mark.parametrize(
    "q,value",
    [
        ("Who scored the most runs?", 863),
        ("Most wickets", 27),
        ("Most sixes", 45),
        ("Highest team score", 222),
        ("Top five run scorers", 863),
        ("Virat Kohli runs", 341),
        ("Jos Buttler batting average", 57.53),
        ("Points table", 20),
        ("best economy", 5.57),
    ],
)
def test_season(q, value):
    r = engine.ask(q)
    assert r["source_data"][0][r["metric"]] == value


def test_match():
    r = engine.ask("Over by over", FINAL)["source_data"]
    assert len(r) == 20
    for q, start, stop in [
        ("last five overs", 15, 20),
        ("overs 10 through 15", 9, 15),
        ("powerplay", 0, 6),
        ("middle overs", 6, 15),
        ("over 2", 1, 2),
    ]:
        assert engine.ask("runs in " + q, FINAL)["source_data"][0]["runs"] == sum(
            x["runs"] for x in r[start:stop]
        )
    assert engine.ask("run rate", FINAL)["answer"] == "6.5 run rate"
    assert engine.ask("runs", FINAL, 2)["answer"] == "133 runs"
    assert engine.ask("last three overs", FINAL, 2)["source_data"][0]["runs"] == sum(
        x["runs"] for x in engine.ask("over by over", FINAL, 2)["source_data"][-3:]
    )


@pytest.mark.parametrize(
    "q",
    [
        " ",
        "weather",
        "IPL 2024 runs",
        "Sharma runs",
        "last 0 overs",
        "overs 17 to 10",
        "runs in over 23",
    ],
)
def test_invalid(q):
    assert client.post("/infer", json={"question": q}).status_code == 422


def test_service(monkeypatch):
    assert len(client.get("/matches").json()) == 74
    for path in ["/healthz", "/readyz", "/metrics"]:
        assert client.get(path).is_success
    monkeypatch.setenv("API_KEY", "testing")
    payload = {"question": "Most wickets", "use_llm": True}
    assert client.post("/infer", json=payload).status_code == 401
    data = client.post("/infer", json=payload, headers={"X-API-Key": "testing"}).json()
    assert not data["llm_used"] and data["answer"] == "Yuzvendra Chahal · 27 wickets"


def test_entities():
    assert engine.ask("Who won IPL 2022?")["answer"] == "Gujarat Titans"
    assert engine.ask("How many points did GT get?")["answer"] == "Gujarat Titans · 20 points"
    assert engine.ask("Highest score for Kohli")["source_data"][0]["runs"] == 73
    assert engine.ask("RR runs", FINAL)["answer"] == "130 runs"
    assert engine.ask("powerplay wickets", FINAL)["answer"] == "1 wicket"
    assert engine.ask("Who scored the highest runs?")["source_data"][0]["runs"] == 863


def test_phase():
    result = engine.ask("Top 10 teams by powerplay runs")["source_data"]
    with duckdb.connect(DB, read_only=True) as db:
        expected = dict(
            db.execute(
                "select team,sum(runs) from deliveries where over_no<=6 group by team"
            ).fetchall()
        )
    assert {row["team"]: row["runs"] for row in result} == expected


def test_discovery():
    assert client.get("/season").json() == {
        "matches": 74,
        "teams": 10,
        "deliveries": 17912,
        "players": 190,
    }
    assert engine.ask("Best bowling figures in an innings")["answer"] == "Jasprit Bumrah · 5/10"
    assert engine.ask("Highest individual innings")["source_data"][0]["runs"] == 140
    assert engine.ask("Powerplay score in match 1")["match_id"] == 1304047
    assert engine.ask("Who won match 1?")["answer"] == "Kolkata Knight Riders"
    assert len(engine.ask("Playoff qualifiers")["source_data"]) == 4
    assert (
        engine.ask("Which team finished top of the points table?")["answer"]
        == "Gujarat Titans · 20 points"
    )
