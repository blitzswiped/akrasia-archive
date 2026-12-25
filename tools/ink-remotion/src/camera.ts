export const STATIONS = [0, 5.4, 11.2, 16.9, 22.9, 29.4, 35.9, 42.5, 48.7, 55] as const;

export type Pose = {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
};

const desktop: Pose[] = [
  {x: 8, y: 4, z: 120, rx: 1.6, ry: -3.2, rz: -0.4},
  {x: -12, y: 6, z: 36, rx: 0.8, ry: 1.6, rz: 0.2},
  {x: 42, y: -4, z: 88, rx: -1.2, ry: -6.4, rz: 0.6},
  {x: 4, y: 6, z: 12, rx: 1.2, ry: 2.4, rz: -0.2},
  {x: 0, y: 4, z: 6, rx: 1.1, ry: -0.6, rz: 0.05},
  {x: -28, y: -8, z: 54, rx: -1.6, ry: 5.2, rz: -0.6},
  {x: 18, y: 4, z: 28, rx: 0.6, ry: -3.2, rz: 0.3},
  {x: -8, y: 6, z: 16, rx: 0, ry: 2, rz: 0},
  {x: 4, y: -2, z: 18, rx: -0.4, ry: -1.2, rz: 0.1},
  {x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0},
];

const portrait: Pose[] = [
  {x: 2, y: 8, z: 72, rx: 1.2, ry: -1.8, rz: -0.3},
  {x: -4, y: 10, z: 22, rx: 0.6, ry: 1.2, rz: 0.12},
  {x: 8, y: -10, z: 48, rx: -0.8, ry: -2.8, rz: 0.3},
  {x: 0, y: 8, z: 8, rx: 0.8, ry: 1.4, rz: -0.1},
  {x: 0, y: 8, z: 4, rx: 1, ry: 0, rz: 0},
  {x: -8, y: -4, z: 36, rx: -1.1, ry: 2.6, rz: -0.3},
  {x: 6, y: 6, z: 18, rx: 0.5, ry: -1.6, rz: 0.16},
  {x: -2, y: 6, z: 10, rx: 0, ry: 1.1, rz: 0},
  {x: 1, y: -2, z: 10, rx: -0.3, ry: -0.6, rz: 0.06},
  {x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0},
];

const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const smooth = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function mixPose(a: Pose, b: Pose, t: number): Pose {
  return {
    x: mix(a.x, b.x, t),
    y: mix(a.y, b.y, t),
    z: mix(a.z, b.z, t),
    rx: mix(a.rx, b.rx, t),
    ry: mix(a.ry, b.ry, t),
    rz: mix(a.rz, b.rz, t),
  };
}

function flyWindow(start: number, end: number) {
  return Math.min(1.2, Math.max(0.85, (end - start) * 0.22));
}

export function cameraAt(t: number, isPortrait: boolean): Pose {
  const poses = isPortrait ? portrait : desktop;
  if (t >= 55) {
    const settle = smooth((t - 55) / 3.2);
    const drift = (1 - settle) * Math.sin(t * 0.7) * 3;
    return {...poses[9], x: poses[9].x + drift, y: poses[9].y + drift * 0.35};
  }
  let i = 0;
  while (i < STATIONS.length - 2 && t >= STATIONS[i + 1]) i++;
  const start = STATIONS[i];
  const end = STATIONS[i + 1];
  const fly = flyWindow(start, end);
  const local = t <= end - fly ? 0 : smooth((t - (end - fly)) / fly);
  const pose = mixPose(poses[i], poses[i + 1], local);
  const live = Math.sin(t * 0.55) * (isPortrait ? 2 : 3.4) * (1 - local * 0.45);
  return {...pose, x: pose.x + live, y: pose.y + Math.cos(t * 0.41) * (isPortrait ? 1.4 : 2.2)};
}

export function planeLife(t: number, at: number, linger = false) {
  const index = STATIONS.indexOf(at as (typeof STATIONS)[number]);
  const next = linger || index < 0 ? at + 8 : (STATIONS[index + 1] ?? at + 8);
  const fly = flyWindow(at, next);
  const appear = at <= 0 ? 1 : smooth((t - (at - fly)) / fly);
  const leave = linger ? 1 : 1 - smooth((t - (next - fly)) / fly);
  return appear * leave;
}
