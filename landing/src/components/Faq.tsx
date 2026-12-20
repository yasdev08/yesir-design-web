import { formatDA, offer, terms } from "@/config/offer";
import { Eyebrow, H2, wrap } from "./ui";
import { WaButton } from "./WaButton";

/** Answers marked [PLACEHOLDER] are facts we don't have yet: replace them, never guess. */
export const faq = [
  {
    q: "En combien de temps c'est prêt ?",
    a: `En général ${terms.delivery} après réception de votre menu et de vos photos, ${terms.deliveryMax} au maximum.`,
  },
  {
    q: "Combien ça coûte ?",
    a: `${offer.pricePrefix} ${formatDA(offer.price)}. Écrivez-nous sur WhatsApp pour le prix exact de votre projet. Option ${terms.monthlyIncludes} : ${formatDA(terms.monthly)} par mois.`,
  },
  {
    q: "Et si je veux modifier quelque chose ?",
    a: `Avant la mise en ligne : [PLACEHOLDER : nombre de retouches incluses]. Après : les mises à jour de prix sont comprises dans l'option à ${formatDA(terms.monthly)} par mois.`,
  },
  {
    q: "Comment se passe le paiement ?",
    a: `${terms.payment}. Moyens de paiement : [PLACEHOLDER].`,
  },
];

export function Faq() {
  return (
    <section aria-labelledby="faq-title" className="bg-[#f6f6f8] py-20 text-ink sm:py-28">
      <div className={`${wrap} grid gap-10 lg:grid-cols-[1fr_1.4fr]`}>
        <div>
          <Eyebrow>Questions fréquentes</Eyebrow>
          <H2 id="faq-title">Vos questions, nos réponses.</H2>
          <WaButton section="faq" variant="ink" className="mt-8">
            Poser ma question
          </WaButton>
        </div>
        <div className="divide-y divide-black/10 border-y border-black/10">
          {faq.map((f) => (
            <details key={f.q} className="group">
              <summary className="flex cursor-pointer items-center justify-between gap-6 py-6 font-display text-xl font-semibold">
                {f.q}
                <span aria-hidden className="faq-plus grid size-9 shrink-0 place-items-center rounded-full bg-paper text-2xl leading-none transition-transform duration-300 ease-brand">
                  +
                </span>
              </summary>
              <p className="-mt-1 pb-6 pr-12 leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
