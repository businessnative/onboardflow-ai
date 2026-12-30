import { NextResponse } from "next/server";
import { forbidden, sameOrigin } from "@/lib/api";
import { getAdapter } from "@/lib/data/adapter";

/**
 * Tiszta lap.
 *
 * A látogató saját rétegét üríti — a NovaWorks közös adata érintetlen marad,
 * mert azt eleve nem lehetett írni.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();

  const adapter = await getAdapter();
  await adapter.reset();

  return NextResponse.json({ ok: true });
}
