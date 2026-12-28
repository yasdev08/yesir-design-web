import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { restaurantProjects } from "@/content/projects";
import type { RestaurantsCopy } from "@/content/restaurants-copy";
import type { Locale } from "@/i18n/config";
import { hasPublicAsset } from "@/lib/public-asset";
import { MediaPlaceholder } from "./MediaPlaceholder";
import { WaLink } from "./ContactLinks";

export function Projects({ copy, locale }: { copy: RestaurantsCopy; locale: Locale }) {
  const pr = copy.projects;
  return (
    <section aria-labelledby="projects-title" className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-lp-sky rtl:tracking-normal">{pr.eyebrow}</p>
      <h2 id="projects-title" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal">{pr.title}</h2>
      <ul className="mt-10 grid gap-6 md:grid-cols-2">
        {restaurantProjects.map((project) => {
          const cover = hasPublicAsset(project.cover) ? project.cover : undefined;
          const shots = (project.gallery?.images ?? []).filter((s) => hasPublicAsset(s));
          const landscape = project.gallery?.aspect === "16/9";
          return (
            <li key={project.slug} className="flex flex-col overflow-hidden rounded-card border border-lp-line bg-lp-ink-2">
              <div className="relative aspect-[16/10] w-full">
                {cover ? (
                  <Image src={cover} alt={`${project.name} — ${project.line[locale]}`} fill sizes="(min-width: 768px) 560px, 100vw" className="object-cover" />
                ) : (
                  <MediaPlaceholder label={copy.proof.imagePlaceholder} className="absolute inset-0" />
                )}
              </div>
              {shots.length > 0 && (
                <ul className={landscape ? "grid grid-cols-2 gap-2 px-4 pt-4" : "grid grid-cols-3 gap-2 px-4 pt-4"}>
                  {shots.map((src, i) => (
                    <li key={src} className={`relative overflow-hidden rounded-md border border-lp-line ${landscape ? "aspect-video" : "aspect-[9/16]"}`}>
                      <Image src={src} alt={`${project.name} — ${i + 2}`} fill sizes={landscape ? "(min-width: 768px) 270px, 45vw" : "(min-width: 768px) 170px, 30vw"} className="object-cover" />
                    </li>
                  ))}
                </ul>
              )}
              {project.place && hasPublicAsset(project.place.src) && (
                <figure className="px-4 pt-4">
                  <div className="relative aspect-[2/1] overflow-hidden rounded-md border border-lp-line">
                    <Image src={project.place.src} alt={project.place.alt[locale]} fill sizes="(min-width: 768px) 530px, 92vw" className="object-cover" />
                  </div>
                  <figcaption className="mt-2 text-sm text-lp-muted">{project.place.caption[locale]}</figcaption>
                </figure>
              )}
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-xl font-semibold">{project.name}</h3>
                <p className="mt-1 text-sm text-lp-sky">{project.kind[locale]}</p>
                <p className="mt-3 text-lp-muted">{project.line[locale]}</p>
                {project.result && (
                  <div className="mt-5 border-t border-lp-line pt-5">
                    <p className="flex flex-wrap items-baseline gap-x-3">
                      <span className="text-4xl font-bold tracking-tight">{project.result.value}</span>{" "}
                      <span className="font-medium">{project.result.label[locale]}</span>
                    </p>
                    <p className="mt-1 text-sm text-lp-muted">{project.result.source[locale]}</p>
                  </div>
                )}
                <div className="mt-auto flex flex-col gap-3 pt-6 sm:flex-row sm:items-center">
                  <WaLink message={copy.messages.same(project.name)} track={`project-${project.slug}`} className="w-full sm:w-auto">
                    {pr.cta}
                  </WaLink>
                  {project.live && (
                    <a
                      href={project.live}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-12 items-center justify-center gap-2 px-2 font-medium text-lp-sky underline-offset-4 hover:underline"
                    >
                      {pr.live}
                      <span className="sr-only"> — {project.name}</span>
                      <ArrowUpRight aria-hidden className="size-4 rtl:-scale-x-100" />
                    </a>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
