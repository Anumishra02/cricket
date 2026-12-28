from statistics import median, quantiles
from time import perf_counter

from agents.orchestrator import CricketOrchestrator

cases = [
    ("Orange cap", None, "Jos Buttler · 863 runs"),
    ("Purple cap", None, "Yuzvendra Chahal · 27 wickets"),
    ("Most sixes", None, "Jos Buttler · 45 sixes"),
    ("How many runs did Kohli score?", None, "Virat Kohli · 341 runs"),
    ("Highest team score", None, "Rajasthan Royals · 222 runs"),
    ("Most runs", 1312200, "Jos Buttler · 39 runs"),
    ("How many runs?", 1312200, "130 runs"),
    ("Run rate", 1312200, "6.5 run rate"),
    ("Runs in last five overs", 1312200, "36 runs"),
    ("Runs in overs 10–15", 1312200, "34 runs"),
]
if __name__ == "__main__":
    engine = CricketOrchestrator()
    times = []
    hits = 0
    for question, mid, expected in cases:
        t = perf_counter()
        answer = engine.ask(question, mid)["answer"]
        times.append(1000 * (perf_counter() - t))
        hits += answer == expected
        if answer != expected:
            print(question, answer, expected)
    print(
        f"Exact {hits}/{len(cases)} | median {median(times):.1f}ms | p95 {quantiles(times, n=100, method='inclusive')[94]:.1f}ms"
    )
    if hits / len(cases) < 0.7:
        raise SystemExit(1)
