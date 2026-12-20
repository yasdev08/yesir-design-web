import { brand, formatDA, offer } from "@/config/offer";
import { wrap } from "./ui";
import { WaButton } from "./WaButton";

export function FinalCta() {
  return (
    <>
      <section aria-labelledby="final-title" className="relative isolate overflow-hidden bg-blue py-24 text-paper sm:py-32">
        <svg aria-hidden className="absolute inset-0 -z-10 h-full w-full" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" fill="none">
          <path d="M-100 120 C 200 40, 300 420, 560 360 S 900 80, 1120 200" stroke="#0b0b0d" strokeWidth="110" strokeLinecap="round" />
        </svg>
        <div className={wrap}>
          <p className="eyebrow text-paper/90">{brand.tagline}</p>
          <h2 id="final-title" className="mt-4 max-w-[14ch] font-display text-[clamp(2.6rem,9vw,6rem)] font-extrabold leading-[0.95] tracking-[-0.03em]">
            Le prochain client vous cherche ce soir.
          </h2>
          <div className="mt-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
            <WaButton section="final" variant="white" className="w-full sm:w-auto">
              Écrivez-nous sur WhatsApp
            </WaButton>
            <p className="text-paper/90">
              {offer.pricePrefix} <strong className="font-display text-xl font-semibold text-paper">{formatDA(offer.price)}</strong>
            </p>
          </div>
        </div>
      </section>
      <footer className="bg-ink pb-28 pt-10 text-paper/60 sm:pb-10">
        <div className={`${wrap} flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/yesir-lockup-horizontal-dark.svg" alt={brand.name} width={132} height={42} loading="lazy" className="h-9 w-auto" />
          <p className="text-sm">
            {brand.name} · {brand.city}, Algérie
          </p>
        </div>
      </footer>
    </>
  );
}
