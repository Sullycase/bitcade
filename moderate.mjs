import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
const path = (process.env.BITCADE_DATA || "data") + "/arcade.sqlite";
if (!existsSync(path))
  throw Error("Select an existing Bitcade database with BITCADE_DATA.");
const db = new DatabaseSync(path);
const [, , action = "list", g, p] = process.argv;
if (action === "list") {
  console.table(
    db
      .prepare(
        `SELECT r.game,r.post,count(*) reports,g.title,p.subject,p.body FROM reports r JOIN games g ON g.id=r.game LEFT JOIN posts p ON p.id=r.post GROUP BY r.game,r.post`,
      )
      .all(),
  );
} else {
  const game = Number(g),
    post = Number(p);
  if (
    !["hide", "restore", "dismiss"].includes(action) ||
    !Number.isSafeInteger(game) ||
    !Number.isSafeInteger(post) ||
    post < 0 ||
    (!post && game <= 6) ||
    !db.prepare("SELECT id FROM games WHERE id=?").get(game) ||
    (post &&
      !db.prepare("SELECT id FROM posts WHERE game=? AND id=?").get(game, post))
  )
    throw Error(
      "Use hide, restore or dismiss with a game ID and a post ID. Use post 0 for a creator game.",
    );
  const query = {
    hide: "INSERT OR IGNORE INTO hidden VALUES(?,?)",
    restore: "DELETE FROM hidden WHERE game=? AND post=?",
    dismiss: "DELETE FROM reports WHERE game=? AND post=?",
  };
  console.log(db.prepare(query[action]).run(game, post).changes, "changed");
}
db.close();
