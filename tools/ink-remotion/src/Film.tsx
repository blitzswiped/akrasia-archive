import {useEffect, useLayoutEffect, useMemo, useRef, useState} from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  delayRender,
  continueRender,
} from "remotion";
import {listen, prints} from "./data";
import {
  drawDevelop,
  drawWash,
  listeningPrint,
  loadImage,
  pigment,
  waveformPage,
  type PrintPigment,
  type WashPrint,
} from "./ink";

const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const smooth = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function rng(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}

function sectionName(t: number) {
  const next = t < 17.4 ? "archive" : "music";
  if (t < 0.35) return "";
  const start = next === "archive" ? 0.35 : 17.4;
  const local = t - start;
  if (local > 0.28) return next;
  const glyphs = "0123456789abcdefghijklmnopqrstuvwxyz._";
  const random = rng(73 + next.charCodeAt(0) + Math.floor(local * 48));
  const frame = Math.min(6, Math.floor(local / 0.045) + 1);
  const fixed = Math.ceil((next.length * frame) / 6);
  return next.slice(0, fixed) + Array.from(next.slice(fixed), () => glyphs[Math.floor(random() * glyphs.length)]).join("");
}

type Ready = {
  prints: PrintPigment[];
  wash: WashPrint;
};

function useArchive(): Ready | null {
  const [ready, setReady] = useState<Ready | null>(null);
  const [handle] = useState(() => delayRender("ink"));
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const face = await document.fonts.load("500 64px Akrasia");
      void face;
      const ucla = await loadImage(staticFile("ucla.jpg"));
      const unlock = await loadImage(staticFile("unlock.jpg"));
      const sources: CanvasImageSource[] = [
        ucla,
        unlock,
        waveformPage(prints[2].peaks),
        waveformPage(prints[3].peaks),
      ];
      const built = sources.map((source, slot) => pigment(source, slot, 880));
      const wash = listeningPrint(ucla, listen.peaks);
      if (!cancelled) {
        setReady({prints: built, wash});
        continueRender(handle);
      }
    })().catch((error) => {
      console.error(error);
      continueRender(handle);
    });
    return () => {
      cancelled = true;
    };
  }, [handle]);
  return ready;
}

function PrintLayer({
  print,
  amount,
  size,
  x,
  y,
  opacity,
  color,
  stain,
}: {
  print: PrintPigment;
  amount: number;
  size: number;
  x: number;
  y: number;
  opacity: number;
  color: number;
  stain: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (ref.current) drawDevelop(ref.current, print, amount);
  }, [print, amount]);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: size,
        height: size,
        opacity,
        transform: "translate(-50%, -50%)",
        filter: `grayscale(${1 - color})`,
      }}
    >
      <img
        src={print.stain.toDataURL()}
        alt=""
        style={{position: "absolute", inset: 0, width: "100%", height: "100%", opacity: stain}}
      />
      <canvas ref={ref} width={print.size} height={print.size} style={{position: "absolute", inset: 0, width: "100%", height: "100%"}} />
    </div>
  );
}

function WashLayer({
  wash,
  amount,
  breath,
  color,
  style,
}: {
  wash: WashPrint;
  amount: number;
  breath: number;
  color: number;
  style: React.CSSProperties;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (ref.current) drawWash(ref.current, wash, amount, breath);
  }, [wash, amount, breath]);
  return (
    <canvas
      ref={ref}
      width={wash.w}
      height={wash.w}
      style={{...style, filter: `grayscale(${1 - color})`}}
    />
  );
}

export const Film = ({portrait}: {portrait: boolean}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const ready = useArchive();

  const develop = [0, 1, 2, 3].map((i) => smooth(t, 0.55 + i * 0.62, 2.7 + i * 0.62));
  const drift = smooth(t, 6.4, 13.2);
  const push = smooth(t, 13.2, 18.4);
  const others = 1 - smooth(t, 15.4, 18.0);
  const titles = smooth(t, 6.8, 7.6) * (1 - smooth(t, 12.6, 13.8));
  const wall = 1 - smooth(t, portrait ? 19.0 : 17.6, portrait ? 20.8 : 19.2);
  const washIn = smooth(t, portrait ? 16.4 : 16.8, portrait ? 20.2 : 20.6);
  const listenIn = smooth(t, 20.4, 21.8);
  const playing = t >= 22.8;
  const color = smooth(t, 20.8, 22.8);
  const breath = playing ? Math.sin((t - 22.8) * 1.7) * 0.5 + 0.5 : 0;
  const progress = playing ? clamp((t - 22.8) / 8.2) : 0;
  const hold = smooth(t, 20.6, 30.6);

  const camera = useMemo(() => {
    const live = 1 + Math.sin(t * 0.28) * 0.012 * drift * (1 - push);
    if (portrait) {
      const x = mix(18, 0, smooth(t, 2.8, 6.2)) + mix(0, -14, drift);
      const y = mix(-220, 0, smooth(t, 2.6, 6.4)) + mix(0, 16, drift);
      const scale = mix(1.55, 1.0, smooth(t, 2.4, 6.4)) * mix(1, 1.03, drift) * live;
      return {
        x: mix(x, 12, push),
        y: mix(y, -80, push),
        scale: mix(scale, 1.42, push),
      };
    }
    const x = mix(300, 0, smooth(t, 2.6, 6.2)) + mix(0, -42, drift);
    const y = mix(56, 0, smooth(t, 2.6, 6.2)) + mix(0, 16, drift);
    const scale = mix(1.78, 1.02, smooth(t, 2.4, 6.4)) * mix(1, 1.05, drift) * live;
    return {
      x: mix(x, 390, push),
      y: mix(y, -18, push),
      scale: mix(scale, 1.88, push),
    };
  }, [portrait, t, drift, push]);

  const places = portrait
    ? [
        {x: width * 0.5, y: height * 0.76, size: width * 0.6, lx: 56, ly: height * 0.875},
        {x: width * 0.48, y: height * 0.33, size: width * 0.76, lx: 56, ly: height * 0.495},
        {x: width * 0.74, y: height * 0.145, size: width * 0.36, lx: width * 0.4, ly: height * 0.078},
        {x: width * 0.74, y: height * 0.535, size: width * 0.34, lx: width * 0.46, ly: height * 0.595},
      ]
    : [
        {x: width * 0.22, y: height * 0.58, size: height * 0.62, lx: 78, ly: height * 0.84},
        {x: width * 0.5, y: height * 0.42, size: height * 0.78, lx: width * 0.42, ly: height * 0.74},
        {x: width * 0.8, y: height * 0.27, size: height * 0.5, lx: width * 0.72, ly: height * 0.48},
        {x: width * 0.78, y: height * 0.7, size: height * 0.44, lx: width * 0.7, ly: height * 0.86},
      ];

  const fade = interpolate(t, [0, 0.7, 30.6, 32], [0, 1, 1, 0], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
  const washSize = (portrait ? mix(width * 1.08, height * 1.12, washIn) : height * 1.28) * (1 + hold * 0.045 + breath * listenIn * 0.012);
  const washLeft = (portrait ? width * 0.5 : width * 0.34) - washSize * 0.5 + mix(0, portrait ? 10 : -26, hold);
  const washTop = (portrait ? mix(height * 0.56, height * 0.38, washIn) : height * 0.5) - washSize * 0.5 + mix(0, portrait ? -22 : 12, hold);

  return (
    <AbsoluteFill style={{background: "#070707", color: "#f4f4f4", fontFamily: "Akrasia, sans-serif", opacity: fade}}>
      <style>{`
        @font-face { font-family: Akrasia; src: url(${staticFile("type.woff2")}) format("woff2"); font-weight: 100 900; }
      `}</style>
      {ready ? (
        <>
          <div
            style={{
              position: "absolute",
              inset: 0,
              transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`,
              transformOrigin: portrait ? "46% 68%" : "28% 56%",
              opacity: wall,
            }}
          >
            {ready.prints.map((print, i) => (
              <PrintLayer
                key={prints[i].title}
                print={print}
                amount={develop[i]}
                size={places[i].size}
                x={places[i].x}
                y={places[i].y}
                opacity={i === 0 ? 1 : others}
                color={i === 0 ? color * (1 - wall) : 0}
                stain={0.18 + 0.28 * develop[i]}
              />
            ))}
            {prints.map((print, i) => (
              <div
                key={print.title}
                style={{
                  position: "absolute",
                  left: places[i].lx,
                  top: places[i].ly,
                  opacity: titles * (i === 0 ? 1 : others),
                  fontSize: portrait ? 30 : 28,
                  letterSpacing: "-0.03em",
                  textShadow: "0 1px 14px #000, 0 1px 3px #000",
                  whiteSpace: "nowrap",
                }}
              >
                {print.title}
                <span style={{display: "block", marginTop: 6, font: "13px Consolas, monospace", color: "#d8d8d8", letterSpacing: 0}}>
                  {print.versions} versions
                </span>
              </div>
            ))}
          </div>

          <div style={{position: "absolute", inset: 0, opacity: Math.max(washIn, 0)}}>
            <WashLayer
              wash={ready.wash}
              amount={washIn}
              breath={breath * listenIn}
              color={color}
              style={{
                position: "absolute",
                width: washSize,
                height: washSize,
                left: washLeft,
                top: washTop,
              }}
            />
            {portrait ? (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: washIn,
                  background: "linear-gradient(180deg, #070707d6 0%, #07070770 11%, transparent 22%)",
                }}
              />
            ) : null}
            <div
              style={{
                position: "absolute",
                inset: 0,
                opacity: listenIn,
                background: portrait
                  ? "linear-gradient(180deg, transparent 52%, #07070744 68%, #070707aa 82%, #070707 96%)"
                  : "linear-gradient(90deg, transparent 34%, #07070744 54%, #070707b8 70%, #070707 84%)",
              }}
            />
          </div>
        </>
      ) : null}

      <div style={{position: "absolute", left: portrait ? 48 : 72, top: portrait ? 64 : 48, fontSize: portrait ? 34 : 28, letterSpacing: "-0.03em", textShadow: "0 1px 16px #000, 0 0 10px #000"}}>
        akrasia / {sectionName(t)}
      </div>

      <div
        style={{
          position: "absolute",
          right: portrait ? 48 : 96,
          left: portrait ? 48 : "auto",
          top: portrait ? height * 0.74 : height * 0.38,
          width: portrait ? "auto" : 560,
          opacity: listenIn,
        }}
      >
        <div style={{font: "15px Consolas, monospace", color: "#d0d0d0", letterSpacing: "0.04em"}}>
          {listen.version}   {listen.date}
        </div>
        <div style={{marginTop: 12, fontSize: portrait ? 92 : 124, letterSpacing: "-0.06em", lineHeight: 0.88}}>{listen.title}</div>
        <div style={{marginTop: 28, height: 1, width: portrait ? "100%" : 280, background: "#3a3a3a", position: "relative"}}>
          <div style={{position: "absolute", left: 0, top: 0, height: 1, width: `${progress * 100}%`, background: "#f4f4f4"}} />
        </div>
      </div>

      <Sequence from={Math.round(22.8 * fps)}>
        <Audio src={staticFile("ucla.mp3")} trimBefore={Math.round(18 * fps)} volume={(f) => {
          const local = f / fps;
          const fadeIn = clamp(local / 0.45);
          const fadeOut = 1 - clamp((local - 7.4) / 1.4);
          return 0.9 * fadeIn * fadeOut;
        }} />
      </Sequence>
    </AbsoluteFill>
  );
};
