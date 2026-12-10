import type { RestaurantsCopy } from "@/content/restaurants-copy";
import { WaLink } from "./ContactLinks";

/** Always-visible WhatsApp button on phones (hidden from md up, where the header button is in view). */
export function FloatingWhatsApp({ copy }: { copy: RestaurantsCopy }) {
  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden">
        <WaLink message={copy.messages.base} track="floating" className="pointer-events-auto w-full rounded-full text-lg shadow-[0_10px_30px_rgb(42_77_255/0.45)]">
          {copy.floating}
        </WaLink>
      </div>
    </>
  );
}
