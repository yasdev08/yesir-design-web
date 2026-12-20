import { terms } from "@/config/offer";
import { Eyebrow, H2, wrap } from "./ui";
import { WaButton } from "./WaButton";

const steps = [
  { title: "Message WhatsApp", text: "Vous nous écrivez. Une photo de votre menu actuel suffit pour commencer." },
  { title: "Maquette", text: "Nous préparons la maquette de votre site et de votre menu digital." },
  { title: "Validation", text: "Vous relisez, vous demandez vos changements, nous ajustons." },
  { title: "Mise en ligne", text: `Votre site est en ligne et votre QR code est prêt. En général en ${terms.delivery}.` },
];

export function Process() {
  return (
    <section aria-labelledby="processus-title" className="bg-paper py-20 text-ink sm:py-28">
      <div className={wrap}>
        <Eyebrow>Comment ça se passe</Eyebrow>
        <H2 id="processus-title">Quatre étapes, un seul interlocuteur.</H2>
        <ol className="mt-12 grid border-t border-black/10 sm:grid-cols-4 sm:border-t-0">
          {steps.map((s, i) => (
            <li key={s.title} className="border-b border-black/10 py-7 sm:border-b-0 sm:border-t sm:pr-8">
              <span className="font-mono text-[0.95rem] font-medium text-blue">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-3 font-display text-2xl font-semibold">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10">
          <WaButton section="processus" variant="ink">
            Étape 01 : nous écrire
          </WaButton>
        </div>
      </div>
    </section>
  );
}
