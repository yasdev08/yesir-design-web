import { Star } from "lucide-react";
import type { ProjectSlug } from "@/content/catalog";
import { business } from "@/content/business";
import { reviews } from "@/content/reviews";
import { localeMeta } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { cn } from "@/lib/cn";
import { AnchorButton } from "@/components/ui/Button";
import { Eyebrow, Section } from "@/components/ui/Section";

/**
 * Google reviews, optionally limited to some projects. Renders nothing when
 * there is none. No Review/AggregateRating structured data on purpose: Google
 * ignores reviews a business publishes about itself.
 */
export async function Reviews({ projects, className }: { projects?: ProjectSlug[]; className?: string }) {
  const items = projects ? reviews.filter((r) => projects.includes(r.projectSlug)) : reviews;
  if (items.length === 0) return null;
  const { locale, t } = await getI18n();
  const month = new Intl.DateTimeFormat(locale === "ar" ? "ar-DZ" : localeMeta[locale].htmlLang, { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <Section tone="raised" className={cn("border-y border-line", className)} labelledBy="reviews">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <Eyebrow>{t.reviews.eyebrow}</Eyebrow>
          <h2 id="reviews" className="mt-6 text-h2 font-medium">{t.reviews.title}</h2>
        </div>
        {business.google.profileUrl && (
          <AnchorButton href={business.google.profileUrl} target="_blank" rel="noopener noreferrer" className="self-start md:self-auto" arrow>
            {t.reviews.profile}
          </AnchorButton>
        )}
      </div>
      <ul className="mt-12 grid gap-5 lg:grid-cols-2">
        {items.map((r) => {
          const text = r.text[locale];
          return (
            <li key={r.text.fr.value} className="rounded-card border border-line bg-ink-950 p-8 md:p-10" data-reveal>
              <figure>
                <p className="flex gap-1 text-signal-soft">
                  <span className="sr-only">{t.reviews.rating.replace("{n}", String(r.rating))}</span>
                  {Array.from({ length: r.rating }, (_, i) => (
                    <Star key={i} aria-hidden className="size-5 fill-current" strokeWidth={0} />
                  ))}
                </p>
                <blockquote className="mt-6 text-h3 font-medium">
                  <p>{t.reviews.quote.replace("{text}", text.value)}</p>
                </blockquote>
                <figcaption className="mt-6 text-fg-muted">
                  {r.author[locale]}
                  <span className="mt-1 block text-sm text-fg-subtle">
                    {[t.reviews.source, month.format(new Date(`${r.date}-01T00:00:00Z`)), text.translated && t.reviews.translated].filter(Boolean).join(" · ")}
                  </span>
                </figcaption>
              </figure>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
