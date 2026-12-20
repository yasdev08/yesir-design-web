import { Faq } from "@/components/Faq";
import { FinalCta } from "@/components/FinalCta";
import { Hero } from "@/components/Hero";
import { Offer } from "@/components/Offer";
import { Problem } from "@/components/Problem";
import { Process } from "@/components/Process";
import { Proof } from "@/components/Proof";
import { SlidingWords } from "@/components/SlidingWords";
import { SmoothScroll } from "@/components/SmoothScroll";
import { StickyWhatsApp } from "@/components/StickyWhatsApp";
import { JourneySection } from "@/components/journey/JourneySection";

/** Page order = the customer journey. */
export default function Page() {
  return (
    <main>
      <Hero />
      <SlidingWords />
      <Problem />
      <JourneySection />
      <Offer />
      <Proof />
      <Process />
      <Faq />
      <FinalCta />
      <StickyWhatsApp />
      <SmoothScroll />
    </main>
  );
}
