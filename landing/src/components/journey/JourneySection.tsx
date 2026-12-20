"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/track";
import { stages } from "./stages";
import { fonts } from "./fonts";

const JourneyScene = dynamic(() => import("./JourneyScene"), { ssr: false });

type Mode = "pending" | "3d" | "static";

/** Low-end devices, data saver, slow networks, reduced motion or no WebGL → static stills. */
function canRun3D(): boolean {
  const q = new URLSearchParams(window.location.search);
  if (q.has("static")) return false;
  if (q.has("3d")) return true;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  if (nav.connection?.saveData) return false;
  if (/(^|-)2g$|^3g$/.test(nav.connection?.effectiveType ?? "")) return false;
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return false;
  if (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency < 4) return false;
  try {
    const c = document.createElement("canvas");
    if (!(c.getContext("webgl2") || c.getContext("webgl"))) return false;
  } catch {
    return false;
  }
  return true;
}

async function fontsReady() {
  const f = fonts();
  await Promise.allSettled([
    document.fonts.load(`800 100px ${f.display}`),
    document.fonts.load(`600 30px ${f.sans}`),
    document.fonts.load(`500 20px ${f.mono}`),
  ]);
}

export function JourneySection() {
  const section = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const captions = useRef<(HTMLDivElement | null)[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("pending");
  const [near, setNear] = useState(false); // within ~1 screen: start loading the 3D chunk
  const [visible, setVisible] = useState(false); // on screen: render frames
  const [ready, setReady] = useState(false);

  // decide 3D vs static once, on the client
  useEffect(() => {
    const ok = canRun3D();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client capability check
    setMode(ok ? "3d" : "static");
  }, []);

  // ViewContent (once) + near/visible flags
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let sent = false;
    const nearObs = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "100% 0px" });
    const visObs = new IntersectionObserver(([e]) => {
      setVisible(e.isIntersecting);
      if (e.isIntersecting && !sent) {
        sent = true;
        track("ViewContent", { content_name: "parcours" });
      }
    });
    nearObs.observe(el);
    visObs.observe(el);
    return () => {
      nearObs.disconnect();
      visObs.disconnect();
    };
  }, []);

  // scroll progress (GSAP ScrollTrigger, loaded with the 3D only)
  useEffect(() => {
    if (mode !== "3d" || !near) return;
    let kill = () => {};
    let cancelled = false;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (cancelled || !section.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const st = ScrollTrigger.create({
        trigger: section.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          const p = self.progress;
          progress.current = p;
          if (bar.current) bar.current.style.transform = `scaleX(${p})`;
          captions.current.forEach((el, i) => {
            if (!el) return;
            // first and last captions stay put before/after their own point
            const edge = (i === 0 && p < stages[i].at) || (i === stages.length - 1 && p > stages[i].at);
            const d = edge ? 0 : Math.abs(p - stages[i].at);
            const o = Math.max(0, 1 - Math.max(0, d - 0.05) / 0.06);
            el.style.opacity = String(o);
            el.style.transform = `translateY(${(1 - o) * (p < stages[i].at ? 24 : -24)}px)`;
            el.style.filter = o > 0.99 ? "none" : `blur(${((1 - o) * 10).toFixed(1)}px)`;
          });
        },
      });
      st.refresh();
      kill = () => st.kill();
    })();
    return () => {
      cancelled = true;
      kill();
    };
  }, [mode, near]);

  // load fonts before the 3D draws its textures
  const [fontsOk, setFontsOk] = useState(false);
  useEffect(() => {
    if (mode === "3d" && near) fontsReady().then(() => setFontsOk(true));
  }, [mode, near]);

  if (mode === "static") return <StaticJourney sectionRef={section} />;

  return (
    <section ref={section} id="parcours" aria-label="Le parcours de votre client" className="relative bg-ink" style={{ height: "520svh" }}>
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        {/* poster while the 3D loads */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/journey/stage-1.webp"
          alt=""
          aria-hidden
          loading="lazy"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-brand ${ready ? "opacity-0" : "opacity-100"}`}
        />
        <div className={`absolute inset-0 transition-opacity duration-700 ease-brand ${ready ? "opacity-100" : "opacity-0"}`}>
          {mode === "3d" && near && fontsOk && (
            <JourneyScene progressRef={progress} active={visible} onReady={() => setReady(true)} />
          )}
        </div>

        {/* gradient for caption legibility */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink via-ink/60 to-transparent" />

        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto flex max-w-6xl items-center gap-4 px-5 pt-6 sm:px-8">
          <p className="eyebrow text-blue-on-dark">Le parcours de votre client</p>
          <div className="h-px flex-1 bg-white/15">
            <div ref={bar} className="h-px origin-left scale-x-0 bg-blue-on-dark" />
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-28 mx-auto max-w-6xl px-5 sm:bottom-14 sm:px-8">
          <div className="relative h-40 sm:h-44">
            {stages.map((s, i) => (
              <div
                key={s.eyebrow}
                ref={(el) => {
                  captions.current[i] = el;
                }}
                className="absolute inset-x-0 bottom-0 will-change-transform"
                style={{ opacity: i === 0 ? 1 : 0 }}
              >
                <p className="eyebrow text-blue-on-dark">{s.eyebrow}</p>
                <p className="mt-3 max-w-[18ch] font-display text-[clamp(1.9rem,6.5vw,4rem)] font-extrabold leading-[1.02] tracking-[-0.02em] text-paper">
                  {s.title}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Fallback: 5 still frames of the same scene, no WebGL, no scroll-jacking. */
function StaticJourney({ sectionRef }: { sectionRef: React.RefObject<HTMLElement | null> }) {
  return (
    <section ref={sectionRef} id="parcours" aria-label="Le parcours de votre client" className="bg-ink py-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="eyebrow text-blue-on-dark">Le parcours de votre client</p>
        <ol className="mt-10 grid gap-12 sm:grid-cols-2">
          {stages.map((s, i) => (
            <li key={s.eyebrow}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/journey/stage-${i + 1}.webp`}
                alt=""
                loading="lazy"
                width={800}
                height={1000}
                className="aspect-[4/5] w-full rounded-[28px] object-cover"
              />
              <p className="eyebrow mt-5 text-blue-on-dark">{s.eyebrow}</p>
              <p className="mt-2 font-display text-3xl font-extrabold leading-tight text-paper">{s.title}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
