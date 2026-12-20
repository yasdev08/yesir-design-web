const row1 = ["Menu QR", "Site web", "Google", "WhatsApp", "Réservations"];
const row2 = ["Du premier regard", "à la vente", "Oran", "Du premier regard", "à la vente"];

function Row({ words, outlined, reverse }: { words: string[]; outlined?: boolean; reverse?: boolean }) {
  const items = [...words, ...words];
  return (
    <div className="flex overflow-hidden" aria-hidden>
      <div className={`marquee flex shrink-0 gap-[0.5em] pr-[0.5em] ${reverse ? "marquee-reverse" : ""}`}>
        {items.map((w, i) => (
          <span key={i} className={`whitespace-nowrap ${outlined ? "text-outline-white" : "text-paper"}`}>
            {w}
            <span className="ml-[0.5em] text-blue">·</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Black band with huge sliding words: solid row + outlined row, opposite directions. CSS only. */
export function SlidingWords() {
  return (
    <section aria-label="Menu QR, site web, Google, WhatsApp, réservations" className="overflow-hidden bg-ink py-10 sm:py-16">
      <div className="font-display text-[clamp(3.4rem,13vw,10rem)] font-extrabold uppercase leading-[0.95] tracking-[-0.03em]">
        <Row words={row1} />
        <Row words={row2} outlined reverse />
      </div>
    </section>
  );
}
