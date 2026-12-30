import { NextResponse } from "next/server";
import { badRequest, forbidden, sameOrigin } from "@/lib/api";
import { analyzeRole } from "@/lib/ai/role-analysis";
import { clientKey, dailyCapReached, rateLimited } from "@/lib/rate-limit";

export const maxDuration = 30;

const MAX_PER_WINDOW = 20;

/**
 * Szerep-elemzés.
 *
 * A válasz mindig JAVASLAT. A `requiresHumanApproval` nem udvariassági mező:
 * ez a végpont nem hoz létre semmit, a terv generálása külön hívás, amit a
 * felhasználónak kell elindítania.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();

  // Lásd app/api/assistant/route.ts — ugyanaz a példányonkénti napi plafon.
  if (dailyCapReached()) {
    return NextResponse.json(
      { error: "A bemutató elérte a napi elemzés-keretét. Próbáld újra holnap.", code: "DAILY_CAP" },
      { status: 429 },
    );
  }

  if (rateLimited(clientKey(req), MAX_PER_WINDOW)) {
    return NextResponse.json(
      { error: "Elérted a bemutató elemzés-keretét. Próbáld újra tíz perc múlva.", code: "RATE_LIMITED" },
      { status: 429 },
    );
  }

  const body = (await req.json().catch(() => null)) as { roleTitle?: unknown } | null;
  if (!body || typeof body.roleTitle !== "string" || body.roleTitle.trim().length < 2) {
    return badRequest("Add meg a munkakör megnevezését.");
  }

  try {
    const analysis = await analyzeRole(body.roleTitle.trim().slice(0, 120));
    return NextResponse.json(analysis);
  } catch {
    return NextResponse.json(
      { error: "Az elemzés most nem érhető el.", code: "INTERNAL" },
      { status: 500 },
    );
  }
}
