/**
 * Sebességkorlát a modellt hívó végpontokhoz.
 *
 * Ez a modul több route-ból importált
 * megosztott állapotot tart modulszinten, és a `lib/session.ts` fejrészében
 * leírt csapda ide is vonatkozik: Vercelen két kérés két külön példányon
 * futhat, amik között ez a `Map` NEM oszlik meg. A számláló emiatt csak
 * PÉLDÁNYONKÉNTI, best-effort védelem — nem tekinthető biztonsági határnak.
 *
 * 🔒 A TÉNYLEGES KÖLTSÉG-BACKSTOP: állíts be kiadási limitet az Anthropic
 * Console-on (console.anthropic.com → Settings → Limits) erre az API-kulcsra.
 * Ez a kód itt csökkenti a zajt és lassítja az egyértelmű visszaéléseket, de
 * NEM helyettesíti a fiókszintű korlátot — azt semmilyen alkalmazás-szintű
 * kód nem tudja kikényszeríteni több, egymástól független szerverpéldányon.
 */

const WINDOW_MS = 10 * 60 * 1000;
const MAX_SESSIONS = 5000;

const hits = new Map<string, number[]>();

export function rateLimited(key: string, max: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);

  if (list.length >= max) {
    hits.set(key, list);
    return true;
  }

  list.push(now);
  hits.set(key, list);

  if (hits.size > MAX_SESSIONS) {
    for (const [k, v] of hits) {
      if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
    }
  }
  return false;
}

/**
 * Globális, napi modellhívás-plafon — de a lehető leggyengébb értelemben
 * „globális”. A `lib/session.ts` fejrészében leírt Next.js-csapda erre a
 * modulra IS vonatkozik: minden `route.ts`, ami importálja, saját, külön
 * becsomagolt példányt kap belőle, tehát ez a számláló a gyakorlatban
 * PÉLDÁNYONKÉNT ÉS VÉGPONTONKÉNT külön él, nem az egész alkalmazásra
 * összesítve. Ez NEM téveszthető össze fiókszintű vagy akár csak
 * folyamat-szintű korláttal.
 *
 * Miért van itt mégis: egyetlen meleg példányon, egyetlen végponton belül
 * ez ténylegesen megfogja azt az esetet, amikor valaki a kliensoldali
 * kulcs-hamisítással (ld. `clientKey` korábbi hibája) megkerülné a
 * per-látogató korlátot — egy durva, de valós plusz réteg. A TÉNYLEGES
 * felső korlátot a fejlécben említett Anthropic-konzol kiadási limit adja.
 */
const DAILY_CAP = 300;
let dailyCount = 0;
let dailyWindowStart = Date.now();
const DAY_MS = 24 * 60 * 60 * 1000;

export function dailyCapReached(): boolean {
  const now = Date.now();
  if (now - dailyWindowStart > DAY_MS) {
    dailyWindowStart = now;
    dailyCount = 0;
  }
  if (dailyCount >= DAILY_CAP) return true;
  dailyCount += 1;
  return false;
}

/**
 * A kérés forrása.
 *
 * 🔒 a korábbi verzió a nyers
 * `X-Forwarded-For` BAL szélső elemét vette — az pedig, láncon áthaladva,
 * definíció szerint a KLIENS ÁLTAL BEÍRT érték, tehát kérésenként
 * tetszőlegesre cserélve minden hívás új „látogatóként” látszott, és a
 * per-kulcs korlát értelmét vesztette.
 *
 * A helyes forrás Vercelen az `x-vercel-forwarded-for` fejléc: ezt Vercel
 * éle írja felül minden bejövő kérésen, a kliens nem tudja hamisítani (bármit
 * küld is a néven, az edge eldobja és a sajátjával helyettesíti). Helyi
 * fejlesztésnél ez a fejléc nincs jelen — ott a nyers XFF marad, de ott
 * nincs is kinek hamisítania.
 */
export function clientKey(req: Request): string {
  const vercelForwarded = req.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) return vercelForwarded.split(",")[0].trim();

  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "ismeretlen";
}
