import Image from "next/image";
import { Check } from "lucide-react";
import type { RestaurantsCopy } from "@/content/restaurants-copy";
import { hasPublicAsset } from "@/lib/public-asset";

const shot = "/projects/wonder-food/home-screen-v2.jpg";

/** "Keep the menu on your phone": live on the Wonder Food menu, shown with a real capture. */
export function HomeScreen({ copy }: { copy: RestaurantsCopy }) {
  if (!hasPublicAsset(shot)) return null;
  const h = copy.homeScreen;
  return (
    <section aria-labelledby="home-screen-title" className="mx-auto max-w-6xl px-4 pb-16 sm:pb-20">
      <div className="grid items-center gap-8 overflow-hidden rounded-card border border-lp-line bg-lp-ink-2 p-6 sm:p-10 md:grid-cols-[1fr_auto] md:gap-12">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-lp-sky rtl:tracking-normal">{h.eyebrow}</p>
          <h2 id="home-screen-title" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal">{h.title}</h2>
          <p className="mt-4 max-w-xl text-lp-muted">{h.text}</p>
          <ul className="mt-6 space-y-3">
            {[h.note, h.where].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-lp-sky" strokeWidth={2.25} />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <Image
          src={shot}
          alt={h.alt}
          width={780}
          height={1064}
          sizes="288px"
          className="mx-auto h-auto w-full max-w-72 rounded-card border border-lp-line"
        />
      </div>
    </section>
  );
}
