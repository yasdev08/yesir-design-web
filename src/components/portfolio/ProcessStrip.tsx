import Image from "next/image";
import type { Project } from "@/content/catalog";
import type { ProjectCopy } from "@/content/copy/types";

/** "From sketch to install": one real photo per production step. */
export function ProcessStrip({ project, copy, title, id }: { project: Project; copy: ProjectCopy; title: string; id: string }) {
  if (!project.process || !copy.process) return null;
  return (
    <section aria-labelledby={id} className="container-site pb-section-sm">
      <h2 id={id} className="text-h2">{title}</h2>
      <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {project.process.map((img, i) => {
          const step = copy.process![i];
          return (
            <li key={img.src} className="overflow-hidden rounded-card border border-line bg-ink-900" data-reveal>
              <Image src={img.src} alt={`${step.title} — ${step.text}`} width={img.width} height={img.height} className="aspect-[4/3] w-full object-cover" sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" />
              <div className="p-5">
                <span className="font-mono text-eyebrow text-signal-soft">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-2 text-h3">{step.title}</h3>
                <p className="mt-1 text-sm text-fg-muted">{step.text}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
