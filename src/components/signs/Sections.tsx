import Image from "next/image";
import { Check, Plus, Ruler, Wrench } from "lucide-react";
import { formatDA } from "@/content/pricing";
import { signGallery, signSizeLabel, signSizes } from "@/content/signs";
import type { SignsCopy } from "@/content/signs-copy";
import type { Locale } from "@/i18n/config";
import { hasPublicAsset } from "@/lib/public-asset";
import { cn } from "@/lib/cn";
import { CallLink, WaLink } from "@/components/restaurants/ContactLinks";
import { MediaPlaceholder } from "@/components/restaurants/MediaPlaceholder";
import { SizeExplorer } from "./SizeExplorer";

const eyebrowDark = "font-mono text-xs uppercase tracking-[0.16em] text-lp-sky rtl:tracking-normal";
const eyebrowLight = "font-mono text-xs uppercase tracking-[0.16em] text-lp-blue rtl:tracking-normal";
const h2 = "mt-3 text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal";

export function SignsHero({ copy }: { copy: SignsCopy }) {
  const h = copy.hero;
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <div aria-hidden className="bg-blueprint bg-blueprint-fade absolute inset-0" />
      <div aria-hidden className="absolute -end-32 -top-40 size-[38rem] rounded-full bg-[radial-gradient(circle,rgb(255_79_163/0.28),rgb(255_181_71/0.12)_45%,transparent_70%)]" />
      <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-10 sm:pb-14 sm:pt-16">
        <p className={eyebrowDark}>{h.eyebrow}</p>
        <h1 id="hero-title" className="mt-4 max-w-3xl text-[clamp(2rem,7.5vw,3.75rem)] font-semibold leading-[1.05] tracking-[-0.03em] rtl:leading-[1.3] rtl:tracking-normal">
          {h.title}
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-lp-muted sm:text-xl">{h.sub}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <WaLink message={copy.messages.base} track="hero" className="w-full text-lg sm:w-auto">
            {h.cta}
          </WaLink>
          <CallLink track="hero" className="w-full sm:w-auto">
            {h.call}
          </CallLink>
        </div>
        <p className="mt-5 text-sm text-lp-muted">{h.hint}</p>
      </div>
    </section>
  );
}

export function SignsSizes({ copy, locale }: { copy: SignsCopy; locale: Locale }) {
  const t = copy.sizes;
  return (
    <section id="tailles" aria-labelledby="sizes-title" className="mx-auto max-w-6xl px-4 pb-16 sm:pb-20">
      <p className={eyebrowDark}>{t.eyebrow}</p>
      <h2 id="sizes-title" className={h2}>{t.title}</h2>
      <p className="mt-2 text-lp-muted">{t.sub}</p>
      <SizeExplorer locale={locale} />
    </section>
  );
}

export function SignsCards({ copy, locale }: { copy: SignsCopy; locale: Locale }) {
  const t = copy.sizes;
  const inc = copy.included;
  return (
    <section aria-labelledby="cards-title" className="bg-lp-surface text-lp-ink">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <h2 id="cards-title" className="sr-only">{t.eyebrow}</h2>
        <ul className="grid gap-4 md:grid-cols-3 md:items-stretch">
          {signSizes.map((s) => {
            const label = signSizeLabel(s, locale);
            const highlighted = Boolean(s.recommended);
            return (
              <li
                key={s.id}
                className={cn(
                  "relative flex flex-col rounded-2xl border bg-white p-6",
                  highlighted ? "border-2 border-lp-blue shadow-[0_20px_50px_-20px_rgb(42_77_255/0.45)]" : "border-zinc-200",
                )}
              >
                {highlighted && (
                  <span className="absolute -top-3 start-6 rounded-full bg-lp-blue px-3 py-1 text-xs font-bold tracking-wider text-white rtl:tracking-normal">
                    {t.recommended}
                  </span>
                )}
                {/* Same scale on all three cards: the frame is 120 × 80 cm */}
                <div aria-hidden className="flex h-24 w-36 items-end">
                  <div
                    className="rounded-md border-2 border-lp-ink bg-[linear-gradient(90deg,#fff_60%,#d43bd8_60%)] shadow-[0_0_22px_2px_rgb(255_79_163/0.55)]"
                    style={{ width: `${(s.width / 120) * 100}%`, height: `${(s.height / 80) * 100}%` }}
                  />
                </div>
                <h3 className="mt-5 text-2xl font-bold" dir="ltr">{label}</h3>
                <p className="mt-1 text-sm text-lp-muted-dark">{s.use[locale]}</p>
                <p className="mt-4 text-3xl font-bold tracking-tight" dir={locale === "ar" ? undefined : "ltr"}>
                  {s.price !== null ? formatDA(s.price, locale) : <span className="text-xl">{t.onRequest}</span>}
                </p>
                <ul className="mb-8 mt-5 space-y-2 text-[0.95rem]">
                  {inc.items.slice(0, 3).map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-lp-blue" strokeWidth={2.25} />
                      {item}
                    </li>
                  ))}
                </ul>
                <WaLink message={copy.messages.size(s)} track={`card-${s.id}`} variant={highlighted ? "primary" : "outline"} className="mt-auto w-full">
                  {t.cta(label)}
                </WaLink>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6">
            <h3 className="text-lg font-semibold">{inc.title}</h3>
            <ul className="mt-4 space-y-2.5">
              {inc.items.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-lp-blue" strokeWidth={2.25} />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 flex items-start gap-2.5 text-sm text-lp-muted-dark">
              <Wrench aria-hidden className="mt-0.5 size-4 shrink-0" />
              {inc.notIncluded}
            </p>
          </div>
          <div className="flex flex-col rounded-2xl border border-dashed border-zinc-300 bg-white p-6">
            <Ruler aria-hidden className="size-6 text-lp-blue" />
            <h3 className="mt-3 text-lg font-semibold">{copy.custom.title}</h3>
            <p className="mt-1 text-lp-muted-dark">{copy.custom.text}</p>
            <WaLink message={copy.messages.custom} track="card-custom" variant="outline" className="mt-6 w-full sm:mt-auto">
              {copy.custom.cta}
            </WaLink>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SignsGallery({ copy, locale }: { copy: SignsCopy; locale: Locale }) {
  const g = copy.gallery;
  return (
    <section aria-labelledby="gallery-title" className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
      <p className={eyebrowDark}>{g.eyebrow}</p>
      <h2 id="gallery-title" className={h2}>{g.title}</h2>
      <ul className="mt-10 grid gap-4 sm:grid-cols-3">
        {signGallery.map((item, i) => (
          <li key={item.src} className="overflow-hidden rounded-xl border border-lp-line bg-lp-ink-2">
            <div className="relative aspect-[4/5]">
              {hasPublicAsset(item.src) ? (
                <Image src={item.src} alt={`${item.caption[locale]} ${i + 1}`} fill sizes="(min-width: 640px) 33vw, 100vw" className="object-cover" />
              ) : (
                <MediaPlaceholder label={g.placeholder} className="absolute inset-0" />
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SignsSteps({ copy }: { copy: SignsCopy }) {
  const s = copy.steps;
  return (
    <section aria-labelledby="steps-title" className="border-y border-lp-line bg-lp-ink-2">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <p className={eyebrowDark}>{s.eyebrow}</p>
        <h2 id="steps-title" className={h2}>{s.title}</h2>
        <ol className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-lp-line bg-lp-line sm:grid-cols-2 lg:grid-cols-4">
          {s.items.map((step, i) => (
            <li key={step.title} className="bg-lp-ink p-6">
              <span className="font-mono text-sm font-semibold text-lp-sky" dir="ltr">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-lp-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function SignsFaq({ copy }: { copy: SignsCopy }) {
  const f = copy.faq;
  return (
    <section aria-labelledby="faq-title" className="bg-lp-surface text-lp-ink">
      <div className="mx-auto max-w-3xl px-4 py-16 sm:py-20">
        <p className={eyebrowLight}>FAQ</p>
        <h2 id="faq-title" className={h2}>{f.eyebrow}</h2>
        <div className="mt-8 divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white">
          {f.items.map((item) => (
            <details key={item.q} className="faq-item group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-start text-lg font-semibold">
                <span>{item.q}</span>
                <Plus aria-hidden className="faq-icon size-5 shrink-0 text-lp-blue transition-transform duration-200" strokeWidth={2.25} />
              </summary>
              <p className="px-5 pb-5 text-lp-muted-dark">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SignsFinal({ copy, phone }: { copy: SignsCopy; phone: string }) {
  const f = copy.final;
  return (
    <section aria-labelledby="final-title" className="relative overflow-hidden">
      <div aria-hidden className="absolute -bottom-72 start-1/2 size-[44rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgb(255_79_163/0.25),transparent_65%)] rtl:translate-x-1/2" />
      <div className="relative mx-auto max-w-3xl px-4 py-16 text-center sm:py-24">
        <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl rtl:tracking-normal" id="final-title">{f.title}</h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-lp-muted">{f.sub}</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <WaLink message={copy.messages.base} track="final" className="text-lg">
            {f.cta}
          </WaLink>
          <CallLink track="final">
            {f.call} · <span dir="ltr">{phone}</span>
          </CallLink>
        </div>
      </div>
    </section>
  );
}

export function SignsFloating({ copy }: { copy: SignsCopy }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden">
      <WaLink message={copy.messages.base} track="floating" className="pointer-events-auto w-full rounded-full text-lg shadow-[0_12px_32px_-6px_rgb(0_0_0/0.7)]">
        {copy.floating}
      </WaLink>
    </div>
  );
}
