import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
mkdirSync("test-results", { recursive: true });
const url = "http://127.0.0.1:3237";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3237"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      BITCADE_DATA: mkdtempSync("test-results/db-"),
      BITCADE_ORIGIN: url,
    },
  },
);
let browser;
try {
  for (let i = 0; i < 60; i++) {
    if (await fetch(url).catch(() => null)) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  browser = await chromium.launch();
  const password = randomUUID();
  async function account(name) {
    const p = await browser.newPage();
    p.setDefaultTimeout(15000);
    p.on("pageerror", console.error);
    await p.goto(url, { waitUntil: "networkidle" });
    await p.getByText("Sign up", { exact: true }).first().click();
    await p.getByLabel("Handle").fill(name);
    await p.getByLabel("Password").fill(password);
    await p.getByText("Create account").click();
    await p.getByText("Lv.", { exact: false }).waitFor();
    return p;
  }
  const a = await account("maker");
  await a.getByText("Play now").click();
  await a.locator("canvas").click();
  await a.locator(".create").click();
  if (process.env.BITCADE_MODEL) {
    await a.getByLabel("Game idea").fill("Catch gold in the forest");
    await a.getByText("Generate with AI").click();
    await a.locator("canvas").waitFor({ timeout: 96000 });
    console.log("AI generated a playable preview");
  }
  await a.getByLabel("Game title").fill("Forest Dash");
  await a.getByLabel("Description and controls").fill("Tap to start");
  await a.getByText("Publish game").click();
  await a.getByRole("heading", { name: "Forest Dash" }).waitFor();
  await a.locator(".create").click();
  await a.getByText("Upload HTML").click();
  await a.locator("[type=file]").setInputFiles({
    name: "Demo.html",
    mimeType: "text/html",
    buffer: Buffer.from(
      '<button onclick="this.textContent=42">Play demo</button>',
    ),
  });
  await a.getByLabel("Description and controls").fill("Click for 42");
  await a.getByText("Preview", { exact: true }).click();
  await a.frameLocator("iframe").getByText("Play demo").click();
  await a.frameLocator("iframe").getByText("42").waitFor();
  await a.getByText("Publish game").click();
  await a
    .getByRole("heading", { name: "Demo" })
    .waitFor()
    .catch(async (e) => {
      console.log(await a.locator("body").innerText());
      throw e;
    });
  const b = await account("player");
  await b.getByText("Newest").click();
  await b.locator(".card").first().click();
  await b.getByText("Play now").click();
  await b.frameLocator("iframe").getByText("Play demo").click();
  await b.getByText("0 likes").click();
  await b.getByText("1 likes").waitFor();
  await b.getByText("New thread").click();
  await b.getByPlaceholder("Thread title").fill("Tips");
  await b.getByPlaceholder("Start the discussion…").fill("Any hints?");
  await b.getByText("Post thread").click();
  await b.getByText("Any hints?").waitFor();
  await a.reload();
  await a.getByText("Reply").click();
  await a.getByPlaceholder("Write a reply…").fill("Click once");
  await a.locator("form").getByText("Reply").click();
  await a.locator("blockquote").getByText("Click once").waitFor();
  await a.getByText("210 XP", { exact: false }).click();
  await a.getByText("Log out").click();
  await a.locator("nav .login").click();
  await a.getByLabel("Handle").fill("maker");
  await a.getByLabel("Password").fill(password);
  await a.locator("dialog button.primary").click();
  await a.getByText("210 XP", { exact: false }).waitFor();
  await b.reload();
  await b.getByText("Click once").waitFor();
  await b.getByText("Play now").click();
  await b.frameLocator("iframe").getByText("Play demo").waitFor();
  await b.locator(".links").getByText("Leaderboard").click();
  await expect(b.locator(".rank").first()).toContainText("Demo");
  await expect(b.locator(".rank").first()).toHaveText(/maker1$/);
  console.log(
    "Passed: accounts, login, play, creation, HTML, XP, likes, thread, reply, weekly ranking and repeat play",
  );
} finally {
  await browser?.close();
  server.kill();
}
