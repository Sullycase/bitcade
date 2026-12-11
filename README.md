# Bitcade

Bitcade is a free, self-hosted arcade built with Next.js, React, TypeScript and SQLite. Players can try six original starter games, find creators by handle, like games and post comments, named threads and replies. Creators earn 100 XP per published game and 10 XP per current like. Every 200 XP unlocks another level.

## Run locally

Use Node.js 22.13 or newer and npm. From the repository root, run

```bash
npm ci
npm run dev
```

Open http://127.0.0.1:3218 and choose Sign up. Accounts use a handle and password. No email service or cloud account is needed. Keep the database directory private. It contains account records, sessions, posts and games. Back up the entire directory with the server stopped.

## Make a game

Choose Create game. Studio lets you pick one of six worlds, jump, dodge or catch mechanics and five starting speeds. Try Preview before publishing. To enable AI in Studio, run Ollama on the same machine and set BITCADE_MODEL to an installed model name before starting the app. The local model translates the prompt into editable settings, title and instructions. It does not write or execute arbitrary code. Without a model the manual editor still works.

For a custom game use Upload HTML. Package all scripts, styles and media in one HTML file up to 1,000,000 bytes. The game runs in a sandboxed iframe with inline scripts enabled. External resources, storage and network APIs are restricted. Use a responsive canvas or page and include touch controls. Only upload work you have the right to share.

The leaderboard counts distinct signed-in accounts that launched each game over the past seven days. Guests can play. Ties use likes, then the oldest game. The Discover carousel features the six built-in games. Newest includes every published game.

## Test and contribute

```bash
npm run check
npm run build
npx playwright install chromium
npm test
```

Tests run a production server on port 3237 with a separate database under test-results. Set BITCADE_MODEL to include an actual local generation in the test. Run node art.mjs to regenerate the pixel art. Include a regression test for fixes and desktop and mobile screenshots for interface changes.

## Hosting limits

This version is intended for local use with trusted testers. A single Node server needs persistent writable disk. BITCADE_DATA defaults to data. Set BITCADE_ORIGIN to the exact HTTPS site origin if using a reverse proxy. The start script binds to loopback. A disposable serverless filesystem will lose data.

Before accepting public uploads, review account and upload isolation, use a separate host for untrusted games, add request quotas, reporting and moderation, account recovery and backups. Keep local AI private or disable it on a shared server. The app does not include a hosted AI service.

## License

The code and original starter art are MIT licensed. Uploaded games remain their creators' work. Third-party dependencies retain their own licenses.

## Studio beta rehearsal

Use a fresh data directory for shared tests. After building, run the following from the project root.

```bash
BITCADE_BETA=1 BITCADE_DATA=data/beta npm start
```

The beta accepts Studio games. It disables local AI generation and HTML uploads and excludes existing HTML games from browsing, gameplay and rankings. Setting an HTTPS BITCADE_ORIGIN also enables beta mode. Use BITCADE_BETA=1 explicitly for local rehearsals. Keep the normal local arcade on a separate database.

Per minute, a single server accepts up to 10 signup attempts and 60 login attempts across all users. Signed-in accounts get three publish attempts, 15 discussion posts and 15 reports per minute. These limits suit small tests. They do not replace traffic controls at the hosting layer.

Run the beta test with a separate, automatically created test database.

```bash
BITCADE_BETA=1 npm test
```

### Moderating reports

A signed-in player can report a creator game or a discussion post. Review reports from the host using the same BITCADE_DATA directory as the server.

```bash
BITCADE_DATA=data/beta node moderate.mjs list
```

The queue groups reports by game and post. Treat all displayed titles and messages as untrusted player content. Use the game and post numbers from that list. Post zero means the whole creator game. For example, these commands hide and then restore thread 12 and its replies on game 7.

```bash
BITCADE_DATA=data/beta node moderate.mjs hide 7 12
BITCADE_DATA=data/beta node moderate.mjs restore 7 12
```

Changes appear on the next page load. Hiding preserves content. The dismiss command clears reports for that item without changing visibility. Check the queue regularly during a test.

### Before opening registration to the public

Assign a moderator, test backups and recovery, configure HTTPS and request limits on the host, and complete independent reviews. Keep the server on persistent storage. Run the two-account test in both modes. Verify signup, play, reporting and restoration against a staging instance before inviting players. The source repository does not deploy a hosted service.
