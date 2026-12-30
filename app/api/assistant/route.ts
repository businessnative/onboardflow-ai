import { NextResponse } from "next/server";
import { badRequest, forbidden, sameOrigin } from "@/lib/api";
import { ask } from "@/lib/ai/assistant";
import { clientKey, dailyCapReached, rateLimited } from "@/lib/rate-limit";

export const maxDuration = 30;

const MAX_QUESTION_CHARS = 500;
const MAX_PER_WINDOW = 15;

/**
 * A belső asszisztens végpontja.
 *
 * A titok szerver oldalon marad, a kérdés hossza korlátos, és a hívások száma
 * korlátozott. A válasz mindig hozza a forrásokat — ha nincs forrás, akkor a
 * válasz az, hogy nem tudjuk.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();

  // A napi plafon PÉLDÁNYONKÉNTI, nem fiókszintű védelem — lásd
  // lib/rate-limit.ts fejrészét. A per-látogató korlát előtt fut, hogy egy
  // hamisított kliens-kulcsú áradat se tudja megkerülni.
  if (dailyCapReached()) {
    return NextResponse.json(
      { error: "A bemutató elérte a napi kérdés-keretét. Próbáld újra holnap.", code: "DAILY_CAP" },
      { status: 429 },
    );
  }

  if (rateLimited(clientKey(req), MAX_PER_WINDOW)) {
    return NextResponse.json(
      {
        error:
          "Elérted a bemutató kérdés-keretét. Tíz perc múlva újra kérdezhetsz.",
        code: "RATE_LIMITED",
      },
      { status: 429 },
    );
  }

  const body = (await req.json().catch(() => null)) as { question?: unknown } | null;
  if (!body || typeof body.question !== "string") {
    return badRequest("A kérdés szöveges mező kell legyen.");
  }

  const question = body.question.slice(0, MAX_QUESTION_CHARS);

  try {
    const result = await ask(question);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Az asszisztens most nem elérhető. Próbáld újra kicsit később.", code: "INTERNAL" },
      { status: 500 },
    );
  }
}
