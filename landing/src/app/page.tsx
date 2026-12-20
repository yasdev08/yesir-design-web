import { Hero } from "@/components/Hero";
import { StickyWhatsApp } from "@/components/StickyWhatsApp";
import { SmoothScroll } from "@/components/SmoothScroll";
import { JourneySection } from "@/components/journey/JourneySection";

export default function Page() {
  return (
    <main>
      <Hero />
      <JourneySection />
      <StickyWhatsApp />
      <SmoothScroll />
    </main>
  );
}
