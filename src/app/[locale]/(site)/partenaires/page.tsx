import type { Metadata } from "next";
import { whatsappHref } from "@/config/site";
import { localePath } from "@/i18n/config";
import { getDictionary, getI18n, getLocale } from "@/i18n/server";
import { buildMetadata } from "@/lib/seo";
import { breadcrumbSchema } from "@/lib/schema";
import { routes } from "@/lib/routes";
import { AnchorButton } from "@/components/ui/Button";
import { ChannelIcon } from "@/components/ui/ChannelIcon";
import { Section, SectionHeading } from "@/components/ui/Section";
import { Breadcrumbs, PageHero } from "@/components/sections/PageHero";
import { CtaBand } from "@/components/sections/CtaBand";
import { PageTransition } from "@/components/layout/PageTransition";
import { JsonLd } from "@/components/seo/JsonLd";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const { partners } = getDictionary(locale);
  return buildMetadata({ locale, path: routes.partners, title: partners.metaTitle, description: partners.metaDescription });
}

export default async function PartnersPage() {
  const { locale, t } = await getI18n();
  const p = t.partners;
  const whatsapp = whatsappHref(p.message);

  return (
    <PageTransition>
      <PageHero
        eyebrow={p.eyebrow}
        title={p.title}
        accent={p.titleAccent}
        lead={p.lead}
        breadcrumbs={<Breadcrumbs label={t.common.breadcrumbHome} items={[{ href: localePath(locale, "/"), name: t.common.breadcrumbHome }, { name: p.navLabel }]} />}
      >
        {whatsapp && (
          <AnchorButton href={whatsapp} target="_blank" rel="noopener noreferrer" variant="primary" size="lg" className="mt-10" icon={<ChannelIcon kind="whatsapp" />}>
            {p.cta}
          </AnchorButton>
        )}
      </PageHero>

      <Section labelledBy="partners-who">
        <SectionHeading eyebrow={p.eyebrow} index="01" title={<span id="partners-who">{p.whoTitle}</span>} />
        <ul className="mt-14 border-t border-line">
          {p.who.map((item) => (
            <li key={item.title} className="grid gap-2 border-b border-line py-6 md:grid-cols-12 md:gap-8" data-reveal>
              <h3 className="text-xl font-medium md:col-span-4">{item.title}</h3>
              <p className="text-fg-muted md:col-span-8">{item.text}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section tone="paper" labelledBy="partners-steps">
        <SectionHeading eyebrow={p.eyebrow} index="02" title={<span id="partners-steps">{p.stepsTitle}</span>} />
        <ol className="mt-14 grid md:grid-cols-3">
          {p.steps.map((step, i) => (
            <li key={step.title} className="relative border-s border-line pb-10 ps-8 md:border-s-0 md:border-t md:pe-8 md:ps-0 md:pt-10" data-reveal>
              <span aria-hidden className="absolute -start-[5px] top-1 size-[9px] bg-signal md:-top-[5px] md:start-0" />
              <span className="font-mono text-xs text-fg-subtle">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-3 text-xl font-medium">{step.title}</h3>
              <p className="mt-3 text-fg-muted">{step.text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-fg-muted">{p.rewardNote}</p>
      </Section>

      <CtaBand title={p.ctaTitle} accent="" lead={p.ctaLead} whatsapp={{ label: p.cta, message: p.message }} />
      <JsonLd
        data={breadcrumbSchema(
          [
            { name: t.common.breadcrumbHome, path: "/" },
            { name: p.navLabel, path: routes.partners },
          ],
          locale,
        )}
      />
    </PageTransition>
  );
}
