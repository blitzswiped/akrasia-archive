import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  delayRender,
  continueRender,
} from "remotion";
import {cameraAt, planeLife} from "./camera";
import {archive, listen, prints} from "./data";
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

function rng(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}

function scramble(word: string, t: number, start: number) {
  if (t < start) return "";
  const local = t - start;
  if (local > 0.42) return word;
  const glyphs = "0123456789abcdefghijklmnopqrstuvwxyz._";
  const random = rng(91 + word.charCodeAt(0) + Math.floor(local * 48));
  const frame = Math.min(6, Math.floor(local / 0.06) + 1);
  const fixed = Math.ceil((word.length * frame) / 6);
  return word.slice(0, fixed) + Array.from(word.slice(fixed), () => glyphs[Math.floor(random() * glyphs.length)]).join("");
}

function sectionName(t: number) {
  if (t >= 58.2) return "";
  const next = t < 11.2 ? "archive" : t < 55 ? "music" : "archive";
  if (t < 0.55) return "archive";
  const start = next === "music" ? 11.2 : next === "archive" && t >= 55 ? 55 : 0;
  return scramble(next, t, start) || next;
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
      await document.fonts.load("500 64px Akrasia");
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
  z = 0,
  opacity,
  color,
  stain,
  rotate = 0,
}: {
  print: PrintPigment;
  amount: number;
  size: number;
  x: number;
  y: number;
  z?: number;
  opacity: number;
  color: number;
  stain: number;
  rotate?: number;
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
        transform: `translate(-50%, -50%) translateZ(${z}px) rotate(${rotate}deg)`,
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
  style: CSSProperties;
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

function Marker({
  title,
  versions,
  x,
  y,
  opacity,
  portrait,
}: {
  title: string;
  versions: number;
  x: number;
  y: number;
  opacity: number;
  portrait: boolean;
}) {
  return (
    <div style={{position: "absolute", left: x, top: y, opacity, display: "flex", alignItems: "center", gap: portrait ? 8 : 12, transform: "translateY(-50%) translateZ(220px)"}}>
      <i style={{
        width: portrait ? 22 : 28,
        height: portrait ? 22 : 28,
        borderRadius: "50%",
        border: "1px solid #ffffffa1",
        display: "grid",
        placeItems: "center",
        background: "#16161666",
        fontStyle: "normal",
        fontSize: portrait ? 14 : 16,
      }}>+</i>
      <span style={{
        fontSize: portrait ? 18 : 26,
        letterSpacing: "-0.03em",
        color: "#fff",
        textShadow: "0 1px 2px #000, 0 0 18px #000, 0 8px 28px #000",
        background: "linear-gradient(90deg, rgba(0,0,0,.78), rgba(0,0,0,.28) 72%, transparent)",
        padding: portrait ? "6px 18px 6px 8px" : "7px 22px 7px 10px",
      }}>
        {title}
        <small style={{display: "block", marginTop: 4, font: `${portrait ? 11 : 13}px Consolas, monospace`, color: "#ececec", letterSpacing: 0}}>
          {versions} versions
        </small>
      </span>
    </div>
  );
}

function MonthBars({days, hot}: {days: number[]; hot: boolean}) {
  const max = Math.max(1, ...archive.months.flatMap((month) => month.days));
  return (
    <svg viewBox="0 0 124 44" preserveAspectRatio="none" style={{width: "100%", height: "100%", color: hot ? "#fff" : "#a4a4a4"}}>
      {days.map((n, i) => {
        const h = n ? 6 + 34 * Math.sqrt(n / max) : 2;
        return <path key={i} d={`M${2 + i * 4} 43v-${h}`} stroke="currentColor" strokeWidth="1.5" strokeOpacity={n ? 1 : 0.34} />;
      })}
    </svg>
  );
}

function Wave({peaks, played, height}: {peaks: number[]; played: number; height: number}) {
  return (
    <div style={{position: "relative", height, flex: 1}}>
      <svg viewBox={`0 0 ${peaks.length} 40`} preserveAspectRatio="none" style={{position: "absolute", inset: 0, width: "100%", height: "100%"}}>
        {peaks.map((peak, i) => {
          const h = Math.max(1.2, peak * 0.34);
          return <rect key={i} x={i} y={20 - h / 2} width="0.7" height={h} fill={i / peaks.length <= played ? "#f4f4f4" : "#6a6a6a"} />;
        })}
      </svg>
    </div>
  );
}

function Plane({
  opacity,
  z,
  children,
}: {
  opacity: number;
  z: number;
  children: ReactNode;
}) {
  if (opacity <= 0.01) return null;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity,
        transform: `translateZ(${z}px)`,
        transformStyle: "preserve-3d",
      }}
    >
      {children}
    </div>
  );
}

export const Film = ({portrait}: {portrait: boolean}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const ready = useArchive();
  const camera = cameraAt(t, portrait);

  const develop = [0, 1, 2, 3].map((i) => smooth(t, 0.02 + i * 0.22, 1.05 + i * 0.22));
  const washIn = smooth(t, 10.4, 13.6);
  const color = smooth(t, 12.4, 14.2) * (1 - smooth(t, 20.4, 22.2));
  const listenColor = smooth(t, 54.6, 56.4);
  const playing = t >= 11.6 && t < 58.2;
  const breath = playing ? Math.sin((t - 11.6) * 1.7) * 0.5 + 0.5 : 0;
  const progress = clamp((t - 11.6) / 42);
  const finale = smooth(t, 58.2, 59.1);
  const welcome = smooth(t, 59.7, 60.6);
  const lockup = scramble("archive", t, 60.3);
  const bloomA = Math.max(0, 1 - Math.abs(t - 22.9) / 0.7);
  const bloomB = Math.max(0, 1 - Math.abs(t - 48.5) / 0.55);
  const fade = interpolate(t, [0, 0.45, 64.6, 66], [0, 1, 1, 0], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
  const landing = smooth(t, 53.4, 55.1) * (1 - finale);

  const places = portrait
    ? [
        {x: width * 0.18, y: height * 0.58, size: width * 1.04, mx: width * 0.1, my: height * 0.58},
        {x: width * 0.44, y: height * 0.34, size: Math.min(width * 1.33, height * 0.71), mx: width * 0.37, my: height * 0.35},
        {x: width * 0.8, y: height * 0.17, size: width * 0.98, mx: width * 0.52, my: height * 0.2},
        {x: width * 0.81, y: height * 0.54, size: width * 0.95, mx: width * 0.5, my: height * 0.58},
      ]
    : [
        {x: width * 0.16, y: height * 0.56, size: Math.min(width * 0.55, height * 0.94), mx: width * 0.13, my: height * 0.55},
        {x: width * 0.43, y: height * 0.38, size: Math.min(width * 0.59, height * 1.05), mx: width * 0.36, my: height * 0.3},
        {x: width * 0.79, y: height * 0.25, size: Math.min(width * 0.72, height * 1.1), mx: width * 0.7, my: height * 0.2},
        {x: width * 0.77, y: height * 0.48, size: Math.min(width * 0.5, height * 0.94), mx: width * 0.66, my: height * 0.62},
      ];

  const clock = `00:${String(Math.floor(t)).padStart(2, "0")}.${String(Math.floor((t % 1) * 100)).padStart(2, "0")}`;

  return (
    <AbsoluteFill style={{background: "#070707", color: "#f4f4f4", fontFamily: "Akrasia, sans-serif", opacity: fade, overflow: "hidden"}}>
      <style>{`
        @font-face { font-family: Akrasia; src: url(${staticFile("type.woff2")}) format("woff2"); font-weight: 100 900; }
      `}</style>

      {ready ? (
        <div style={{position: "absolute", inset: 0, perspective: portrait ? 980 : 1200, perspectiveOrigin: "50% 46%"}}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              transformStyle: "preserve-3d",
              transform: `translate3d(${camera.x}px, ${camera.y}px, ${camera.z}px) rotateX(${camera.rx}deg) rotateY(${camera.ry}deg) rotateZ(${camera.rz}deg)`,
            }}
          >
            <Plane opacity={planeLife(t, 0)} z={-180}>
              <PrintLayer print={ready.prints[1]} amount={Math.max(develop[1], 0.55)} size={portrait ? width * 1.18 : height * 1.05} x={portrait ? width * 0.52 : width * 0.5} y={portrait ? height * 0.4 : height * 0.46} opacity={1} color={0} stain={0.34} />
              <div style={{position: "absolute", left: portrait ? 56 : 88, bottom: portrait ? 220 : 96, font: `${portrait ? 18 : 16}px Consolas, monospace`, letterSpacing: "0.08em", color: "#f0f0f0"}}>
                {clock}
                <div style={{marginTop: 10, fontFamily: "Akrasia, sans-serif", fontSize: portrait ? 54 : 42, letterSpacing: "-0.05em", color: "#fff"}}>ucla</div>
              </div>
              <div style={{position: "absolute", left: portrait ? 56 : 88, right: portrait ? 56 : 88, bottom: portrait ? 120 : 48}}>
                <Wave peaks={listen.peaks} played={smooth(t, 0.2, 4.8)} height={portrait ? 54 : 42} />
              </div>
            </Plane>

            <Plane opacity={planeLife(t, 5.4)} z={-40}>
              {ready.prints.map((print, i) => (
                <PrintLayer key={prints[i].title} print={print} amount={1} size={places[i].size} x={places[i].x} y={places[i].y} z={(i - 1.5) * 46} opacity={1} color={0} stain={0.28} rotate={(i - 1.5) * 1.4} />
              ))}
              {prints.map((print, i) => (
                <Marker key={print.title} title={print.title} versions={print.versions} x={places[i].mx} y={places[i].my} opacity={smooth(t, 6.1, 7.2)} portrait={portrait} />
              ))}
              <nav style={{position: "absolute", left: portrait ? 48 : 72, top: portrait ? 128 : 108, display: "flex", flexDirection: "column", gap: portrait ? 10 : 14, fontSize: portrait ? 18 : 22, color: "#ececec"}}>
                <span>songs</span><span>eras</span><span>search</span>
              </nav>
            </Plane>

            <Plane opacity={planeLife(t, 11.2)} z={40}>
              <WashLayer
                wash={ready.wash}
                amount={washIn}
                breath={breath}
                color={color}
                style={{
                  position: "absolute",
                  width: portrait ? width * 1.18 : height * 1.22,
                  height: portrait ? width * 1.18 : height * 1.22,
                  left: portrait ? width * -0.08 : width * 0.02,
                  top: portrait ? height * 0.08 : height * -0.08,
                }}
              />
              <div style={{position: "absolute", right: portrait ? 48 : 96, left: portrait ? 48 : "auto", top: portrait ? height * 0.68 : height * 0.34, width: portrait ? "auto" : 560}}>
                <div style={{font: "15px Consolas, monospace", color: "#d0d0d0"}}>{listen.version}   {listen.date}</div>
                <div style={{marginTop: 12, fontSize: portrait ? 92 : 124, letterSpacing: "-0.06em", lineHeight: 0.88}}>ucla</div>
                <div style={{marginTop: 28, display: "flex", alignItems: "center", gap: 16}}>
                  <div style={{width: 42, height: 42, borderRadius: "50%", background: "#fff", color: "#111", display: "grid", placeItems: "center", fontSize: 16}}>▶</div>
                  <Wave peaks={listen.peaks} played={progress} height={48} />
                </div>
              </div>
            </Plane>

            <Plane opacity={planeLife(t, 16.9)} z={-20}>
              <PrintLayer print={ready.prints[0]} amount={1} size={portrait ? width * 1.08 : height * 0.98} x={portrait ? width * 0.58 : width * 0.7} y={portrait ? height * 0.42 : height * 0.5} opacity={0.28} color={0} stain={0.2} />
              <div style={{position: "absolute", left: portrait ? 56 : 140, top: portrait ? 180 : 150}}>
                <div style={{font: "15px Consolas, monospace", color: "#cfcfcf"}}>ucla</div>
                <div style={{marginTop: 8, fontSize: portrait ? 64 : 86, letterSpacing: "-0.06em"}}>v18</div>
              </div>
              {Array.from({length: 19}, (_, i) => {
                const version = i + 1;
                const angle = (i / 19) * Math.PI * 2 + t * 0.18;
                const radius = portrait ? 250 : 340;
                const cx = portrait ? width * 0.5 : width * 0.58;
                const cy = portrait ? height * 0.52 : height * 0.5;
                const active = version === 18;
                return (
                  <div
                    key={version}
                    style={{
                      position: "absolute",
                      left: cx + Math.cos(angle) * radius,
                      top: cy + Math.sin(angle) * radius * (portrait ? 1.15 : 0.72),
                      transform: `translate(-50%, -50%) translateZ(${active ? 80 : (i % 5) * 18}px)`,
                      fontSize: active ? (portrait ? 42 : 48) : (portrait ? 22 : 26),
                      color: active ? "#fff" : "#9a9a9a",
                      letterSpacing: "-0.04em",
                    }}
                  >
                    v{version}
                  </div>
                );
              })}
            </Plane>

            <Plane opacity={planeLife(t, 22.9)} z={10}>
              <PrintLayer print={ready.prints[1]} amount={1} size={portrait ? width * 1.1 : height * 0.92} x={portrait ? width * 0.55 : width * 0.62} y={portrait ? height * 0.32 : height * 0.38} opacity={0.28} color={0} stain={0.2} />
              <div style={{position: "absolute", left: portrait ? 40 : 88, right: portrait ? 40 : 72, bottom: portrait ? 248 : 78}}>
                <div style={{display: "flex", alignItems: "baseline", gap: 18, marginBottom: 18}}>
                  <div style={{fontSize: portrait ? 34 : 42, letterSpacing: "-0.045em"}}>angel’s music archive</div>
                  <div style={{font: "14px Consolas, monospace", color: "#c5c5c5"}}>{archive.songs} songs  /  {archive.recordings.toLocaleString("en-US")} recordings</div>
                </div>
                <div style={{display: "flex", alignItems: "flex-end", gap: portrait ? 16 : 48}}>
                  <div style={{fontSize: portrait ? 72 : 112, letterSpacing: "-0.07em", lineHeight: 0.9}}>2026</div>
                  <div style={{flex: 1, display: "flex", gap: 4, height: portrait ? 54 : 72}}>
                    {archive.months.map((month) => (
                      <div key={month.id} style={{flex: 1}}>
                        <div style={{height: portrait ? 36 : 52, transform: month.label === "may" ? "scaleY(1.18)" : undefined, transformOrigin: "bottom"}}>
                          <MonthBars days={month.days} hot={month.label === "may"} />
                        </div>
                        <div style={{marginTop: 8, font: "13px Consolas, monospace", color: month.label === "may" ? "#fff" : "#b7b7b7"}}>{month.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{marginTop: 18, font: "15px Consolas, monospace", color: "#d0d0d0"}}>may 2026   /   237 recordings</div>
              </div>
            </Plane>

            <Plane opacity={planeLife(t, 29.4)} z={-60}>
              {ready.prints.map((print, i) => {
                const sheets = portrait
                  ? [
                      {x: width * 0.3, y: height * 0.26, size: width * 0.52, z: -40, r: -8},
                      {x: width * 0.7, y: height * 0.38, size: width * 0.5, z: 60, r: 6},
                      {x: width * 0.32, y: height * 0.58, size: width * 0.48, z: 120, r: -4},
                      {x: width * 0.7, y: height * 0.7, size: width * 0.46, z: 180, r: 7},
                    ]
                  : [
                      {x: width * 0.18, y: height * 0.4, size: height * 0.42, z: -40, r: -9},
                      {x: width * 0.4, y: height * 0.32, size: height * 0.48, z: 50, r: 5},
                      {x: width * 0.62, y: height * 0.5, size: height * 0.44, z: 130, r: -4},
                      {x: width * 0.82, y: height * 0.36, size: height * 0.4, z: 210, r: 8},
                    ];
                const sheet = sheets[i];
                return (
                  <div key={prints[i].title}>
                    <PrintLayer
                      print={print}
                      amount={1}
                      size={sheet.size}
                      x={sheet.x}
                      y={sheet.y}
                      z={sheet.z}
                      opacity={0.94}
                      color={i === 0 ? 0.12 : 0}
                      stain={0.3}
                      rotate={sheet.r}
                    />
                    <div style={{
                      position: "absolute",
                      left: sheet.x,
                      top: sheet.y + sheet.size * 0.42,
                      transform: `translate(-50%, 0) translateZ(${sheet.z + 20}px)`,
                      fontSize: portrait ? 22 : 26,
                      letterSpacing: "-0.04em",
                      textShadow: "0 1px 12px #000, 0 0 24px #000",
                      whiteSpace: "nowrap",
                    }}>
                      {prints[i].title}
                    </div>
                  </div>
                );
              })}
              <div style={{position: "absolute", left: portrait ? 48 : 168, top: portrait ? 168 : 132, font: `${portrait ? 16 : 15}px Consolas, monospace`, color: "#f4f4f4", letterSpacing: "0.08em", transform: "translateZ(36px)", textShadow: "0 1px 12px #000"}}>
                prints
              </div>
            </Plane>

            <Plane opacity={planeLife(t, 35.9)} z={20}>
              <PrintLayer print={ready.prints[0]} amount={1} size={portrait ? width * 1.08 : height * 0.96} x={portrait ? width * 0.58 : width * 0.72} y={portrait ? height * 0.34 : height * 0.46} opacity={0.34} color={0} stain={0.22} />
              <div style={{position: "absolute", inset: portrait ? "18% 8%" : "16% 10%", display: "grid", gap: 28}}>
                {[prints[2], prints[3]].map((print) => (
                  <div key={print.title}>
                    <div style={{fontSize: portrait ? 42 : 56, letterSpacing: "-0.05em", marginBottom: 12}}>{print.title}</div>
                    <Wave peaks={print.peaks} played={0.62} height={portrait ? 120 : 150} />
                    <div style={{marginTop: 8, font: "14px Consolas, monospace", color: "#c8c8c8"}}>{print.versions} versions</div>
                  </div>
                ))}
              </div>
            </Plane>

            <Plane opacity={planeLife(t, 42.5)} z={-10}>
              <PrintLayer print={ready.prints[0]} amount={1} size={portrait ? width * 1.05 : height * 0.95} x={portrait ? width * 0.62 : width * 0.7} y={portrait ? height * 0.38 : height * 0.48} opacity={0.34} color={0} stain={0.22} />
              <div style={{position: "absolute", left: portrait ? 48 : 110, top: portrait ? height * 0.28 : height * 0.3}}>
                <div style={{font: "16px Consolas, monospace", color: "#cfcfcf"}}>the collection</div>
                <div style={{marginTop: 16, fontSize: portrait ? 84 : 128, letterSpacing: "-0.07em", lineHeight: 0.86}}>{archive.songs}</div>
                <div style={{marginTop: 8, fontSize: portrait ? 28 : 34, color: "#ddd"}}>songs</div>
                <div style={{marginTop: 28, fontSize: portrait ? 64 : 92, letterSpacing: "-0.06em"}}>{archive.recordings.toLocaleString("en-US")}</div>
                <div style={{marginTop: 8, fontSize: portrait ? 28 : 34, color: "#ddd"}}>recordings</div>
              </div>
            </Plane>

            <Plane opacity={planeLife(t, 48.7)} z={30}>
              <PrintLayer print={ready.prints[0]} amount={1} size={portrait ? width * 1.02 : height * 0.92} x={portrait ? width * 0.62 : width * 0.74} y={portrait ? height * 0.62 : height * 0.52} opacity={0.32} color={0} stain={0.22} />
              <div style={{position: "absolute", left: portrait ? 48 : 140, right: portrait ? 48 : 160, top: portrait ? height * 0.28 : height * 0.3}}>
                <div style={{font: "15px Consolas, monospace", color: "#c8c8c8"}}>search</div>
                <div style={{marginTop: 18, fontSize: portrait ? 54 : 72, letterSpacing: "-0.05em", borderBottom: "1px solid #3a3a3a", paddingBottom: 16}}>
                  {scramble("ucla v18", t, 48.9) || "ucla v18"}
                </div>
                <div style={{marginTop: 28, display: "flex", justifyContent: "space-between", alignItems: "baseline", opacity: smooth(t, 49.7, 50.5)}}>
                  <div>
                    <div style={{fontSize: portrait ? 36 : 44, letterSpacing: "-0.04em"}}>ucla</div>
                    <div style={{marginTop: 6, font: "15px Consolas, monospace", color: "#cfcfcf"}}>v18   oct 9, 2026</div>
                  </div>
                  <div style={{font: "15px Consolas, monospace", color: "#d8d8d8"}}>19 versions</div>
                </div>
              </div>
            </Plane>

            <Plane opacity={landing} z={0}>
              {ready.prints.map((print, i) => (
                <PrintLayer key={prints[i].title} print={print} amount={1} size={places[i].size} x={places[i].x} y={places[i].y} z={(i - 1.5) * 36} opacity={1} color={i === 0 ? listenColor : 0} stain={0.26} />
              ))}
              {prints.map((print, i) => (
                <Marker key={print.title} title={print.title} versions={print.versions} x={places[i].mx} y={places[i].my} opacity={1} portrait={portrait} />
              ))}
              <nav style={{position: "absolute", left: portrait ? 48 : 72, top: portrait ? 128 : 108, display: "flex", flexDirection: "column", gap: portrait ? 10 : 14, fontSize: portrait ? 18 : 22}}>
                <span>songs</span><span>eras</span><span>search</span>
              </nav>
              <div style={{position: "absolute", left: portrait ? 40 : 72, right: portrait ? 40 : 72, bottom: portrait ? 188 : 48}}>
                <div style={{display: "flex", alignItems: "baseline", gap: 18, marginBottom: 14}}>
                  <div style={{fontSize: portrait ? 30 : 40, letterSpacing: "-0.045em"}}>angel’s music archive</div>
                  <div style={{font: "13px Consolas, monospace", color: "#c5c5c5"}}>{archive.songs} songs  /  {archive.recordings.toLocaleString("en-US")} recordings</div>
                </div>
                <div style={{display: "flex", alignItems: "flex-end", gap: portrait ? 14 : 42}}>
                  <div style={{fontSize: portrait ? 64 : 104, letterSpacing: "-0.07em", lineHeight: 0.9}}>2026</div>
                  <div style={{flex: 1, display: "flex", gap: 4, height: portrait ? 48 : 64}}>
                    {archive.months.map((month) => (
                      <div key={month.id} style={{flex: 1}}>
                        <div style={{height: portrait ? 32 : 46}}><MonthBars days={month.days} hot={false} /></div>
                        <div style={{marginTop: 8, font: "12px Consolas, monospace", color: "#b7b7b7"}}>{month.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Plane>
          </div>
        </div>
      ) : null}

      <div style={{position: "absolute", inset: 0, pointerEvents: "none", background: "radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,.72) 100%)"}} />
      <div style={{position: "absolute", inset: 0, pointerEvents: "none", opacity: 0.18 + bloomA * 0.35 + bloomB * 0.42, background: "linear-gradient(112deg, transparent 18%, rgba(255,255,255,.08) 46%, transparent 64%)"}} />
      <svg width="100%" height="100%" style={{position: "absolute", inset: 0, opacity: 0.08, pointerEvents: "none"}}>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>

      {t < 58.2 ? (
        <div style={{position: "absolute", left: portrait ? 48 : 72, top: portrait ? 64 : 48, fontSize: portrait ? 34 : 28, letterSpacing: "-0.03em", textShadow: "0 1px 16px #000, 0 0 28px #000"}}>
          akrasia / {sectionName(t)}
        </div>
      ) : null}

      <AbsoluteFill style={{background: "#000", opacity: finale, alignItems: "center", justifyContent: "center"}}>
        <div style={{textAlign: "center"}}>
          <div style={{opacity: welcome, font: "15px Consolas, monospace", letterSpacing: "0.18em", color: "#cfcfcf", marginBottom: 18}}>welcome to</div>
          <div style={{fontSize: portrait ? 54 : 72, letterSpacing: "-0.05em"}}>
            akrasia / {lockup || (t > 60.3 ? "archive" : "")}
          </div>
        </div>
      </AbsoluteFill>

      <Audio src={staticFile("ink-film-mix.wav")} volume={0.95} />
    </AbsoluteFill>
  );
};
