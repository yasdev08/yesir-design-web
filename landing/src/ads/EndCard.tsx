import { WhatsAppIcon } from "@/components/WaButton";
import { brand } from "@/config/offer";
import { ease, seg } from "./timeline";

/** Last 2 seconds of every ad: logo + "Écrivez-nous sur WhatsApp". `local` = seconds since the card started. */
export function EndCard({ local }: { local: number }) {
  const inT = ease(seg(local, 0, 0.45));
  const draw = ease(seg(local, 0, 1.1));
  const btn = ease(seg(local, 0.35, 0.8));
  return (
    <div className="absolute inset-0 overflow-hidden bg-blue" style={{ clipPath: `inset(${(1 - inT) * 100}% 0 0 0)` }}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1080 1920" fill="none">
        <path
          d="M-140 1500 C 200 1700, 420 1180, 640 1300 S 980 1560, 1240 1180"
          stroke="#0b0b0d"
          strokeWidth="150"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={1 - draw}
        />
      </svg>
      <div className="absolute inset-x-0 flex flex-col items-center text-center" style={{ top: 560 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/yesir-lockup-horizontal-mono-white.svg" alt="" style={{ width: 640, transform: `translateY(${(1 - inT) * 40}px)` }} />
        <p className="eyebrow mt-14 text-paper" style={{ fontSize: 34 }}>
          {brand.tagline}
        </p>
        <div
          className="mt-20 inline-flex items-center gap-5 rounded-full bg-ink px-14 text-paper"
          style={{ height: 150, fontSize: 52, fontWeight: 600, transform: `scale(${0.85 + 0.15 * btn})`, opacity: btn }}
        >
          <WhatsAppIcon className="size-[60px]" />
          Écrivez-nous sur WhatsApp
        </div>
      </div>
    </div>
  );
}
