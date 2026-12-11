"use client";
import { useState, useEffect, useRef, FormEvent } from "react";
import {
  Gamepad2,
  Trophy,
  Plus,
  Search,
  Play,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageSquare,
  Users,
  Flame,
  Clock3,
  X,
  Upload,
  ArrowUpRight,
  Star,
  Wand2,
  ArrowLeft,
  Check,
  CodeXml,
  Shuffle,
  Compass,
  Send,
} from "lucide-react";
import { Game, State, modes, worlds, starters } from "./games";
import { Player } from "./Player";
const initial: State = {
  games: worlds.map((title, i) => ({
    id: i + 1,
    title,
    description: starters[i],
    author: "bitcade",
    world: i,
    mode: [0, 1, 2, 1, 2, 0][i],
    speed: 2,
    likes: 0,
    players: 0,
    comments: 0,
    liked: 0,
    uploaded: 0,
  })),
  posts: [],
  xp: 0,
  user: "",
  ai: false,
};
const draft = {
  title: "",
  description: "",
  world: 2,
  speed: 2,
  mode: 0,
  html: "",
};
function Alien() {
  return (
    <svg viewBox="0 0 13 10" className="alien" aria-hidden>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M2 0h1v1H2zm8 0h1v1h-1zM3 1h1v1H3zm6 0h1v1H9zM2 3h2V2h5v1h2v1h1v1h1v4h-2V7h-1v2H3V7H2v2H0V5h1V4h1zm1 2v1.5h2V5zm5 0v1.5h2V5zM2 9h2v1H2zm7 0h2v1H9z"
      />
    </svg>
  );
}
async function call(id = 0, data?: object) {
  const r = await fetch(
    "/api?id=" + id,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : { cache: "no-store" },
  );
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Please try again.");
  return d;
}
export default function Arcade() {
  const [s, set] = useState(initial),
    [page, go] = useState("Discover"),
    [q, search] = useState(""),
    [slide, show] = useState(0),
    [sort, sortBy] = useState(0),
    [auth, sign] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [playing, play] = useState(false),
    [reply, to] = useState(0),
    [thread, topic] = useState(false),
    [d, edit] = useState(draft),
    [preview, test] = useState(false),
    [prompt, idea] = useState(""),
    [notice, tell] = useState(""),
    [file, upload] = useState(false);
  const selection = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const game = s.games.find((g) => g.id === s.id),
    hero = s.games.find((g) => g.id === slide + 1)!;
  const ranked = [...s.games].sort(
    (a, b) => b.players - a.players || b.likes - a.likes || a.id - b.id,
  );
  const list = (
    sort === 0
      ? [...ranked.filter((g) => g.id !== hero.id), hero]
      : [...s.games].sort((a, b) =>
          sort === 1 ? b.id - a.id : b.likes - a.likes || b.id - a.id,
        )
  ).filter((g) =>
    (g.title + " " + g.author + " " + (g.uploaded ? "HTML" : modes[g.mode]))
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  useEffect(() => {
    if (auth) dialog.current?.showModal();
    else dialog.current?.close();
    warn("");
  }, [auth]);
  useEffect(() => {
    function sync() {
      const path = location.hash.slice(1) || "Discover";
      go(path);
      search("");
      play(false);
      to(0);
      topic(false);
      warn("");
      tell("");
      test(false);
      window.scrollTo(0, 0);
      const current = Number(path.split("/")[1]) || 0;
      const launch = path.endsWith("/play");
      call(current, launch ? { action: "play", id: current } : undefined)
        .then((v) => {
          if ((location.hash.slice(1) || "Discover") === path) {
            set(v);
            play(launch);
          }
        })
        .catch(() => warn("Could not load games. Refresh to retry."));
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  function open(g: Game, launch = false) {
    location.hash = "game/" + g.id + (launch ? "/play" : "");
  }
  function member() {
    if (s.user) return true;
    sign("signup");
    return false;
  }
  async function run(
    action: string,
    values: object = {},
    form?: HTMLFormElement,
  ) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      const v = await call(s.id, { action, id: s.id, ...values });
      if (action === "generate") {
        edit({ ...d, ...v });
        test(true);
        return;
      }
      set(v);
      sign("");
      form?.reset();
      if (action === "report") tell("Report received. Thank you.");
      if (action === "play") play(true);
      if (action === "post") {
        to(0);
        topic(false);
      }
      if (action === "publish") {
        edit(draft);
        idea("");
        upload(false);
        location.hash = "game/" + v.id;
        setTimeout(() => tell("Published! +100 XP earned"), 180);
      }
      if (action === "logout") location.hash = "Discover";
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>, action: string, parent = 0) {
    e.preventDefault();
    if (action === "post" && !member()) return;
    run(
      action,
      { ...Object.fromEntries(new FormData(e.currentTarget)), parent },
      e.currentTarget,
    );
  }
  const cover = (g: Game) => (
    <img className="cover" alt="" src={"/" + g.world + ".png"} />
  );
  const stats = (g: Game) => (
    <span className="stats">
      <Users />
      {g.players}
      <Heart />
      {g.likes}
      <MessageSquare />
      {g.comments}
    </span>
  );
  const board = (full = false) => (
    <aside>
      <div className="row">
        <h2>
          <Trophy /> Leaderboard
        </h2>
        {!full && (
          <a href="#Leaderboard" aria-label="Full leaderboard">
            <ArrowUpRight />
          </a>
        )}
      </div>
      <p>Unique players · Last 7 days</p>
      {ranked.slice(0, full ? undefined : 5).map((g, i) => (
        <button key={g.id} className="rank" onClick={() => open(g)}>
          <b>{i + 1}</b>
          {cover(g)}
          <span>
            <strong>{g.title}</strong>
            <small>@{g.author}</small>
          </span>
          <Users />
          {g.players}
        </button>
      ))}
      {!full && (
        <a className="all" href="#Leaderboard">
          View leaderboard <ChevronRight />
        </a>
      )}
    </aside>
  );
  const composer = (parent = 0) => (
    <form onSubmit={(e) => submit(e, "post", parent)}>
      {thread && !parent && (
        <input
          name="subject"
          placeholder="Thread title"
          required
          maxLength={100}
        />
      )}
      <textarea
        name="body"
        required
        maxLength={1500}
        placeholder={
          parent
            ? "Write a reply…"
            : thread
              ? "Start the discussion…"
              : "Leave a comment…"
        }
      />
      <button className="primary" disabled={busy}>
        <Send />
        {parent ? "Reply" : thread ? "Post thread" : "Comment"}
      </button>
    </form>
  );
  return (
    <>
      <header>
        <nav>
          <a className="brand" href="#Discover" onClick={() => search("")}>
            <Alien />
            Bitcade
          </a>
          <div className="links">
            <a
              className={page === "Discover" ? "active" : ""}
              href="#Discover"
              onClick={() => search("")}
            >
              <Compass />
              Discover
            </a>
            <a
              className={page === "Leaderboard" ? "active" : ""}
              href="#Leaderboard"
            >
              <Trophy />
              Leaderboard
            </a>
          </div>
          <label className="search">
            <Search />
            <input
              aria-label="Search games"
              type="search"
              value={q}
              placeholder="Search"
              onChange={(e) => {
                if (page !== "Discover") {
                  history.pushState(null, "", "#Discover");
                  go("Discover");
                }
                search(e.target.value);
              }}
            />
          </label>
          <a className="create" href="#Create">
            <Plus />
            Create<span> game</span>
          </a>
          {s.user ? (
            <a className="primary" href="#Profile">
              Lv. {1 + Math.floor(s.xp / 200)} · {s.xp} XP
            </a>
          ) : (
            <>
              <button className="login" onClick={() => sign("login")}>
                Log in
              </button>
              <button className="primary" onClick={() => sign("signup")}>
                Sign up
              </button>
            </>
          )}
        </nav>
      </header>
      <main>
        {error && !auth && <p role="alert">{error}</p>}
        {page === "Discover" ? (
          <>
            {!q && (
              <section
                className="hero"
                style={{ backgroundImage: "url(/" + hero.world + ".png)" }}
              >
                <div className="shade" />
                <div className="feature">
                  <div className="badge">
                    <Star fill="currentColor" /> Featured game
                  </div>
                  <h1>{hero.title}</h1>
                  <p>{hero.description}</p>
                  <div className="actions">
                    <button
                      className="primary"
                      onClick={() => {
                        open(hero, true);
                      }}
                    >
                      <Play fill="currentColor" />
                      Play now
                    </button>
                    <button className="secondary" onClick={() => open(hero)}>
                      <MessageSquare />
                      Discussion
                    </button>
                  </div>
                </div>
                <div className="slides">
                  <button
                    aria-label="Previous game"
                    onClick={() => show((slide + 5) % 6)}
                  >
                    <ChevronLeft />
                  </button>
                  {worlds.map((t, i) => (
                    <button
                      key={t}
                      onClick={() => show(i)}
                      className={slide === i ? "dot chosen" : "dot"}
                      aria-label={t}
                    />
                  ))}
                  <button
                    aria-label="Next game"
                    onClick={() => show((slide + 1) % 6)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </section>
            )}
            <div className="columns">
              <section>
                <div className="row heading">
                  <h2>
                    <Gamepad2 />
                    {q ? "Search results" : "Explore games"}
                  </h2>
                  <button
                    onClick={() =>
                      open(s.games[Math.floor(Math.random() * s.games.length)])
                    }
                  >
                    <Shuffle />
                    Surprise me
                  </button>
                </div>
                <div className="tabs">
                  {["Trending", "Newest", "Most liked"].map((t, i) => (
                    <button
                      key={t}
                      className={sort === i ? "selected" : ""}
                      onClick={() => sortBy(i)}
                    >
                      {i === 0 ? <Flame /> : i === 1 ? <Clock3 /> : <Heart />}
                      {t}
                    </button>
                  ))}
                </div>
                <div className="cards">
                  {list.map((g) => (
                    <button className="card" key={g.id} onClick={() => open(g)}>
                      <div className="pic">
                        {cover(g)}
                        <span>{g.uploaded ? "HTML" : modes[g.mode]}</span>
                      </div>
                      <div className="info">
                        <strong>{g.title}</strong>
                        <small>
                          <Alien />@{g.author}
                        </small>
                        {stats(g)}
                      </div>
                    </button>
                  ))}
                </div>
                {!list.length && (
                  <p>
                    No matches.{" "}
                    <button onClick={() => search("")}>Clear search</button>
                  </p>
                )}
              </section>
              {board()}
            </div>
          </>
        ) : page === "Leaderboard" ? (
          <div className="narrow">{board(true)}</div>
        ) : page === "Profile" ? (
          <section className="narrow">
            <h2>
              <Alien />@{s.user}
            </h2>
            <p>
              Level {1 + Math.floor(s.xp / 200)} · {s.xp} XP
            </p>
            <progress value={s.xp % 200} max={200} />
            <p>Earn 100 XP per game and 10 XP for each like.</p>
            <a className="primary" href="#Create">
              Create game
            </a>{" "}
            <button onClick={() => run("logout")}>Log out</button>
            {s.games
              .filter((g) => g.author === s.user)
              .map((g) => (
                <button className="rank" key={g.id} onClick={() => open(g)}>
                  {cover(g)}
                  {g.title}
                </button>
              ))}
          </section>
        ) : page === "Create" ? (
          <section className="narrow">
            <div className="row">
              <h2>
                <Gamepad2 />
                Create game
              </h2>
              <span className="badge">+100 XP</span>
            </div>
            <p>
              {s.beta
                ? "Choose a world and a game type. HTML uploads are off during beta."
                : "Build a game here or upload a self-contained HTML file."}
            </p>
            <div className="tabs">
              <button
                className={!file ? "selected" : ""}
                onClick={() => {
                  upload(false);
                  test(false);
                }}
              >
                <Wand2 />
                Studio
              </button>
              {!s.beta && (
                <button
                  className={file ? "selected" : ""}
                  onClick={() => {
                    upload(true);
                    test(false);
                  }}
                >
                  <Upload />
                  Upload HTML
                </button>
              )}
            </div>
            {!file && s.ai && (
              <div className="prompt">
                <input
                  aria-label="Game idea"
                  value={prompt}
                  onChange={(e) => idea(e.target.value)}
                  placeholder="Describe a game, like a fast ocean chase"
                  maxLength={500}
                />
                <button
                  disabled={!prompt.trim() || busy}
                  onClick={() => member() && run("generate", { prompt })}
                >
                  <Wand2 />
                  {busy ? "Working…" : "Generate with AI"}
                </button>
              </div>
            )}
            {file && (
              <label>
                Single .html file up to 1 MB, with all assets included
                <input
                  type="file"
                  accept=".html,.htm"
                  onChange={async (e) => {
                    const version = ++selection.current;
                    const f = e.target.files?.[0];
                    test(false);
                    edit((prev) => ({ ...prev, html: "" }));
                    if (!f || f.size > 1000000) {
                      edit({ ...d, html: "" });
                      warn("Choose a file up to 1 MB.");
                      return;
                    }
                    warn("");
                    const html = await f.text();
                    if (selection.current === version)
                      edit((prev) => ({
                        ...prev,
                        html,
                        title:
                          prev.title ||
                          f.name.replace(/\.html?$/i, "").slice(0, 40),
                      }));
                  }}
                />
              </label>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (member())
                  run("publish", { ...d, html: file ? d.html : "" });
              }}
            >
              <label>
                Game title
                <input
                  required
                  maxLength={40}
                  value={d.title}
                  onChange={(e) => edit({ ...d, title: e.target.value })}
                />
              </label>
              <label>
                Description and controls
                <textarea
                  required
                  maxLength={200}
                  value={d.description}
                  onChange={(e) => edit({ ...d, description: e.target.value })}
                />
              </label>
              <label>Cover world</label>
              <div className="worlds">
                {worlds.map((t, i) => (
                  <button
                    type="button"
                    key={t}
                    aria-label={t}
                    aria-pressed={i === d.world}
                    onClick={() => edit({ ...d, world: i })}
                  >
                    <img className="cover" src={"/" + i + ".png"} alt="" />
                    {d.world === i && <Check />}
                  </button>
                ))}
              </div>
              {!file && (
                <div className="row">
                  <label>
                    Gameplay
                    <select
                      value={d.mode}
                      onChange={(e) => edit({ ...d, mode: +e.target.value })}
                    >
                      {modes.map((m, i) => (
                        <option value={i} key={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Speed · {d.speed}
                    <input
                      type="range"
                      min="1"
                      max="5"
                      value={d.speed}
                      onChange={(e) => edit({ ...d, speed: +e.target.value })}
                    />
                  </label>
                </div>
              )}
              {preview && <Player {...d} html={file ? d.html : ""} />}
              <div className="actions">
                <button
                  type="button"
                  className="secondary"
                  disabled={file && !d.html}
                  onClick={() => test(!preview)}
                >
                  {preview ? "Close preview" : "Preview"}
                </button>
                <button
                  className="primary"
                  disabled={busy || (file && !d.html)}
                >
                  <Upload />
                  Publish game
                </button>
              </div>
            </form>
          </section>
        ) : game ? (
          <section className="narrow">
            <a href="#Discover">
              <ArrowLeft />
              Discover
            </a>
            {notice && <p className="badge">{notice}</p>}
            <h2>{game.title}</h2>
            <p>
              @{game.author} · {game.description}
            </p>
            {playing ? (
              <Player {...game} html={s.html} />
            ) : (
              <button className="launch" onClick={() => run("play")}>
                {cover(game)}
                <span className="primary">
                  <Play />
                  Play now
                </span>
              </button>
            )}
            <div className="row">
              <button
                className={game.liked ? "active" : ""}
                onClick={() => member() && run("like")}
              >
                <Heart fill={game.liked ? "currentColor" : "none"} />
                {game.likes} likes
              </button>
              {playing && (
                <button onClick={() => play(false)}>Stop game</button>
              )}
              {game.players} weekly players
              {game.id > worlds.length && (
                <button onClick={() => member() && run("report")}>
                  Report game
                </button>
              )}
            </div>
            <div className="row">
              <h2>Discussion ({game.comments})</h2>
              <button onClick={() => topic(!thread)}>
                {thread ? (
                  "Cancel"
                ) : (
                  <>
                    <Plus />
                    New thread
                  </>
                )}
              </button>
            </div>
            {composer()}
            {s.posts
              .filter((p) => !p.parent)
              .map((p) => (
                <article key={p.id}>
                  <small>@{p.author}</small>
                  {p.subject && <h3>{p.subject}</h3>}
                  <p>{p.body}</p>
                  <button onClick={() => to(reply === p.id ? 0 : p.id)}>
                    {reply === p.id ? "Cancel" : "Reply"}
                  </button>
                  <button
                    className="report"
                    onClick={() => member() && run("report", { post: p.id })}
                  >
                    Report comment
                  </button>
                  {reply === p.id && composer(p.id)}
                  {s.posts
                    .filter((r) => r.parent === p.id)
                    .reverse()
                    .map((r) => (
                      <blockquote key={r.id}>
                        <small>@{r.author}</small>
                        <p>{r.body}</p>
                        <button
                          onClick={() =>
                            member() && run("report", { post: r.id })
                          }
                        >
                          Report reply
                        </button>
                      </blockquote>
                    ))}
                </article>
              ))}
          </section>
        ) : (
          <p>{s.id === 0 ? "Game unavailable." : "Loading game…"}</p>
        )}
        <footer>
          <CodeXml />
          <a href="https://github.com/Sullycase/bitcade">
            Bitcade · Free & open source · MIT
          </a>
        </footer>
      </main>
      <dialog ref={dialog} onCancel={() => sign("")}>
        <div className="row">
          <h2>
            <Alien />
            {auth === "signup" ? "Sign up" : "Log in"}
          </h2>
          <button aria-label="Close" onClick={() => sign("")}>
            <X />
          </button>
        </div>
        <form onSubmit={(e) => submit(e, auth)}>
          <label>
            Handle
            <input
              name="name"
              autoComplete="username"
              required
              minLength={3}
              maxLength={20}
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={
                auth === "login" ? "current-password" : "new-password"
              }
              required
              minLength={8}
              maxLength={128}
              placeholder="At least 8 characters"
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary">
            {auth === "signup" ? "Create account" : "Log in"}
          </button>
          <button
            type="button"
            onClick={() => sign(auth === "signup" ? "login" : "signup")}
          >
            {auth === "signup"
              ? "Already a member? Log in"
              : "New here? Sign up"}
          </button>
        </form>
      </dialog>
    </>
  );
}
