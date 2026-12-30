/** A bemutató semleges jele és neve. Cseréld a saját logódra. */
export function OfMark() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12.5l5 5L20 6.5" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="of-wordmark">
      <OfMark />
      OnboardFlow
    </span>
  );
}
