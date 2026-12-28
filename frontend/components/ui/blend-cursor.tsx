"use client";

import { useEffect, useRef } from "react";

export type BlendCursorProps = {
  /** Diameter of the dot at rest, in pixels. */
  size?: number;
  /** How big it grows over links and buttons, as a multiple of `size`. */
  grow?: number;
  /** How strongly elements marked `data-magnetic` pull towards the cursor, 0 to 1. */
  pull?: number;
  /** How closely the dot follows the mouse, 0 to 1. Lower trails further behind. */
  follow?: number;
  /** The dot's colour. White with the default difference blend inverts whatever is under it. */
  color?: string;
};

/**
 * A custom cursor: a dot that trails the mouse and inverts whatever is under it (mix-blend-mode: difference). Over
 * links and buttons it swells; over anything marked `data-cursor-text` it opens into a pill with that label, set
 * crisp in its own layer rather than scaled. Elements marked `data-magnetic` lean towards the cursor as it nears,
 * their contents a little further than the element itself, and spring back as it leaves. The system cursor stays
 * as it is, so nothing is ever hidden. Mount it once. It only draws while something is moving; touch screens and
 * reduced motion get nothing extra.
 */
export function BlendCursor({ size = 18, grow = 4, pull = 0.35, follow = 0.18, color = "#ffffff" }: BlendCursorProps) {
  const dot = useRef<HTMLDivElement>(null);
  const disc = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = dot.current;
    const ball = disc.current;
    const text = label.current;
    if (!el || !ball || !text || !window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const mouse = { x: -100, y: -100 };
    const pos = { x: -100, y: -100, s: 1 };
    let target = 1;
    let shown = false;
    let raf = 0;
    let running = false;
    let last = performance.now();
    // The magnetic element under the cursor, and how far it (and its contents) have moved.
    let magnet: HTMLElement | null = null;
    const shift = new WeakMap<HTMLElement, { x: number; y: number }>();
    const inner = (m: HTMLElement) => m.firstElementChild as HTMLElement | null;

    // Each step closes the same share of the gap per second, whatever the screen's rate.
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = 1 - Math.pow(1 - follow, dt * 60);
      const ks = 1 - Math.pow(1 - 0.2, dt * 60);
      pos.x += (mouse.x - pos.x) * k;
      pos.y += (mouse.y - pos.y) * k;
      pos.s += (target - pos.s) * ks;
      el.style.transform = `translate3d(${pos.x.toFixed(2)}px, ${pos.y.toFixed(2)}px, 0)`;
      ball.style.transform = `translate(-50%, -50%) scale(${pos.s.toFixed(4)})`;
      let moving = Math.abs(mouse.x - pos.x) + Math.abs(mouse.y - pos.y) > 0.1 || Math.abs(target - pos.s) > 0.002;
      if (magnet) {
        const r = magnet.getBoundingClientRect();
        const prev = shift.get(magnet) ?? { x: 0, y: 0 };
        // Measured without its own shift, so it doesn't chase itself.
        const cx = r.left - prev.x + r.width / 2;
        const cy = r.top - prev.y + r.height / 2;
        const next = { x: prev.x + ((mouse.x - cx) * pull - prev.x) * ks, y: prev.y + ((mouse.y - cy) * pull - prev.y) * ks };
        shift.set(magnet, next);
        magnet.style.transform = `translate3d(${next.x.toFixed(2)}px, ${next.y.toFixed(2)}px, 0)`;
        const c = inner(magnet);
        if (c) c.style.transform = `translate3d(${(next.x * 0.35).toFixed(2)}px, ${(next.y * 0.35).toFixed(2)}px, 0)`;
        if (Math.abs(next.x - prev.x) + Math.abs(next.y - prev.y) > 0.02) moving = true;
      }
      if (moving) raf = requestAnimationFrame(frame);
      else running = false;
    };
    const wake = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const release = (m: HTMLElement) => {
      // Springs back to rest, contents too.
      const ease = "transform 0.7s cubic-bezier(0.625, 0.05, 0, 1)";
      m.style.transition = ease;
      m.style.transform = "";
      const c = inner(m);
      if (c) {
        c.style.transition = ease;
        c.style.transform = "";
      }
      shift.delete(m);
    };
    const over = (e: PointerEvent) => {
      const t = e.target as Element;
      const m = t.closest<HTMLElement>("[data-magnetic]");
      if (m !== magnet) {
        if (magnet) release(magnet);
        magnet = m;
        if (m) {
          m.style.transition = "none";
          const c = inner(m);
          if (c) c.style.transition = "none";
        }
      }
      const labelled = t.closest<HTMLElement>("[data-cursor-text]");
      const words = labelled?.dataset.cursorText ?? "";
      if (words) text.textContent = words;
      el.toggleAttribute("data-label", !!words);
      target = words ? grow * 1.6 : t.closest("a, button, [role=button], input, select, textarea, label") ? grow : 1;
      wake();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      if (!shown) {
        shown = true;
        pos.x = mouse.x;
        pos.y = mouse.y;
        el.style.opacity = "1";
      }
      wake();
    };
    const leave = () => {
      shown = false;
      el.style.opacity = "0";
    };
    const down = () => {
      target *= 0.82;
      wake();
    };
    const up = (e: PointerEvent) => over(e);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerover", over, { passive: true });
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", over);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      document.documentElement.removeEventListener("pointerleave", leave);
      if (magnet) release(magnet);
    };
  }, [grow, pull, follow]);

  return (
    <div ref={dot} aria-hidden="true" style={{ opacity: 0 }} className="group pointer-events-none fixed top-0 left-0 z-[9999] mix-blend-difference transition-opacity duration-300">
      {/* The disc scales; the label sits in its own layer at full size, so it stays crisp. */}
      <div ref={disc} className="absolute top-0 left-0 rounded-full" style={{ width: size, height: size, background: color }} />
      <span
        ref={label}
        className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 scale-75 text-[13px] leading-none font-medium tracking-[-0.01em] whitespace-nowrap text-black opacity-0 transition-[opacity,scale] duration-500 ease-[cubic-bezier(0.625,0.05,0,1)] group-data-[label]:scale-100 group-data-[label]:opacity-100"
      />
    </div>
  );
}

export default BlendCursor;


