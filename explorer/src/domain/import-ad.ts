import { PLACES } from "./places";
import type { AmenityId, City, Condition, PropertyType } from "./types";

/**
 * Reads what it can from a pasted advert (French, with common Arabic words).
 * Nothing is guessed: a field that isn't in the text stays empty and the form asks for it.
 */
export interface ParsedAd {
  name?: string;
  type?: PropertyType;
  city?: City;
  neighborhood?: string;
  rent?: number;
  area?: number;
  rooms?: number;
  floor?: number;
  phone?: string;
  condition?: Condition;
  amenities: AmenityId[];
  advanceMonths?: number;
  /** How ambiguous figures were read, for the user to confirm. */
  notes: string[];
}

const strip = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const num = (s: string) => Number(s.replace(/[\s\u00a0\u202f.,](?=\d{3}(\D|$))/g, "").replace(/[\s\u00a0\u202f]/g, "").replace(",", "."));

export function parseAd(raw: string): ParsedAd {
  const digits = raw.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const t = strip(digits);
  const out: ParsedAd = { amenities: [], notes: [] };

  const first = raw.split("\n").map((l) => l.trim()).find(Boolean);
  if (first) out.name = first.length > 70 ? `${first.slice(0, 67)}…` : first;

  // Phone first, so its digits are never read as a price.
  const phone = t.match(/(?:\+213|00213|0)[\s.-]?([5-7])(?:[\s.-]?\d){8}\b/) ?? t.match(/\b0[2-4]\d(?:[\s.-]?\d){6}\b/);
  if (phone) out.phone = phone[0].trim();
  const text = phone ? t.replace(phone[0], " ") : t;

  /* Rent. Everyday Algerian prices are in centimes: "4 millions" = 40 000 DA. */
  const yearly = /(?:par|\/)\s*an\b|annuel|l'annee|سنة|سنوي/.test(text);
  const mil = text.match(/(\d+(?:[.,]\d+)?)\s*(?:millions?\b|مليون|ملاين|ملايين)/);
  const da = [...text.matchAll(/(?<!\d)(\d{1,3}(?:[\s\u00a0\u202f.,]\d{3})+|\d+)\s*(?:da\b|dzd\b|dinars?\b|دج|دينار)/g)].map((m) => num(m[1])).filter((v) => v >= 1000);
  if (mil) {
    const v = num(mil[1]);
    out.rent = Math.round(v * 10000);
    out.notes.push(`Read “${mil[0].trim()}” as centimes: ${out.rent} DA. Confirm with the owner.`);
  } else if (da.length) {
    out.rent = da[0];
  }
  if (out.rent && yearly && !/(?:par|\/)\s*mois|mensuel|شهر/.test(text)) {
    out.notes.push(`The ad gives a yearly rent; divided by 12.`);
    out.rent = Math.round(out.rent / 12);
  }
  if (out.rent && out.rent > 1_000_000) out.notes.push("That rent is unusually high. It may be a sale price or in centimes.");

  const area = text.match(/(\d+(?:[.,]\d+)?)\s*(?:m2|m²|metres? carres?|متر)/);
  if (area) out.area = num(area[1]);
  const rooms = text.match(/\b[ft]\s?([1-9])\b/) ?? text.match(/(\d)\s*(?:pieces?|chambres?|bureaux|غرف)/);
  if (rooms) out.rooms = Number(rooms[1]);
  if (/rez[\s-]*de[\s-]*chaussee|\brdc\b|طابق ارضي|الطابق الارضي/.test(text)) out.floor = 0;
  else {
    const fl = text.match(/(\d{1,2})\s*(?:er|ere|eme|e)?\s*etage/) ?? text.match(/etage\s*(?:n°?\s*)?(\d{1,2})/);
    if (fl) out.floor = Number(fl[1]);
  }

  if (/\blocal\b|locaux|commercial|magasin|boutique|show\s?room|محل/.test(text)) out.type = "commercial";
  else if (/bureau|office|plateau|مكتب/.test(text)) out.type = "office";
  else if (/studio|\bf1\b|استوديو/.test(text)) out.type = "studio";

  const city = text.match(/mascara|معسكر/) ? "Mascara" : text.match(/\boran\b|وهران/) ? "Oran" : undefined;
  for (const c of Object.keys(PLACES) as City[])
    for (const n of Object.keys(PLACES[c].neighborhoods)) {
      if (city && city !== c) continue;
      if (!out.neighborhood && text.includes(strip(n))) {
        out.neighborhood = n;
        out.city = c;
      }
    }
  if (!out.neighborhood && city !== "Mascara") {
    const alias: [RegExp, string][] = [[/centre[\s-]*ville|plein centre/, "Downtown"], [/usto|hlm/, "USTO"], [/bir el djir|بئر الجير/, "Bir El Djir"], [/es[\s-]?senia|السانية/, "Es Sénia"], [/akid|العقيد لطفي/, "Akid Lotfi"]];
    const hit = alias.find(([re]) => re.test(text));
    if (hit && (city || hit[1] !== "Downtown")) {
      out.neighborhood = hit[1];
      out.city = "Oran";
    }
  }
  if (city === "Mascara" && !out.neighborhood && /centre[\s-]*ville/.test(text)) out.neighborhood = "City centre";
  out.city ??= city;

  const adv = text.match(/(\d{1,2})\s*mois\s*(?:d'?\s*)?avance|avance\s*(?:de\s*)?(\d{1,2})\s*mois/);
  if (adv) out.advanceMonths = Number(adv[1] ?? adv[2]);
  else if (/(?:1|un|une)\s*(?:an|annee)\s*d'?\s*avance/.test(text)) out.advanceMonths = 12;

  if (/\bneuf|nouvelle construction|refait|renove|جديد/.test(text)) out.condition = "new";
  else if (/bon etat|bien entretenu/.test(text)) out.condition = "good";
  else if (/a renover|travaux/.test(text)) out.condition = "renovate";

  const am: [RegExp, AmenityId][] = [
    [/fibre|adsl|internet|wifi/, "fibre"], [/vitrine|facade|sur boulevard/, "storefront"], [/sanitaire|toilette|\bwc\b|مرحاض/, "toilet"], [/\beau\b|ماء/, "water"],
    [/climatis|\bclim\b|مكيف/, "ac"], [/chauffage|\bgaz\b|غاز/, "heating"], [/parking|stationnement/, "parking"], [/ascenseur|مصعد/, "elevator"],
    [/gardien|securise|surveillance/, "security"], [/triphase|force motrice/, "threephase"], [/rideau|store metallique/, "shutter"], [/enseigne/, "signage"],
  ];
  out.amenities = am.filter(([re]) => re.test(text)).map(([, id]) => id);
  return out;
}
