import { MessageCircle, QrCode, RefreshCw, Smartphone, UtensilsCrossed } from "lucide-react";
import { formatDA, offer, terms } from "@/config/offer";
import { Eyebrow, H2, wrap } from "./ui";
import { WaButton } from "./WaButton";

/** Edit this list to match exactly what the pack contains. */
const items = [
  { icon: Smartphone, title: "Un site rapide sur mobile", text: "Adresse, horaires, itinéraire : tout ce qu'un client cherche avant de venir." },
  { icon: UtensilsCrossed, title: "Votre menu digital", text: "Photos, prix et catégories, lisibles en un coup d'œil sur téléphone." },
  { icon: MessageCircle, title: "Bouton WhatsApp et appel", text: "Le client réserve ou commande en un tap, directement chez vous." },
  { icon: QrCode, title: "Votre QR code prêt à imprimer", text: "Pour vos tables, votre vitrine, vos flyers : un scan ouvre votre menu." },
  {
    icon: RefreshCw,
    title: "Prix toujours à jour",
    text: `Option ${terms.monthlyIncludes} : ${formatDA(terms.monthly)} par mois.`,
  },
];

export function Offer() {
  return (
    <section id="offre" aria-labelledby="offre-title" className="bg-[#f6f6f8] py-20 text-ink sm:py-28">
      <div className={wrap}>
        <Eyebrow>Ce que vous recevez</Eyebrow>
        <H2 id="offre-title">{offer.name}.</H2>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-[28px] bg-paper p-7">
              <span className="grid size-12 place-items-center rounded-[14px] bg-ink text-paper">
                <Icon aria-hidden className="size-6" strokeWidth={1.75} />
              </span>
              <h3 className="mt-5 font-display text-xl font-semibold leading-snug">{title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{text}</p>
            </li>
          ))}
          <li className="flex flex-col justify-between rounded-[28px] bg-ink p-7 text-paper">
            <div>
              <p className="eyebrow text-blue-on-dark">{offer.pricePrefix}</p>
              <p className="mt-3 font-display text-5xl font-extrabold tracking-[-0.03em]">{formatDA(offer.price)}</p>
              <p className="mt-3 text-paper/75">Paiement : {terms.payment}.</p>
            </div>
            <WaButton section="offre" variant="blue" className="mt-8 w-full">
              Demander ma maquette
            </WaButton>
          </li>
        </ul>
      </div>
    </section>
  );
}
