import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRight,
  ChartNoAxesColumn,
  History,
  Table2,
  CheckCircle2,
  Search,
  Trophy,
  ChevronDown,
  Download,
  Activity,
  BookOpen,
  X,
} from "lucide-react";
import "@fontsource-variable/manrope";
import { BlendCursor } from "@/components/ui/blend-cursor";
import "./style.css";
type Row = Record<string, string | number>;
type ResponseData = {
  source_data: Row[];
  answer: string;
  metric: string;
  source: string;
};
type Query = { question: string; match_id?: number; innings: number };
const season = [
  "Top 5 run scorers",
  "Most wickets",
  "Most sixes",
  "Points table",
  "Highest team score",
];
const match = [
  "Over by over",
  "Runs in the last five overs",
  "Powerplay wickets",
  "Top 3 run scorers",
  "Run rate",
];
const clean = (s: string) => s.replaceAll("_", " ");
const examples: Record<string, string[]> = {
  Batting: [
    "Top 5 run scorers",
    "Most fours",
    "Best batting average",
    "Total sixes",
  ],
  Bowling: [
    "Top 5 wicket takers",
    "Best economy rate",
    "Best bowling figures in an innings",
  ],
  Standings: ["Points table", "Playoff qualifiers", "Compare teams by NRR"],
  Records: [
    "Highest team score",
    "Highest individual innings",
    "Total boundaries",
    "Who won the final?",
  ],
  Player: [
    "How many runs did Jos Buttler score?",
    "Virat Kohli batting average",
    "Jasprit Bumrah wickets",
  ],
  Match: [
    "Powerplay score in match 1",
    "Death over runs in match 12",
    "Who won match 1?",
    "Second innings score in the final",
  ],
  Team: [
    "Which team hit the most sixes?",
    "How many wins did GT have?",
    "Top 5 teams by powerplay runs",
  ],
};
function App() {
  const [overview, setOverview] = useState<Record<string, number>>({});
  const [category, setCategory] = useState("All");
  const guide = useRef<HTMLDialogElement>(null);
  const [games, setGames] = useState<Row[]>([]),
    [mid, setMid] = useState(0),
    [inn, setInn] = useState(1),
    [q, setQ] = useState(""),
    [result, setResult] = useState<ResponseData>(),
    [asked, setAsked] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [table, setTable] = useState(false),
    [history, setHistory] = useState<Query[]>([]);
  const ticket = useRef(0),
    apiKey = useRef("");
  async function ask(query: Query) {
    const seq = ++ticket.current;
    setMid(query.match_id || 0);
    setInn(query.innings);
    setAsked(query.question);
    setQ("");
    setError("");
    setLoading(true);
    setResult(undefined);
    try {
      const send = (key: string) =>
        fetch("/infer", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-API-Key": key },
          body: JSON.stringify(query),
        });
      let response = await send(apiKey.current);
      if (response.status === 401 && seq === ticket.current) {
        apiKey.current =
          window.prompt("Enter the API key for this server") || "";
        if (apiKey.current) response = await send(apiKey.current);
      }
      const data = await response.json();
      if (seq !== ticket.current) return;
      if (!response.ok)
        throw Error(
          typeof data.detail === "string"
            ? data.detail
            : data.error || "Check your question.",
        );
      setResult(data);
      setMid(data.match_id || 0);
      setInn(data.innings || 1);
      query = {
        question: query.question,
        match_id: data.match_id || undefined,
        innings: data.innings || 1,
      };
      setTable(
        ["points", "nrr"].includes(data.metric) && data.source_data.length > 1,
      );
      setHistory((h) =>
        [
          query,
          ...h.filter((x) => JSON.stringify(x) !== JSON.stringify(query)),
        ].slice(0, 6),
      );
    } catch (e) {
      if (seq === ticket.current)
        setError(e instanceof Error ? e.message : "Service unavailable");
    } finally {
      if (seq === ticket.current) setLoading(false);
    }
  }
  function run(question: string, id = mid, i = inn) {
    ask({ question, match_id: id || undefined, innings: i });
  }
  useEffect(() => {
    fetch("/season")
      .then((r) => {
        if (r.ok) return r.json();
      })
      .then((data) => {
        if (data) setOverview(data);
      })
      .catch(() => setOverview({}));
    fetch("/matches")
      .then((r) => r.json())
      .then(setGames)
      .catch(() => setError("Could not load matches. Check the API."));
    run(season[0]);
  }, []);
  const rows = result?.source_data || [],
    metric = result?.metric || "",
    max = Math.max(...rows.map((r) => Number(r[metric])));
  return (
    <>
      <BlendCursor size={14} grow={4} pull={0.13} />
      <header>
        <div className="wrap nav">
          <b className="brand">
            <i aria-hidden="true">
              <Activity size={24} />
            </i>{" "}
            Crease
          </b>
          <span className="tag">Cricket analytics</span>
          <a href="/docs" data-magnetic>
            <span>API docs</span>
            <ArrowUpRight size={15} />
          </a>
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <small>
            <i /> IPL 2022 &nbsp; / &nbsp; {games.length || "—"} MATCHES
          </small>
          <h1 data-cursor-text="IPL 22">
            Ask about <em>cricket.</em>
          </h1>
          <p>Explore every match, player and over of IPL 2022.</p>
          <div className="overview">
            {[
              ["teams", "Teams"],
              ["deliveries", "Deliveries"],
              ["players", "Batters & bowlers"],
            ].map(([key, title]) => (
              <div key={key}>
                <b>{overview[key]?.toLocaleString("en-US") || "—"}</b>
                {title}
              </div>
            ))}
          </div>
          <div className="scope">
            <label>
              <Trophy size={16} />
              <select
                aria-label="Match"
                value={mid}
                onChange={(e) => {
                  const id = +e.target.value;
                  run(id ? "Over by over" : season[0], id, 1);
                }}
              >
                <option value={0}>Full tournament</option>
                {games.map((g) => (
                  <option key={g.match_id} value={g.match_id}>
                    {g.stage} · {g.title} · {g.played}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>
            {!!mid && (
              <label>
                <select
                  aria-label="Innings"
                  value={inn}
                  onChange={(e) => run("Over by over", mid, +e.target.value)}
                >
                  <option value={1}>1st innings</option>
                  <option value={2}>2nd innings</option>
                </select>
                <ChevronDown size={15} />
              </label>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) run(q.trim());
            }}
          >
            <Search />
            <input
              aria-label="Question"
              placeholder={
                mid ? "Runs in overs 10–15?" : "Who scored most runs?"
              }
              maxLength={300}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button data-magnetic aria-label="Ask question">
              <span>Ask</span>
              <ArrowRight size={20} />
            </button>
          </form>
        </section>
        <div className="chips">
          {(mid ? match : season).map((s) => (
            <button
              aria-pressed={asked === s}
              className={asked === s ? "active" : ""}
              key={s}
              onClick={() => run(s)}
            >
              {s}
            </button>
          ))}
          <button
            onClick={() => guide.current?.showModal()}
            aria-haspopup="dialog"
          >
            <BookOpen size={16} />
            Browse questions
          </button>
        </div>
        <dialog aria-labelledby="guide-title" ref={guide}>
          <div className="guidehead">
            <h2 id="guide-title">Browse questions</h2>
            <button
              aria-label="Close questions"
              onClick={() => guide.current?.close()}
            >
              <X />
            </button>
          </div>
          <p>
            Examples open the full season or the match named in the question.
            Match scores start with the first innings unless specified.
          </p>
          <div className="chips">
            {["All", ...Object.keys(examples)].map((c) => (
              <button
                key={c}
                className={category === c ? "active" : ""}
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
          {Object.entries(examples)
            .filter(([c]) => category === "All" || category === c)
            .map(([c, questions]) => (
              <section key={c}>
                <small>{c.toUpperCase()}</small>
                {questions.map((question) => (
                  <button
                    className="example"
                    key={question}
                    onClick={() => {
                      guide.current?.close();
                      run(question, 0, 1);
                      document
                        .querySelector("article")
                        ?.scrollIntoView({ block: "nearest" });
                    }}
                  >
                    {question}
                    <ArrowUpRight size={16} />
                  </button>
                ))}
              </section>
            ))}
        </dialog>
        <div className="grid">
          <article aria-live="polite">
            <small>
              <ChartNoAxesColumn size={17} />{" "}
              {rows.length > 1 ? "ANALYSIS" : "ANSWER"}
            </small>
            <h2>{asked}</h2>
            {loading && <p>Reading deliveries…</p>}
            {error && <p role="alert">{error}</p>}
            {result && (
              <>
                <div className="tools">
                  <strong>
                    {rows.length === 1 ? result.answer : clean(metric)}
                  </strong>
                  <button
                    title="Chart"
                    aria-label="Chart"
                    aria-pressed={!table}
                    className={!table ? "active" : ""}
                    onClick={() => setTable(false)}
                  >
                    <ChartNoAxesColumn />
                  </button>
                  <button
                    title="Source data"
                    aria-label="Source data"
                    aria-pressed={table}
                    className={table ? "active" : ""}
                    onClick={() => setTable(true)}
                  >
                    <Table2 />
                  </button>
                  <a
                    aria-label="Download JSON"
                    title="Download JSON"
                    download="crease.json"
                    href={
                      "data:application/json;charset=utf-8," +
                      encodeURIComponent(JSON.stringify(result, null, 2))
                    }
                  >
                    <Download />
                  </a>
                </div>
                {table ? (
                  <div className="scroll">
                    <table>
                      <thead>
                        <tr>
                          {Object.keys(rows[0]).map((k) => (
                            <th key={k}>{clean(k)}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r, i) => (
                          <tr key={i}>
                            {Object.entries(r).map(([k, v]) => (
                              <td key={k}>{v ?? "—"}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : rows.length === 1 ? (
                  <div className="facts">
                    {Object.entries(rows[0])
                      .filter(([k]) => k !== metric)
                      .map(([k, v]) => (
                        <div key={k}>
                          {clean(k)}
                          <b>{v ?? "—"}</b>
                        </div>
                      ))}
                  </div>
                ) : (
                  rows.map((r, i) => (
                    <div className="bar" key={i}>
                      <i>{String(i + 1).padStart(2, "0")}</i>
                      <span>
                        {r.player ||
                          r.batter ||
                          r.bowler ||
                          r.team ||
                          r.opponent ||
                          "Over " + r.over}
                      </span>
                      <div>
                        <div
                          style={{
                            width:
                              (max ? (100 * Number(r[metric])) / max : 0) + "%",
                          }}
                        />
                      </div>
                      <b>{r[metric]}</b>
                    </div>
                  ))
                )}
                <footer>
                  <CheckCircle2 size={16} /> {result.source} ·{" "}
                  {mid
                    ? "Match " + mid + " / Innings " + inn
                    : "Full tournament"}
                </footer>
              </>
            )}
          </article>
          <aside>
            {!mid && (
              <section className="season">
                <small>
                  <Trophy size={16} /> IPL 2022
                </small>
                <h3>Season records</h3>
                {[
                  ["Orange Cap", "Most runs"],
                  ["Purple Cap", "Most wickets"],
                  ["Champions", "Who won IPL 2022?"],
                ].map(([name, question]) => (
                  <button key={name} onClick={() => run(question)}>
                    {name}
                    <ArrowUpRight size={17} />
                  </button>
                ))}
              </section>
            )}
            <section>
              <small>
                <History size={16} /> RECENT QUESTIONS
              </small>
              {history.map((h, i) => (
                <button key={i} onClick={() => ask(h)}>
                  {h.question}
                  <em>
                    {h.match_id
                      ? "Match " + h.match_id + " · Innings " + h.innings
                      : "Full tournament"}
                  </em>
                </button>
              ))}
            </section>
          </aside>
          <section className="data-strip" aria-label="About the data">
            <div>
              <small>ABOUT THE DATA</small>
              <p className="about">
                Cricsheet supplies the IPL 2022 ball-by-ball data. Delivery
                counts include wides and no-balls. Players count once if they
                faced a delivery or bowled.
              </p>
            </div>
            <details>
              <summary>How answers are calculated</summary>
              <p className="about">
                DuckDB and Pandas calculate the numbers. Choose the table icon
                for source rows. Powerplay covers overs 1–6, middle overs 7–15
                and death overs 16–20. Rankings for economy require 120 legal
                balls and batting averages require five dismissals.
              </p>
            </details>
            <details>
              <summary>Explore in TablePlus</summary>
              <p className="about">
                From the project root run{" "}
                <code>python -m database.build_ipl_db</code>. Connect to{" "}
                <code>season.duckdb</code> with DuckDB support and try this
                query.
              </p>
              <pre>
                SELECT player, runs, sixes FROM tournament_batting ORDER BY runs
                DESC LIMIT 10
              </pre>
            </details>
          </section>
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
