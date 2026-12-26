"use client";
import { cn } from "cn";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useCalm } from "@/lib/hooks/prefs";
import { useMounted } from "@/lib/motion/use-reveal";
import { StackDiagram } from "./stack-diagram";

const Scene = dynamic(() => import("./scene"), { ssr: false });

class Boundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}
function canRender(): boolean {
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch { return false; }
}

export function HeroScene({ words, layers, label, healthRef, className }: { words: string[]; layers: [string, string, string]; label: string; healthRef: RefObject<HTMLElement | null>; className?: string }) {
  const calm = useCalm();
  const mounted = useMounted();
  const { resolvedTheme } = useTheme();
  const [mode, setMode] = useState<"poster" | "load" | "live">("poster");
  const [mobile, setMobile] = useState(true);
  const progress = useRef(0);

  // The heading paints first; the 3D code is only requested once the page is idle.
  useEffect(() => {
    const small = window.matchMedia("(max-width: 1023px)").matches;
    let started = false;
    const start = () => { if (started) return; started = true; if (canRender()) { setMobile(small); setMode("load"); } };
    const idle = () => { if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(start, { timeout: 1500 }); else setTimeout(start, 300); };
    // On phones the poster stays until the first touch or scroll, which protects battery and loading time.
    if (small) {
      const opts = { once: true, passive: true } as const;
      const events = ["pointerdown", "touchstart", "scroll", "keydown"] as const;
      events.forEach((e) => window.addEventListener(e, start, opts));
      return () => events.forEach((e) => window.removeEventListener(e, start));
    }
    if (document.readyState === "complete") idle(); else window.addEventListener("load", idle, { once: true });
    return () => window.removeEventListener("load", idle);
  }, []);

  useEffect(() => {
    const read = () => {
      const el = healthRef.current;
      if (!el || window.innerWidth < 1024) { progress.current = 0; return; }
      progress.current = Math.min(1, Math.max(0, 1 - el.getBoundingClientRect().top / (window.innerHeight * 0.8)));
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, [healthRef]);

  const fail = useCallback(() => setMode("poster"), []);
  const live = useCallback(() => setMode("live"), []);
  return (
    <div className={cn("relative", className)} data-scene={mode} role="img" aria-label={label} style={{ touchAction: "pan-y" }}>
      <div className={cn("absolute inset-0 flex items-center justify-center transition-opacity duration-500", mode === "live" && "opacity-0")}><StackDiagram className="h-full max-h-[34rem] w-full" /></div>
      {mounted && mode !== "poster" && (
        <div aria-hidden className={cn("absolute inset-0 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] transition-opacity duration-500", mode === "live" ? "opacity-100" : "opacity-0")}>
          <Boundary onError={fail}><Scene words={words} layers={layers} mobile={mobile} still={calm} dark={resolvedTheme !== "light"} progress={progress} onReady={live} onLost={fail} /></Boundary>
        </div>
      )}
    </div>
  );
}
