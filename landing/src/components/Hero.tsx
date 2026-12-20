import { brand, formatDA, offer } from "@/config/offer";
import { WaButton } from "./WaButton";

/**
 * HOOK. Pure server component + CSS: text and CTA paint immediately,
 * nothing here waits for JavaScript or 3D.
 */
export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-blue text-paper"
    >
      {/* Thick black ribbon that draws itself across the screen. */}
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
        viewBox="0 0 1000 1000"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <path
          className="ribbon-path"
          pathLength={1}
          d="M-120 760 C 140 900, 320 520, 520 600 S 760 900, 860 640 S 980 260, 1140 300"
          stroke="#0b0b0d"
          strokeWidth="120"
          strokeLinecap="round"
        />
      </svg>

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/yesir-lockup-horizontal-mono-white.svg" alt={brand.name} width={132} height={42} className="h-9 w-auto sm:h-10" />
        <span className="eyebrow hidden text-paper/85 sm:inline">{brand.tagline}</span>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 pb-28 pt-8 sm:px-8 sm:pb-20">
        <p className="eyebrow text-paper/90">{offer.audience}</p>

        <h1
          id="hero-title"
          className="mt-4 max-w-[13ch] font-display text-[clamp(2.6rem,11vw,6.4rem)] font-extrabold leading-[0.95] tracking-[-0.03em]"
        >
          Vos clients vous trouvent. Puis ils{" "}
          <span className="whitespace-nowrap rounded-[0.18em] bg-ink px-[0.14em] text-paper">réservent.</span>
        </h1>

        <p className="rise-in mt-6 max-w-xl text-lg leading-relaxed text-paper/90 sm:text-xl">
          Nous créons le site et le menu QR de votre restaurant. On vous trouve sur Google, on consulte votre menu,
          et on vous écrit directement sur WhatsApp.
        </p>

        <div id="hero-cta" className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
          <WaButton section="hero" variant="white" className="w-full sm:w-auto">
            Écrivez-nous sur WhatsApp
          </WaButton>
          <p className="text-base text-paper/90">
            {offer.pricePrefix} <strong className="font-display text-xl font-semibold text-paper">{formatDA(offer.price)}</strong>
          </p>
        </div>
      </div>

      <a
        href="#parcours"
        className="eyebrow absolute bottom-6 left-1/2 hidden -translate-x-1/2 text-paper/80 transition-colors hover:text-paper sm:block"
      >
        Voir le parcours ↓
      </a>
    </section>
  );
}
