import { NextResponse } from "next/server";
import type { EngineError } from "./domain/engine";

/**
 * Közös API-viselkedés.
 *
 * A szabálymotor hibái NEM 500-asok: azok szándékos, üzleti elutasítások.
 * A 409 azt mondja a kliensnek, hogy a kérés önmagában értelmes volt, csak az
 * állapot nem engedi — ez a helyes válasz arra, ha valaki jóváhagyás nélkül
 * próbál hozzáférést kiadni.
 */

const STATUS: Record<EngineError["code"], number> = {
  APPROVAL_REQUIRED: 409,
  DEPENDENCY_UNMET: 409,
  INVALID_TRANSITION: 409,
  PRIVILEGE_ESCALATION: 403,
  NOT_FOUND: 404,
  INVALID_INPUT: 400,
};

export function engineErrorResponse(error: EngineError) {
  return NextResponse.json(
    { error: error.message, code: error.code, blockedBy: error.blockedBy ?? [] },
    { status: STATUS[error.code] ?? 409 },
  );
}

export function badRequest(message: string) {
  return NextResponse.json({ error: message, code: "INVALID_INPUT" }, { status: 400 });
}

export function notFound(message = "A kért elem nem található.") {
  return NextResponse.json({ error: message, code: "NOT_FOUND" }, { status: 404 });
}

/**
 * Csak azonos eredetű kérést fogadunk el.
 *
 * A bemutatónak nincs bejelentkezése, ezért ez nem hitelesítés — de
 * megakadályozza, hogy egy másik oldalról írogassák a demó-munkameneteket.
 * Éles rendszerben ide kerülne a valódi jogosultság-ellenőrzés.
 *
 * 🔒 Az első
 * javítás a `req.url`-t próbálta megbízható forrásként használni a
 * `x-forwarded-host` fejléc helyett — élő teszten viszont kiderült, hogy a
 * Next.js `next start` alatt a Route Handler `req.url`-ja MINDIG a szerver
 * saját címére normalizál (`http://localhost:PORT/...`), függetlenül attól,
 * melyik interfészen (pl. `127.0.0.1`) érkezett ténylegesen a kérés — tehát
 * keretrendszer-belső részletre épült volna a döntés, aminek a Vercel-beli
 * viselkedése nem volt ellenőrizve.
 *
 * A végleges megoldás EXPLICIT konfiguráció: `ALLOWED_HOST` env változó
 * (vesszővel elválasztott lista, pl. a saját tárhelyes cím és/vagy egyedi
 * domain). Ha be van állítva, csakis az ott felsorolt hosztok mennek át. Ha
 * NINCS beállítva, élesben MINDENT elutasítunk (fail closed) — helyi
 * fejlesztésnél (`NODE_ENV !== "production"`) a `localhost`/`127.0.0.1` marad
 * az egyetlen kivétel, kényelmi okból.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin") ?? req.headers.get("referer") ?? "";
  if (!origin) return false;
  let host = "";
  try {
    host = new URL(origin).hostname;
  } catch {
    return false;
  }

  const allowed = (process.env.ALLOWED_HOST ?? "")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean);
  if (allowed.length > 0) return allowed.includes(host);

  if (process.env.NODE_ENV !== "production") {
    return host === "localhost" || host === "127.0.0.1";
  }

  // Éles környezet, ALLOWED_HOST nélkül: nincs megbízható alap az
  // összehasonlításra, ezért biztonságosabb mindent elutasítani, mint bármit
  // átengedni. A build ettől nem bukik el, de a demó írásvégpontjai 403-at
  // adnak, amíg az ALLOWED_HOST be nincs állítva — ez szándékos.
  return false;
}

export function forbidden(message = "A kérés nem engedélyezett erről az eredetről.") {
  return NextResponse.json({ error: message, code: "FORBIDDEN" }, { status: 403 });
}

/** Az egyszerű, sebességkorlát nélküli írások közös burka. */
export async function withOrigin(
  req: Request,
  handler: () => Promise<Response>,
): Promise<Response> {
  if (!sameOrigin(req)) return forbidden();
  try {
    return await handler();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ismeretlen hiba.";
    return NextResponse.json({ error: message, code: "INTERNAL" }, { status: 500 });
  }
}

/** Az aktuális felhasználó neve. Demóban rögzített — éles rendszerben a munkamenetből jönne. */
export const ACTING_USER = "Tóth Eszter (vezető)";
