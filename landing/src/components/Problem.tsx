import { EyeOff, FileText, MoonStar, PhoneOff } from "lucide-react";
import { Eyebrow, H2, wrap } from "./ui";
import { WaButton } from "./WaButton";

const losses = [
  {
    icon: EyeOff,
    title: "Invisible sur Google",
    text: "Un client cherche « restaurant » près de lui. Il trouve vos voisins, pas vous : il n'y a rien à cliquer à votre nom.",
  },
  {
    icon: FileText,
    title: "Un menu papier qui ne voyage pas",
    text: "Pas de photos, des prix corrigés au stylo, impossible à envoyer à un ami qui hésite.",
  },
  {
    icon: MoonStar,
    title: "Une façade qu'on ne remarque pas le soir",
    text: "Sans enseigne visible, le passant ne sait même pas que vous êtes ouvert.",
  },
  {
    icon: PhoneOff,
    title: "Des réservations qui partent ailleurs",
    text: "Il veut réserver, ne trouve ni numéro ni bouton… et appelle le restaurant d'à côté.",
  },
];

export function Problem() {
  return (
    <section aria-labelledby="probleme-title" className="bg-paper py-20 text-ink sm:py-28">
      <div className={wrap}>
        <Eyebrow>Aujourd&apos;hui</Eyebrow>
        <H2 id="probleme-title">Chaque soir, des clients passent à côté de vous.</H2>
        <ul className="mt-12 grid gap-px overflow-hidden rounded-[28px] bg-black/10 sm:grid-cols-2">
          {losses.map(({ icon: Icon, title, text }) => (
            <li key={title} className="bg-paper p-7 sm:p-9">
              <Icon aria-hidden className="size-7 text-ink" strokeWidth={1.75} />
              <h3 className="mt-5 font-display text-2xl font-semibold leading-tight">{title}</h3>
              <p className="mt-2 text-[1.02rem] leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ul>
        <div className="mt-10">
          <WaButton section="probleme" variant="blue">
            Je veux qu&apos;on me trouve
          </WaButton>
        </div>
      </div>
    </section>
  );
}
