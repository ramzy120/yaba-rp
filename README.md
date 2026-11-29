# Yaba RP · First playable block

A TypeScript and Three.js browser prototype with a Node.js WebSocket server. The street is an original, stylized layout inspired by Yabatech and Hussey Road.

## Quick start

Use Node.js 22.12 or newer.

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000. Use a private window or another browser for a second character. Move with WASD or the arrows, drag to look around, press E to interact and B for the backpack. Phones have on-screen controls. The roast corn sample appears near the road and respawns 30 seconds after pickup.

## Railway

Create or select a Railway project, then deploy this folder from its repository or a linked Railway CLI workspace. Railway runs the build and uses the start and health-check settings in `railway.toml`. From an authenticated Railway CLI session, run `railway init` for a new project or `railway link` for an existing one, then run `railway up`. Generate a public domain for the service in Railway. Use `GAME_ORIGIN` to specify the exact public HTTPS origin if the reverse proxy changes the host.

For persistent prototype storage on Railway, attach a volume at `/data` and set `DATA_FILE=/data/players.json`. Local development defaults to `.data/players.json`. The prototype has guest sessions, a single Node process, and an in-memory live world. PostgreSQL, production accounts, proximity voice, the economy, and the 10,000-player load test are follow-up development. The prototype limits each process to 50 connections, which is a protective cap, not a benchmark.

## Development

Run `npm run dev:server` and `npm run dev` in separate terminals, then open the Vite address.
