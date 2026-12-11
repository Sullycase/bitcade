import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { scrypt, randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { NextRequest, NextResponse } from "next/server";
import { worlds, starters } from "../games";
const folder = process.env.BITCADE_DATA || "data";
mkdirSync(folder, { recursive: true });
const db = new DatabaseSync(folder + "/arcade.sqlite");
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt TEXT,hash BLOB);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS games(id INTEGER PRIMARY KEY,title TEXT,description TEXT,author TEXT,world INTEGER,mode INTEGER,speed INTEGER,html TEXT);
CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY,game INTEGER,author TEXT,body TEXT,subject TEXT,parent INTEGER,created INTEGER);
CREATE TABLE IF NOT EXISTS likes(game INTEGER,name TEXT,PRIMARY KEY(game,name));
CREATE TABLE IF NOT EXISTS plays(game INTEGER,name TEXT,played INTEGER,PRIMARY KEY(game,name));`);
const sql = (q: string) => db.prepare(q);
worlds.forEach((title, i) =>
  sql("INSERT OR IGNORE INTO games VALUES(?,?,?,'bitcade',?,?,2,'')").run(
    i + 1,
    title,
    starters[i],
    i,
    [0, 1, 2, 1, 2, 0][i],
  ),
);
const random = () => randomBytes(32).toString("hex");
const digest = (v: string) => createHash("sha256").update(v).digest("hex");
const fail = (error: string) => NextResponse.json({ error }, { status: 400 });
const beta =
  process.env.BITCADE_BETA === "1" ||
  !!process.env.BITCADE_ORIGIN?.startsWith("https://");
const model = beta ? undefined : process.env.BITCADE_MODEL;
db.exec(`CREATE TABLE IF NOT EXISTS reports(game INTEGER,post INTEGER,reporter TEXT,created INTEGER,PRIMARY KEY(game,post,reporter));
CREATE TABLE IF NOT EXISTS hidden(game INTEGER,post INTEGER,PRIMARY KEY(game,post));
CREATE TABLE IF NOT EXISTS activity(name TEXT,kind TEXT,created INTEGER);
CREATE INDEX IF NOT EXISTS activity_lookup ON activity(name,kind,created);`);
const visible = `NOT EXISTS(SELECT 1 FROM hidden WHERE game=g.id AND post=0) ${beta ? "AND g.html=''" : ""}`;
const visiblePost =
  "NOT EXISTS(SELECT 1 FROM hidden h WHERE h.game=p.game AND h.post IN (p.id,p.parent))";
function record(name: string, kind: string, limit: number) {
  const now = Date.now();
  sql("DELETE FROM activity WHERE created<=?").run(now - 60000);
  return (
    sql(
      "INSERT INTO activity SELECT ?,?,? WHERE (SELECT COUNT(*) FROM activity WHERE name=? AND kind=?)<?",
    ).run(name, kind, now, name, kind, limit).changes > 0
  );
}
export async function GET(req: NextRequest) {
  return handle(req);
}
export async function POST(req: NextRequest) {
  if (
    req.headers.get("origin") !==
      (process.env.BITCADE_ORIGIN || "http://" + req.headers.get("host")) ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return fail("Please reload the arcade.");
  if (Number(req.headers.get("content-length")) > 2200000)
    return fail("File too large.");
  return handle(req, await req.json().catch(() => null));
}
async function handle(req: NextRequest, b?: Record<string, unknown>) {
  const token = digest(req.cookies.get("arcade")?.value || "");
  let user = String(
    sql("SELECT name FROM sessions WHERE token=? AND expires>?").get(
      token,
      Date.now(),
    )?.name || "",
  );
  let cookie = "",
    id = Number(req.nextUrl.searchParams.get("id") || 0);
  if (req.method === "POST") {
    if (!b) return fail("Missing data.");
    const { action } = b;
    if (
      beta &&
      (action === "signup" || action === "login") &&
      !record("", action, action === "signup" ? 10 : 60)
    )
      return fail("Too many requests. Try again in a minute.");
    if (
      beta &&
      user &&
      (action === "publish" || action === "post" || action === "report") &&
      !record(user, action, action === "publish" ? 3 : 15)
    )
      return fail("Slow down and try again in a minute.");
    const read = (k: string) => (typeof b[k] === "string" ? b[k].trim() : "");
    if (action === "signup" || action === "login") {
      const name = read("name").toLowerCase(),
        password = String(b.password || "");
      if (
        !/^[a-z0-9_]{3,20}$/.test(name) ||
        name === "bitcade" ||
        password.length < 8 ||
        password.length > 128
      )
        return fail(
          "Use 3–20 letters, numbers or underscores and an 8–128 character password. Bitcade is reserved.",
        );
      const record = sql("SELECT * FROM users WHERE name=?").get(name);
      const salt = String(record?.salt || random()),
        hash = (await promisify(scrypt)(password, salt, 64)) as Buffer;
      if (action === "signup") {
        if (
          !sql("INSERT OR IGNORE INTO users VALUES(?,?,?)").run(
            name,
            salt,
            hash,
          ).changes
        )
          return fail("That handle is taken.");
      } else if (!record || !timingSafeEqual(hash, record.hash as Uint8Array))
        return fail("Check your handle and password.");
      cookie = random();
      user = name;
      sql("INSERT INTO sessions VALUES(?,?,?)").run(
        digest(cookie),
        user,
        Date.now() + 2592000000,
      );
    } else if (action === "logout") {
      sql("DELETE FROM sessions WHERE token=?").run(token);
      user = "";
    } else if (!user && action !== "play") return fail("Sign in to continue.");
    else if (action === "generate" && model) {
      try {
        const result = await fetch("http://127.0.0.1:11434/api/generate", {
          method: "POST",
          body: JSON.stringify({
            model,
            stream: false,
            think: false,
            format: "json",
            options: { num_predict: 200 },
            prompt:
              "Design a tiny arcade game. Return JSON only with title (max 40 chars), description (max 200 chars, include controls), world (integer 0 castle, 1 space, 2 forest, 3 racing, 4 ocean, 5 lava), mode (integer 0 tap to jump over blocks, 1 move horizontally to dodge, 2 move horizontally to catch gold), speed (integer 1-5). Request: " +
              read("prompt").slice(0, 500),
          }),
          signal: AbortSignal.timeout(90000),
        });
        const d = JSON.parse((await result.json()).response);
        if (
          typeof d.title !== "string" ||
          typeof d.description !== "string" ||
          ![d.world, d.mode, d.speed].every(Number.isInteger) ||
          d.world < 0 ||
          d.world > 5 ||
          d.mode < 0 ||
          d.mode > 2 ||
          d.speed < 1 ||
          d.speed > 5
        )
          throw Error();
        return NextResponse.json({
          title: d.title.slice(0, 40),
          description: d.description.slice(0, 200),
          mode: d.mode,
          speed: d.speed,
          world: d.world,
        });
      } catch {
        return fail("Local AI could not finish. Try again or use the editor.");
      }
    } else if (action === "publish") {
      const { world, mode, speed } = b,
        title = read("title"),
        description = read("description"),
        html = read("html");
      if (
        (beta && !!html) ||
        !title ||
        title.length > 40 ||
        !description ||
        description.length > 200 ||
        ![0, 1, 2, 3, 4, 5].includes(Number(world)) ||
        ![0, 1, 2].includes(Number(mode)) ||
        ![1, 2, 3, 4, 5].includes(Number(speed)) ||
        Buffer.byteLength(html) > 1000000
      )
        return fail("Check the game details and file size.");
      id = Number(
        sql(
          "INSERT INTO games(title,description,author,world,mode,speed,html) VALUES(?,?,?,?,?,?,?)",
        ).run(
          title,
          description,
          user,
          Number(world),
          Number(mode),
          Number(speed),
          html,
        ).lastInsertRowid,
      );
    } else {
      id = Number(b.id);
      if (!sql(`SELECT id FROM games g WHERE id=? AND ${visible}`).get(id))
        return fail("Game not found.");
      if (action === "report") {
        const post = Number(b.post ?? 0);
        if (
          !Number.isSafeInteger(post) ||
          post < 0 ||
          (!post && id <= worlds.length) ||
          (post &&
            !sql(
              `SELECT id FROM posts p WHERE game=? AND id=? AND ${visiblePost}`,
            ).get(id, post))
        )
          return fail("Item unavailable.");
        sql("INSERT OR IGNORE INTO reports VALUES(?,?,?,?)").run(
          id,
          post,
          user,
          Date.now(),
        );
      } else if (action === "play") {
        if (user)
          sql("INSERT OR REPLACE INTO plays VALUES(?,?,?)").run(
            id,
            user,
            Date.now(),
          );
      } else if (action === "like") {
        if (
          !sql("DELETE FROM likes WHERE game=? AND name=?").run(id, user)
            .changes
        )
          sql("INSERT INTO likes VALUES(?,?)").run(id, user);
      } else if (action === "post") {
        const body = read("body"),
          subject = read("subject"),
          parent = Number(b.parent || 0);
        if (
          !body ||
          body.length > 1500 ||
          subject.length > 100 ||
          !Number.isSafeInteger(parent) ||
          (parent &&
            !sql(
              "SELECT id FROM posts p WHERE game=? AND id=? AND parent=0 AND NOT EXISTS(SELECT 1 FROM hidden WHERE game=p.game AND post=p.id)",
            ).get(id, parent))
        )
          return fail("Check your comment or thread.");
        sql(
          "INSERT INTO posts(game,author,body,subject,parent,created) VALUES(?,?,?,?,?,?)",
        ).run(id, user, body, subject, parent, Date.now());
      } else return fail("Unknown action.");
    }
  }
  const games =
    sql(`SELECT id,title,description,author,world,mode,speed,html!='' uploaded,
(SELECT count(*) FROM plays WHERE game=g.id AND played>?) players,
(SELECT count(*) FROM likes WHERE game=g.id) likes,
EXISTS(SELECT 1 FROM likes WHERE game=g.id AND name=?) liked,
(SELECT count(*) FROM posts p WHERE game=g.id AND ${visiblePost}) comments FROM games g WHERE ${visible} ORDER BY id DESC`).all(
      Date.now() - 604800000,
      user,
    );
  if (!games.some((g) => g.id === id)) id = 0;
  const xp = games.reduce(
    (n, g) => n + (g.author === user ? 100 + Number(g.likes) * 10 : 0),
    0,
  );
  const res = NextResponse.json(
    {
      user,
      games,
      xp,
      id,
      beta,
      ai: !!model,
      posts: sql(
        `SELECT * FROM posts p WHERE game=? AND ${visiblePost} ORDER BY id DESC`,
      ).all(id),
      html: beta
        ? undefined
        : sql("SELECT html FROM games WHERE id=?").get(id)?.html,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
  if (cookie || b?.action === "logout")
    res.cookies.set("arcade", cookie, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.BITCADE_ORIGIN?.startsWith("https://"),
      maxAge: cookie ? 2592000 : 0,
      path: "/",
    });
  return res;
}
