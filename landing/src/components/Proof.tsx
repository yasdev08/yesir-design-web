import { ArrowUpRight } from "lucide-react";
import { Eyebrow, H2, wrap } from "./ui";

/**
 * REAL projects only. To swap a screenshot, replace the file in /public/proof
 * (portrait ~600×1230, .webp) or set `image` to null to show the [SCREENSHOT] slot.
 */
const projects: { name: string; kind: string; image: string | null; alt: string; live?: string }[] = [
  {
    name: "Wonder Food's Maraval",
    kind: "Menu digital · Oran",
    image: "/proof/wonder-food.webp",
    alt: "Menu digital de Wonder Food's Maraval sur téléphone : catégories et plats avec photos.",
    live: "https://wonderfood-menu.vercel.app",
  },
  {
    name: "Meat Love",
    kind: "Site + menu mobile · smokehouse",
    image: "/proof/meat-love.webp",
    alt: "Page d'accueil du site Meat Love sur téléphone, avec boutons « Découvrir le menu » et « Commander ».",
    live: "https://meatlove.vercel.app",
  },
  {
    name: "Bendenia Food",
    kind: "Site + commande WhatsApp · Oran",
    image: "/proof/bendenia-food.webp",
    alt: "Page d'accueil du site Bendenia Food sur téléphone, avec bouton « Commander maintenant » sur WhatsApp.",
    live: "https://bendenia-food.vercel.app",
  },
  // Hidden until we have a screenshot — uncomment and set `image` to bring it back:
  // { name: "Eyüp Sultan", kind: "Menu digital", image: "/proof/eyup-sultan.webp", alt: "…" },
  {
    name: "Maison Mia",
    kind: "Site · salon de coiffure & esthétique",
    image: "/proof/maison-mia.webp",
    alt: "Page d'accueil du site Maison Mia sur téléphone, avec bouton de rendez-vous WhatsApp.",
    live: "https://maisonmia.vercel.app",
  },
];

export function Proof() {
  return (
    <section id="preuves" aria-labelledby="preuves-title" className="bg-ink py-20 text-paper sm:py-28">
      <div className={wrap}>
        <Eyebrow dark>Projets livrés</Eyebrow>
        <H2 id="preuves-title">Ils sont déjà dans le téléphone de leurs clients.</H2>
        <ul className="-mx-5 mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {projects.map((p) => (
            <li key={p.name} className="relative w-[78%] shrink-0 snap-start sm:w-auto">
              <div className="aspect-[600/1230] overflow-hidden rounded-[28px] bg-white/5 ring-1 ring-white/10">
                {p.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image} alt={p.alt} loading="lazy" width={600} height={1230} className="h-full w-full object-cover object-top" />
                ) : (
                  <div className="grid h-full place-items-center p-6 text-center">
                    <p className="eyebrow text-paper/50">[SCREENSHOT]</p>
                  </div>
                )}
              </div>
              <div className="mt-4 flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl font-semibold">{p.name}</h3>
                  <p className="text-paper/65">{p.kind}</p>
                </div>
                {p.live && (
                  <a
                    href={p.live}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-2 text-sm text-blue-on-dark ring-1 ring-white/15 transition-colors hover:bg-white/5"
                  >
                    Voir <ArrowUpRight aria-hidden className="size-4" />
                    <span className="sr-only">le projet {p.name} en ligne</span>
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
