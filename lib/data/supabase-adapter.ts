import type { DataAdapter } from "./adapter";

/**
 * Supabase háttér — az éles út.
 *
 * A séma a `supabase/migrations/0001_init.sql`: tizennégy tábla, sorszintű
 * jogosultság-szabályok (RLS) és kötelező naplózó trigger a jogosultságot
 * érintő táblákon. A szabálymotor ugyanaz marad, csak a tárolás változik.
 *
 * ŐSZINTE HATÁRVONAL: a nyilvános bemutató NEM ezen fut, és ez az adapter nincs
 * élő projekthez kötve. Azért van itt, hogy a séma ne csak dokumentáció legyen,
 * hanem valódi kapcsolódási pont — és hogy látszódjon, hova illeszkedne. Ha
 * hitelesítő adat nélkül kapcsolják be, leíró hibával áll le, nem csendben ad
 * üres adatot.
 */

const MISSING =
  "A Supabase háttér be van kapcsolva (DATA_BACKEND=supabase), de nincs hozzá kapcsolat. " +
  "Állítsd be a SUPABASE_URL és SUPABASE_SECRET_KEY változókat, és futtasd le a " +
  "supabase/migrations/0001_init.sql migrációt. A nyilvános bemutató a demó háttéren fut " +
  "(DATA_BACKEND=demo vagy nincs beállítva).";

function requireConnection(): never {
  throw new Error(MISSING);
}

export const supabaseAdapter: DataAdapter = {
  name: "supabase",

  async read() {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) requireConnection();
    requireConnection();
  },

  async write() {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) requireConnection();
    requireConnection();
  },

  async reset() {
    requireConnection();
  },

  async diagnostics() {
    // Nincs süti-korlát-csonkolás egy valódi adatbázisban — nincs mit jelezni.
    return null;
  },
};
