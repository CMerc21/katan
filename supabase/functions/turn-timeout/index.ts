// Edge Function `turn-timeout` (docs/rules.md §19). Thin: auth and envelope
// live in _shared/handler.ts, rules live in the bundled server package.
import { handle, str } from "../_shared/handler.ts";
import { turnTimeout } from "../_shared/katan.bundle.js";

Deno.serve(handle(async ({ sql, userId, body }) => {
  const r = await turnTimeout(sql, { gameId: str(body, "gameId"), userId });
  return { ...r };
}));
