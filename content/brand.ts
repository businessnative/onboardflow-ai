/**
 * Márka- és demó-azonosítók egy helyen — ez a white-label cserepont.
 *
 * A rendszer egy FIKTÍV cég (NovaWorks) onboarding folyamatát mutatja be.
 * Ezt sehol nem hallgatjuk el: a felületen is
 * kimondjuk, hogy demó, nem valódi ügyfél-adat.
 */

export const BRAND = {
  product: "OnboardFlow AI",
  tagline: "AI munkatársi onboarding rendszer",
  footerLine: "Bemutató, kitalált adatokkal",
} as const;

export const DEMO_COMPANY = {
  name: "NovaWorks",
  legalNote:
    "A NovaWorks kitalált cég. Minden név, adat és dokumentum a bemutatóhoz készült.",
  domain: "novaworks.example",
} as const;
