"use client";

import { BlendCursor } from "@/components/ui/blend-cursor";

const settings = {
  size: 18,
  grow: 4,
  pull: 0.35,
  follow: 0.18
};

function DemoContent(props: Partial<typeof settings> = {}) {
  const v = { ...settings, ...props };

  return (
    <div className="grid min-h-svh grid-rows-[auto_1fr_auto] bg-background p-[clamp(1.25rem,3vw,2.5rem)] text-foreground">
      <header className="flex items-center justify-between text-[14px] leading-none font-medium">
        <span>Studio Nord</span>
        <nav className="flex gap-1">
          {["Work", "Studio", "Journal"].map((l) => (
            <a key={l} href="#" data-magnetic className="inline-block rounded-full px-3 py-2.5">
              <span className="inline-block">{l}</span>
            </a>
          ))}
        </nav>
      </header>
      <div className="grid place-items-center text-center">
        <div>
          <h1 data-cursor-text="View Work" className="mx-auto max-w-[14ch] text-[clamp(2.5rem,6vw,5.25rem)] leading-[0.95] font-medium tracking-[-0.045em]">
            Quiet Rooms for Loud Ideas.
          </h1>
          <p className="mt-5 text-[15px] leading-[22px] opacity-70">Move over the headline, the links and the buttons.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <p className="max-w-[22rem] text-[15px] leading-[22px] opacity-70">An architecture studio in Oslo. Houses, schools and the odd library.</p>
        <div className="flex gap-3">
          <button type="button" data-magnetic className="h-12 rounded-full bg-foreground px-6 text-[14px] font-medium text-background">
            <span className="inline-block">Start a Project</span>
          </button>
          <button type="button" data-magnetic aria-label="Play showreel" className="grid size-12 place-items-center rounded-full border border-current/25">
            <span className="inline-block">
              <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
                <path d="M5 3l8 5-8 5z" fill="currentColor" />
              </svg>
            </span>
          </button>
        </div>
      </div>
      <BlendCursor size={Number(v.size)} grow={Number(v.grow)} pull={Number(v.pull)} follow={Number(v.follow)} />
    </div>
  );
}

/** The demo in its own colours, filling the frame. */
export default function Demo(props: Partial<typeof settings> = {}) {
  return (
    <div className="min-h-svh w-full bg-background">
      <DemoContent {...props} />
    </div>
  );
}

