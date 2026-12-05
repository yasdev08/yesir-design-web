import type { Locale } from "@/i18n/config";
import { formatDA } from "./pricing";
import { signFacts, signSizeLabel, signSizes, type SignSize } from "./signs";

/**
 * Wording of the /logo-lumineux landing page. Sizes and prices come from
 * signs.ts, so changing a price there updates the cards, the FAQ and the
 * WhatsApp messages together.
 */
export function signsCopy(locale: Locale) {
  const priced = signSizes.filter((s) => s.price !== null);
  const fromPrice = priced.length ? formatDA(Math.min(...priced.map((s) => s.price!)), locale) : null;
  const days = signFacts.productionDays;
  const dim = (s: Pick<SignSize, "width" | "height">) => signSizeLabel(s, locale);

  const copy = {
    fr: {
      metaTitle: "Logo lumineux LED sur mesure : 70×35, 100×50, 120×80 cm | YESIR DESIGN",
      metaDescription: `Votre logo découpé et rétroéclairé, effet halo LED, en 3 tailles : 70×35, 100×50 et 120×80 cm. Pour votre boutique, café ou chambre. ${fromPrice ? `Dès ${fromPrice}. ` : ""}Envoyez votre logo sur WhatsApp.`,
      hero: {
        eyebrow: "Logo lumineux · Effet halo LED",
        title: "Votre logo, découpé et lumineux sur votre mur",
        sub: "Impression HD, découpe sur le contour, LED à l'arrière. 3 tailles standard, faites à Oran.",
        cta: "Envoyer mon logo sur WhatsApp",
        call: "Appeler",
        hint: fromPrice ? `Dès ${fromPrice} · 70×35, 100×50 ou 120×80 cm` : "70×35, 100×50 ou 120×80 cm · prix sur WhatsApp",
      },
      sizes: {
        eyebrow: "Les 3 tailles",
        title: "Voyez la taille réelle sur un mur",
        sub: "Dessin à l'échelle. La taille est le cadre maximum : l'enseigne suit la forme de votre logo.",
        scene: { label: "Lieu", deco: "Chambre / déco", shop: "Boutique / café" },
        compare: "Comparer les 3",
        person: "1,75 m",
        door: "Porte 2,10 m",
        desk: "Bureau 75 cm",
        counter: "Comptoir 1,05 m",
        demo: "VOTRE LOGO",
        chooseSize: "Taille",
        drawingLabel: (label: string, scene: string) => `Dessin à l'échelle : enseigne ${label} sur un mur, décor ${scene}`,
        compareLabel: "Dessin à l'échelle : les trois tailles superposées",
        recommended: "LA PLUS DEMANDÉE",
        onRequest: "Prix sur WhatsApp",
        cta: (label: string) => `Je veux le ${label}`,
        widthHeight: "largeur × hauteur",
      },
      included: {
        title: "Ce qui est inclus",
        items: [
          "Impression haute définition de votre logo",
          "Découpe sur le contour du logo",
          "LED à l'arrière : halo lumineux sur le mur",
          "Câble + adaptateur secteur, prêt à brancher",
          "Fixations murales fournies",
        ],
        notIncluded: "Installation non incluse : 2 vis et une prise, ça se pose en 10 minutes.",
      },
      gallery: { eyebrow: "Réalisations", title: "Déjà installés chez nos clients", placeholder: "Photo à ajouter" },
      steps: {
        eyebrow: "Comment ça marche",
        title: "4 étapes, tout se passe sur WhatsApp",
        items: [
          { title: "Envoyez votre logo", text: "Une photo ou un fichier suffit, et la taille qui vous plaît." },
          { title: "Maquette", text: "On vous montre le rendu sur votre mur avant de fabriquer." },
          { title: "Fabrication", text: days ? `Impression, découpe et LED en ${days.min} à ${days.max} jours.` : "Impression, découpe et montage des LED dans notre atelier." },
          { title: "Vous branchez", text: "Retrait ou livraison, 2 vis, une prise, c'est allumé." },
        ],
      },
      faq: {
        eyebrow: "Questions fréquentes",
        items: [
          { q: "Combien ça coûte ?", a: fromPrice ? `Dès ${fromPrice} en 70×35 cm. Le prix de chaque taille est affiché plus haut.` : "Envoyez votre logo et la taille sur WhatsApp, on vous répond avec le prix exact." },
          { q: "Je n'ai pas de logo en bon format", a: "Pas grave : envoyez une photo, on le redessine proprement avant l'impression." },
          { q: "L'installation est incluse ?", a: "Non. L'enseigne se fixe avec 2 vis et se branche sur une prise normale : pas besoin d'électricien." },
          { q: "Ça consomme beaucoup ?", a: "Non, ce sont des LED basse consommation, alimentées par un adaptateur." },
          { q: "Je peux avoir une autre taille ?", a: "Oui, on fait aussi du sur mesure. Donnez-nous la taille de votre mur sur WhatsApp." },
          { q: "Je peux mettre le logo d'une marque connue ?", a: "On fabrique votre logo, celui de votre commerce ou un design original. Pour une marque déposée, il faut l'accord de son propriétaire." },
        ],
      },
      final: {
        title: "Envoyez votre logo",
        sub: "On vous répond avec une maquette et le prix pour la taille choisie.",
        cta: "Envoyer mon logo sur WhatsApp",
        call: "Appeler",
      },
      custom: { title: "Une autre taille ?", text: "Sur mesure aussi : envoyez-nous la largeur de votre mur.", cta: "Demander du sur mesure" },
      floating: "Envoyer mon logo",
      messages: {
        base: "LOGO — je viens de votre page Logo lumineux",
        size: (s: SignSize) => `LOGO — je viens de votre page Logo lumineux · taille ${dim(s)}${s.price ? ` (${formatDA(s.price, "fr")})` : ""}`,
        custom: "LOGO — je viens de votre page Logo lumineux · je veux une taille sur mesure",
      },
    },
    en: {
      metaTitle: "Custom LED logo sign: 70×35, 100×50, 120×80 cm | YESIR DESIGN",
      metaDescription: `Your logo cut out and backlit with an LED halo, in 3 sizes: 70×35, 100×50 and 120×80 cm. For your shop, café or bedroom. ${fromPrice ? `From ${fromPrice}. ` : ""}Send your logo on WhatsApp.`,
      hero: {
        eyebrow: "Logo sign · LED halo effect",
        title: "Your logo, cut out and glowing on your wall",
        sub: "HD print, cut to the outline, LEDs on the back. 3 standard sizes, made in Oran.",
        cta: "Send my logo on WhatsApp",
        call: "Call",
        hint: fromPrice ? `From ${fromPrice} · 70×35, 100×50 or 120×80 cm` : "70×35, 100×50 or 120×80 cm · price on WhatsApp",
      },
      sizes: {
        eyebrow: "The 3 sizes",
        title: "See the real size on a wall",
        sub: "Drawn to scale. The size is the maximum frame: the sign follows the shape of your logo.",
        scene: { label: "Place", deco: "Bedroom / décor", shop: "Shop / café" },
        compare: "Compare all 3",
        person: "1.75 m",
        door: "Door 2.10 m",
        desk: "Desk 75 cm",
        counter: "Counter 1.05 m",
        demo: "YOUR LOGO",
        chooseSize: "Size",
        drawingLabel: (label: string, scene: string) => `Scale drawing: ${label} sign on a wall, ${scene} setting`,
        compareLabel: "Scale drawing: the three sizes overlaid",
        recommended: "MOST POPULAR",
        onRequest: "Price on WhatsApp",
        cta: (label: string) => `I want the ${label}`,
        widthHeight: "width × height",
      },
      included: {
        title: "What's included",
        items: [
          "High-definition print of your logo",
          "Cut to the outline of the logo",
          "LEDs on the back: a glowing halo on the wall",
          "Cable + mains adapter, ready to plug in",
          "Wall fixings supplied",
        ],
        notIncluded: "Installation not included: 2 screws and a socket, up in 10 minutes.",
      },
      gallery: { eyebrow: "Our work", title: "Already up at our clients'", placeholder: "Photo to be added" },
      steps: {
        eyebrow: "How it works",
        title: "4 steps, all on WhatsApp",
        items: [
          { title: "Send your logo", text: "A photo or a file is enough, plus the size you like." },
          { title: "Mock-up", text: "We show you how it looks on your wall before we make it." },
          { title: "Production", text: days ? `Print, cut and LEDs in ${days.min} to ${days.max} days.` : "Print, cutting and LED fitting in our workshop." },
          { title: "Plug it in", text: "Pick-up or delivery, 2 screws, one socket, it's on." },
        ],
      },
      faq: {
        eyebrow: "FAQ",
        items: [
          { q: "How much is it?", a: fromPrice ? `From ${fromPrice} for 70×35 cm. Each size's price is shown above.` : "Send your logo and the size on WhatsApp and we'll reply with the exact price." },
          { q: "My logo isn't in a good format", a: "No problem: send a photo and we'll redraw it cleanly before printing." },
          { q: "Is installation included?", a: "No. The sign hangs on 2 screws and plugs into a normal socket: no electrician needed." },
          { q: "Does it use a lot of power?", a: "No, they are low-power LEDs running on an adapter." },
          { q: "Can I get another size?", a: "Yes, we also make custom sizes. Tell us your wall size on WhatsApp." },
          { q: "Can I use a famous brand's logo?", a: "We make your logo, your business's logo or an original design. A registered trademark needs its owner's permission." },
        ],
      },
      final: {
        title: "Send us your logo",
        sub: "We'll reply with a mock-up and the price for the size you chose.",
        cta: "Send my logo on WhatsApp",
        call: "Call",
      },
      custom: { title: "Another size?", text: "Custom sizes too: send us your wall's width.", cta: "Ask for a custom size" },
      floating: "Send my logo",
      messages: {
        base: "LOGO — I'm coming from your Logo sign page",
        size: (s: SignSize) => `LOGO — I'm coming from your Logo sign page · size ${dim(s)}${s.price ? ` (${formatDA(s.price, "en")})` : ""}`,
        custom: "LOGO — I'm coming from your Logo sign page · I want a custom size",
      },
    },
    ar: {
      metaTitle: "شعار مضيء LED حسب الطلب: 70×35، 100×50، 120×80 سم | YESIR DESIGN",
      metaDescription: `شعارك مقصوص ومضاء من الخلف بهالة LED، بثلاثة مقاسات: 70×35 و100×50 و120×80 سم. لمحلّك أو مقهاك أو غرفتك. ${fromPrice ? `ابتداءً من ${fromPrice}. ` : ""}أرسل شعارك على واتساب.`,
      hero: {
        eyebrow: "شعار مضيء · تأثير هالة LED",
        title: "شعارك، مقصوص ومضيء على جدارك",
        sub: "طباعة عالية الدقّة، قصّ على حدود الشعار، وإضاءة LED من الخلف. 3 مقاسات، صُنع في وهران.",
        cta: "أرسل شعاري على واتساب",
        call: "اتصال",
        hint: fromPrice ? `ابتداءً من ${fromPrice} · 70×35 أو 100×50 أو 120×80 سم` : "70×35 أو 100×50 أو 120×80 سم · السعر على واتساب",
      },
      sizes: {
        eyebrow: "المقاسات الثلاثة",
        title: "شاهد المقاس الحقيقي على الجدار",
        sub: "رسم بالمقياس الحقيقي. المقاس هو الإطار الأقصى: اللافتة تتبع شكل شعارك.",
        scene: { label: "المكان", deco: "غرفة / ديكور", shop: "محل / مقهى" },
        compare: "قارن الثلاثة",
        person: "1.75 م",
        door: "باب 2.10 م",
        desk: "مكتب 75 سم",
        counter: "منضدة 1.05 م",
        demo: "LOGO",
        chooseSize: "المقاس",
        drawingLabel: (label: string, scene: string) => `رسم بالمقياس: لافتة ${label} على جدار، ${scene}`,
        compareLabel: "رسم بالمقياس: المقاسات الثلاثة فوق بعضها",
        recommended: "الأكثر طلبًا",
        onRequest: "السعر على واتساب",
        cta: (label: string) => `أريد ${label}`,
        widthHeight: "العرض × الارتفاع",
      },
      included: {
        title: "ما يشمله العرض",
        items: [
          "طباعة الشعار بدقّة عالية",
          "قصّ على حدود الشعار",
          "إضاءة LED من الخلف: هالة ضوء على الجدار",
          "كابل + محوّل كهربائي، جاهز للتوصيل",
          "لوازم التثبيت على الجدار",
        ],
        notIncluded: "التركيب غير مشمول: برغيان ومقبس كهربائي، ويُركَّب في 10 دقائق.",
      },
      gallery: { eyebrow: "إنجازاتنا", title: "مركّبة عند زبائننا", placeholder: "صورة ستُضاف" },
      steps: {
        eyebrow: "كيف نعمل",
        title: "4 خطوات، وكل شيء عبر واتساب",
        items: [
          { title: "أرسل شعارك", text: "تكفي صورة أو ملف، مع المقاس الذي يعجبك." },
          { title: "نموذج", text: "نُريك الشكل على جدارك قبل التصنيع." },
          { title: "التصنيع", text: days ? `طباعة وقصّ وإضاءة LED في ${days.min} إلى ${days.max} أيام.` : "طباعة وقصّ وتركيب الإضاءة في ورشتنا." },
          { title: "وصّل وأشعل", text: "استلام أو توصيل، برغيان، مقبس، وتشتغل." },
        ],
      },
      faq: {
        eyebrow: "أسئلة شائعة",
        items: [
          { q: "كم السعر؟", a: fromPrice ? `ابتداءً من ${fromPrice} لمقاس 70×35 سم. سعر كل مقاس مكتوب أعلاه.` : "أرسل شعارك والمقاس على واتساب ونردّ عليك بالسعر الدقيق." },
          { q: "شعاري ليس بجودة جيدة", a: "لا مشكلة: أرسل صورة ونعيد رسمه بشكل نظيف قبل الطباعة." },
          { q: "هل التركيب مشمول؟", a: "لا. تُثبَّت اللافتة ببرغيين وتُوصَل بمقبس عادي: لا حاجة لكهربائي." },
          { q: "هل تستهلك كهرباء كثيرة؟", a: "لا، إنها إضاءة LED اقتصادية تعمل بمحوّل." },
          { q: "هل يمكنني طلب مقاس آخر؟", a: "نعم، نصنع أيضًا حسب الطلب. أعطنا مقاس جدارك على واتساب." },
          { q: "هل يمكنني وضع شعار علامة مشهورة؟", a: "نصنع شعارك أو شعار محلّك أو تصميمًا أصليًا. العلامة المسجّلة تحتاج موافقة مالكها." },
        ],
      },
      final: {
        title: "أرسل لنا شعارك",
        sub: "نردّ عليك بنموذج وسعر المقاس الذي اخترته.",
        cta: "أرسل شعاري على واتساب",
        call: "اتصال",
      },
      custom: { title: "مقاس آخر؟", text: "حسب الطلب أيضًا: أرسل لنا عرض جدارك.", cta: "اطلب مقاسًا خاصًا" },
      floating: "أرسل شعاري",
      messages: {
        base: "LOGO — جئت من صفحة الشعار المضيء",
        size: (s: SignSize) => `LOGO — جئت من صفحة الشعار المضيء · مقاس ${dim(s)}${s.price ? ` (${formatDA(s.price, "ar")})` : ""}`,
        custom: "LOGO — جئت من صفحة الشعار المضيء · أريد مقاسًا حسب الطلب",
      },
    },
  };
  return copy[locale];
}

export type SignsCopy = ReturnType<typeof signsCopy>;
