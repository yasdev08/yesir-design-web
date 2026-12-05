"use client";

import { useEffect, useState } from "react";
import { formatDA } from "@/content/pricing";
import { signSizeLabel, signSizes, type SignSize } from "@/content/signs";
import { signsCopy } from "@/content/signs-copy";
import type { Locale } from "@/i18n/config";
import { trackPixel } from "@/lib/meta-pixel";
import { cn } from "@/lib/cn";
import { WaLink } from "@/components/restaurants/ContactLinks";
import { SignScene, SIZE_COLORS, type Scene } from "./SignScene";

const defaultSize = signSizes.find((s) => s.recommended) ?? signSizes[0];

/** Reads ?taille=100x50 (or ?size=) so each ad can open the page on its own size. */
function sizeFromUrl(): SignSize | undefined {
  const params = new URLSearchParams(window.location.search);
  const raw = (params.get("taille") ?? params.get("size") ?? "").toLowerCase().replace(/\s|cm/g, "").replace("×", "x");
  return signSizes.find((s) => s.id === raw);
}

function sceneFromUrl(): Scene | undefined {
  const raw = new URLSearchParams(window.location.search).get("lieu");
  return raw === "boutique" || raw === "shop" ? "shop" : raw === "deco" ? "deco" : undefined;
}

export function SizeExplorer({ locale }: { locale: Locale }) {
  const copy = signsCopy(locale);
  const t = copy.sizes;
  const [selected, setSelected] = useState<SignSize>(defaultSize);
  const [scene, setScene] = useState<Scene>("deco");
  const [compare, setCompare] = useState(false);

  useEffect(() => {
    // Sync from the ad link once on load; the static HTML shows the default size.
    const fromUrl = sizeFromUrl();
    const sceneUrl = sceneFromUrl();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (fromUrl) setSelected(fromUrl);
    if (sceneUrl) setScene(sceneUrl);
  }, []);

  const choose = (size: SignSize) => {
    setSelected(size);
    trackPixel("CustomizeProduct", { content_name: `logo-lumineux-${size.id}`, content_ids: [size.id] });
  };

  const label = signSizeLabel(selected, locale);
  const price = selected.price !== null ? formatDA(selected.price, locale) : null;
  const sceneName = scene === "deco" ? t.scene.deco : t.scene.shop;

  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
      <div className="overflow-hidden rounded-2xl border border-lp-line bg-lp-ink-2">
        <div className="flex flex-wrap items-center gap-3 border-b border-lp-line p-3">
          <div role="radiogroup" aria-label={t.chooseSize} className="flex flex-1 gap-1 rounded-lg bg-lp-ink p-1">
            {signSizes.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={s.id === selected.id}
                onClick={() => choose(s)}
                className={cn(
                  "min-h-11 flex-1 rounded-md px-2 text-sm font-semibold transition-colors",
                  s.id === selected.id ? "bg-lp-blue text-white" : "text-lp-muted hover:text-white",
                )}
              >
                <span dir="ltr">{s.width}×{s.height}</span>
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label={t.scene.label} className="flex gap-1 rounded-lg bg-lp-ink p-1">
            {(["deco", "shop"] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                role="radio"
                aria-checked={sc === scene}
                onClick={() => setScene(sc)}
                className={cn(
                  "min-h-11 rounded-md px-3 text-sm font-medium transition-colors",
                  sc === scene ? "bg-white text-lp-ink" : "text-lp-muted hover:text-white",
                )}
              >
                {sc === "deco" ? t.scene.deco : t.scene.shop}
              </button>
            ))}
          </div>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 px-2 text-sm text-lp-muted hover:text-white">
            <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} className="size-4 accent-lp-blue" />
            {t.compare}
          </label>
        </div>
        <SignScene
          sizes={signSizes}
          selected={selected}
          scene={scene}
          compare={compare}
          labels={{ rtl: locale === "ar", person: t.person, door: t.door, desk: t.desk, counter: t.counter, demo: t.demo }}
          title={compare ? t.compareLabel : t.drawingLabel(label, sceneName)}
        />
        {compare && (
          <ul className="flex flex-wrap gap-4 border-t border-lp-line px-4 py-3 text-sm">
            {signSizes.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <span aria-hidden className="inline-block h-0.5 w-5" style={{ background: SIZE_COLORS[s.id] }} />
                <span dir="ltr">{signSizeLabel(s, locale)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-2xl border border-lp-line bg-lp-ink-2 p-6" aria-live="polite">
        <p className="text-sm text-lp-muted">{t.widthHeight}</p>
        <p className="mt-1 text-4xl font-bold tracking-tight" dir="ltr">{label}</p>
        <p className="mt-3 text-lp-muted">{selected.use[locale]}</p>
        <p className="mt-5 text-2xl font-semibold" dir={locale === "ar" ? undefined : "ltr"}>
          {price ?? t.onRequest}
        </p>
        <WaLink message={copy.messages.size(selected)} track={`explorer-${selected.id}`} className="mt-6 w-full">
          {t.cta(label)}
        </WaLink>
      </div>
    </div>
  );
}
