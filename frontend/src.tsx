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
} from "lucide-react";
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
function Ground() {
  return (
    <svg className="art" viewBox="0 0 370 220" aria-hidden="true">
      {[155, 129, 103, 77].map((r) => (
        <ellipse
          key={r}
          cx="217"
          cy="122"
          rx={r * 1.27}
          ry={r * 0.71}
          transform="rotate(-22 217 122)"
          fill="none"
          stroke="#beffad"
          opacity=".19"
        />
      ))}
      <g transform="translate(210 120) rotate(-24) skewX(24)">
        <rect
          x="-115"
          y="-32"
          width="230"
          height="64"
          fill="#c9fe81"
          opacity=".21"
        />
        {[-1, 1].map((i) => (
          <path
            key={i}
            d={"M" + i * 85 + " -44v88 M" + i * 103 + " -32v64"}
            stroke="#daffb9"
            opacity=".8"
          />
        ))}
      </g>
      {[0, 7, 14].map((i) => (
        <path
          key={i}
          d={"M" + (277 + i) + " " + (90 - i * 0.5) + "v-50"}
          stroke="#deff9a"
          strokeWidth="4"
          strokeLinecap="round"
        />
      ))}
      <path
        d="M70 185 Q172 -65 246 114 Q270 47 354 75"
        fill="none"
        strokeDasharray="5 6"
        stroke="#ddffb0"
        opacity=".8"
      />
      <g transform="translate(168 66) rotate(32)">
        <circle r="27" fill="#ff734f" />
        <path
          d="M-6 -26Q9 0 -6 26 M0 -27Q15 0 0 27"
          stroke="#fff2dc"
          strokeWidth="2"
          strokeDasharray="3 2"
          fill="none"
        />
      </g>
    </svg>
  );
}
function App() {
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
      setTable(data.metric === "points");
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
      <header>
        <div className="wrap nav">
          <b className="brand">
            <i>///</i> Crease
          </b>
          <span className="tag">Cricket analytics</span>
          <a href="/docs">
            API docs <ArrowUpRight size={15} />
          </a>
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <Ground />
          <small>
            <Activity size={16} /> IPL 2022 &nbsp; / &nbsp;{" "}
            {games.length || "—"} MATCHES
          </small>
          <h1>Ask about cricket.</h1>
          <p>Explore the season, one delivery at a time.</p>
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
                mid
                  ? "How many runs in overs 10 to 15?"
                  : "Who scored the most runs in IPL 2022?"
              }
              maxLength={300}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button aria-label="Ask question">
              <span>Ask</span>
              <ArrowRight size={20} />
            </button>
          </form>
        </section>
        <div className="chips">
          {(mid ? match : season).map((s) => (
            <button
              className={asked === s ? "active" : ""}
              key={s}
              onClick={() => run(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="grid">
          <article aria-live="polite">
            <small>ANSWER</small>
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
                    className={!table ? "active" : ""}
                    onClick={() => setTable(false)}
                  >
                    <ChartNoAxesColumn />
                  </button>
                  <button
                    title="Source data"
                    aria-label="Source data"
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
          </aside>
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
