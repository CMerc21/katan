import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { nextActor, type GameState } from "@katan/engine";
import { createLobby, joinGame, setReady, startGame, turnTimeout, type Db } from "../src/index";
import { connectTestDb, createUser, resetDatabase } from "./harness";

let sql: Db;
let host: string;
let bob: string;
let carol: string;

beforeAll(async () => {
  sql = connectTestDb();
  await resetDatabase(sql);
  host = await createUser(sql, "host@example.com", "Host");
  bob = await createUser(sql, "bob@example.com", "Bob");
  carol = await createUser(sql, "carol@example.com", "Carol");
});

afterAll(async () => {
  await sql.end();
});

async function started(turnSeconds: number): Promise<string> {
  const lobby = await createLobby(sql, { hostUserId: host, name: "Host", board: "beginner", maxPlayers: 3, turnSeconds });
  for (const u of [bob, carol]) await joinGame(sql, { code: lobby.joinCode, userId: u, name: u.slice(0, 4) });
  for (const u of [host, bob, carol]) await setReady(sql, { gameId: lobby.gameId, userId: u, ready: true });
  await startGame(sql, { gameId: lobby.gameId, userId: host });
  return lobby.gameId;
}

async function row(gameId: string) {
  const [g] = await sql<{ state: GameState; version: number; wait_key: string; wait_since: Date }[]>`select state, version, wait_key, wait_since from games where id = ${gameId}`;
  return g!;
}

describe("docs/rules.md §19 turn timer (server)", () => {
  it("§19.1 the lobby keeps the timer; the game row and every view carry when the wait began", async () => {
    const gameId = await started(30);
    const [lobby] = await sql<{ turn_seconds: number }[]>`select turn_seconds from lobby_games where id = ${gameId}`;
    expect(lobby?.turn_seconds).toBe(30);
    const g = await row(gameId);
    expect(g.wait_since).toBeInstanceOf(Date);
    expect(g.wait_key).toContain(nextActor(g.state));
    const views = await sql<{ wait_since: Date | null }[]>`select wait_since from game_views where game_id = ${gameId}`;
    expect(views.length).toBe(3);
    for (const v of views) expect(v.wait_since?.getTime()).toBe(g.wait_since.getTime());
  });

  it("§19.2 a timeout is refused before the clock runs out and played after it, by any seated player", async () => {
    const gameId = await started(30);
    const before = await row(gameId);
    const actor = nextActor(before.state);
    await expect(turnTimeout(sql, { gameId, userId: bob, now: new Date(before.wait_since.getTime() + 10_000) })).rejects.toMatchObject({ code: "NOT_YET" });
    const r = await turnTimeout(sql, { gameId, userId: carol, now: new Date(before.wait_since.getTime() + 31_000) });
    expect(r.applied).toBeGreaterThan(0);
    const after = await row(gameId);
    expect(after.version).toBe(r.version);
    expect(nextActor(after.state)).not.toBe(actor);
    expect(after.wait_key).not.toBe(before.wait_key);
    const log = await sql<{ player_id: string }[]>`select player_id from game_actions where game_id = ${gameId} and index >= ${before.version}`;
    expect(log.length).toBe(r.applied);
  });

  it("§19.1 a table without a timer refuses timeouts, and bad timer values are refused", async () => {
    const gameId = await started(0);
    await expect(turnTimeout(sql, { gameId, userId: bob, now: new Date(Date.now() + 3_600_000) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(createLobby(sql, { hostUserId: host, name: "Host", board: "beginner", maxPlayers: 3, turnSeconds: 5 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
