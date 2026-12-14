"use client";

/* eslint-disable @next/next/no-img-element -- static SVGs drawn in Figma */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { TurnHint } from "@/components/TurnHint";

/** Edge of one page in artboard px, as drawn on the dieline. */
const EDGE = 144;
/** Figma draws the cube isometric with full-length vertical edges; an orthographic CSS cube shows them at √(2/3). */
const ISO = Math.sqrt(3 / 2);
/**
 * Rest a little past Figma's corner view (yaw -45°, logo and sparkle pages alike): turned on so the
 * logo page faces you most, the sparkle page still in view, the blank lid on top.
 */
const REST = { yaw: -30, pitch: -Math.atan(1 / Math.SQRT2) * (180 / Math.PI) };
/** Where the intro turn starts: a quarter turn and a bit back, looking a little flatter on. */
const FROM = { yaw: REST.yaw - 100, pitch: -24 };
/** How long the intro turn takes, in ms. */
const INTRO = 1100;
/** Fast start, gentle settle. */
const easeOut = (t: number) => 1 - (1 - t) ** 3;
/**
 * When this page load's intro began. Every cube on the page (desktop, tablet, phone) shares it, and coming
 * back to the start page later in the same visit shows the cube at rest: the intro is for opening and reloading.
 */
let introStart: number | null = null;

/** How far the eye sits from the cube's centre: near edges a little bigger, far ones a little smaller. */
const EYE = 7 * EDGE;

export function LogoFace() {
  return (
    <>
      <p className="absolute w-full text-center font-display text-[36px] leading-normal text-ink" style={{ top: 38 }}>
        foldie
      </p>
      <p className="absolute w-full text-center text-[15px] leading-normal text-ink-soft" style={{ top: 86 }}>
        60 × 60 mm
      </p>
    </>
  );
}

export function SparkleFace() {
  return (
    <>
      <img alt="" src="/home/sparkle-l.svg" className="absolute size-16" style={{ left: 40, top: 40 }} />
      <img alt="" src="/home/sparkle-s.svg" className="absolute size-5" style={{ left: 102, top: 26 }} />
    </>
  );
}

export function StarFace() {
  return (
    <>
      <img alt="" src="/home/face-star-l.svg" className="absolute size-7" style={{ left: 50, top: 50 }} />
      <img alt="" src="/home/face-star-s.svg" className="absolute size-[18px]" style={{ left: 80, top: 78 }} />
    </>
  );
}

type Vec = [number, number, number];

/** Where a face's outward normal points on screen (x right, y down, z towards you) for the cube's yaw and pitch. */
function view([x, y, z]: Vec, yaw: number, pitch: number): Vec {
  const a = (yaw * Math.PI) / 180;
  const b = (pitch * Math.PI) / 180;
  const x1 = x * Math.cos(a) + z * Math.sin(a);
  const z1 = -x * Math.sin(a) + z * Math.cos(a);
  return [x1, y * Math.cos(b) - z1 * Math.sin(b), y * Math.sin(b) + z1 * Math.cos(b)];
}

/** The six pages around the belt of the dieline: star, blank, logo, sparkle, with the lid above and the base below. */
const FACES: { id: string; normal: Vec; transform: string; art?: ReactNode }[] = [
  { id: "logo", normal: [0, 0, 1], transform: "", art: <LogoFace /> },
  { id: "sparkle", normal: [1, 0, 0], transform: "rotateY(90deg)", art: <SparkleFace /> },
  { id: "star", normal: [0, 0, -1], transform: "rotateY(180deg)", art: <StarFace /> },
  { id: "blank", normal: [-1, 0, 0], transform: "rotateY(-90deg)" },
  { id: "lid", normal: [0, -1, 0], transform: "rotateX(90deg)" },
  { id: "base", normal: [0, 1, 0], transform: "rotateX(-90deg)" },
];

/**
 * The folded cube from the Figma start page, as a real cube you can drag (or
 * turn with the arrow keys). Light comes from above like in Figma: the lid is
 * paler, the side facing right a touch darker. `style` places its centre.
 */
export function TurnableCube({
  style,
  hint,
  hintStyle,
}: {
  style: CSSProperties;
  hint?: boolean;
  hintStyle?: CSSProperties;
}) {
  const [yaw, setYaw] = useState(REST.yaw);
  const [pitch, setPitch] = useState(REST.pitch);
  const [turned, setTurned] = useState(false);
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  const intro = useRef(0);

  // Before the first paint (the stage stays hidden until it has measured itself, so nothing shows the resting pose first).
  useLayoutEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || typeof requestAnimationFrame === "undefined") return;
    const now = performance.now();
    introStart ??= now;
    if (now - introStart >= INTRO) return;
    const step = () => {
      const t = Math.min(1, (performance.now() - introStart!) / INTRO);
      const k = easeOut(t);
      setYaw(FROM.yaw + (REST.yaw - FROM.yaw) * k);
      setPitch(FROM.pitch + (REST.pitch - FROM.pitch) * k);
      intro.current = t < 1 ? requestAnimationFrame(step) : 0;
    };
    step();
    return () => cancelAnimationFrame(intro.current);
  }, []);

  const turn = (y: number, p: number) => {
    cancelAnimationFrame(intro.current);
    setYaw(y);
    setPitch(Math.max(-85, Math.min(85, p)));
    setTurned(true);
  };

  const cube = (
    <div
      role="img"
      aria-label="Folded cube. Drag or use the arrow keys to turn it."
      tabIndex={0}
      className="pointer-events-auto absolute cursor-grab touch-none select-none rounded-[6px] outline-offset-[40px] active:cursor-grabbing"
      style={{ ...style, width: EDGE, height: EDGE, marginLeft: -EDGE / 2, marginTop: -EDGE / 2, perspective: EYE, filter: "drop-shadow(14px 22px 30px rgba(30, 28, 27, 0.3))" }}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY, yaw, pitch };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        turn(d.yaw + (e.clientX - d.x) * 0.5, d.pitch - (e.clientY - d.y) * 0.4);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e) => {
        const step = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, 15], ArrowDown: [0, -15] }[e.key];
        if (!step) return;
        e.preventDefault();
        turn(yaw + step[0], pitch + step[1]);
      }}
    >
      <div
        className="absolute inset-0"
        style={{ transformStyle: "preserve-3d", transform: `scale3d(${ISO}, ${ISO}, ${ISO}) rotateX(${pitch}deg) rotateY(${yaw}deg)` }}
      >
        {FACES.map((f) => {
          const [x, y] = view(f.normal, yaw, pitch);
          const light = 0.55 * Math.max(0, Math.min(1, -y / 0.8165));
          const shade = 0.09 * Math.max(0, Math.min(1, x / Math.SQRT1_2));
          return (
            <div
              key={f.id}
              data-face={f.id}
              className="absolute inset-0 overflow-clip whitespace-nowrap bg-[#F8F4EF] [backface-visibility:hidden]"
              style={{ transform: `${f.transform} translateZ(${EDGE / 2}px)` }}
            >
              {f.art}
              <div
                aria-hidden
                className="absolute inset-0 border-[1.15px] border-ink"
                style={{ background: `rgba(255,255,255,${light})`, boxShadow: `inset 0 0 0 999px rgba(46,44,42,${shade})` }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {cube}
      {hint && !turned && (
        <div className="absolute size-16" style={hintStyle}>
          <TurnHint className="left-0 top-0 text-[#FFFCFA]" />
        </div>
      )}
    </>
  );
}
