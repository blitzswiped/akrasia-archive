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
  {x: 12, y: 6, z: 140, rx: 2.4, ry: -5, rz: -0.6},
  {x: -30, y: 10, z: 80, rx: 1.2, ry: 3, rz: 0.4},
  {x: 90, y: -8, z: 160, rx: -2, ry: -11, rz: 1.1},
  {x: 8, y: 10, z: 20, rx: 2, ry: 5, rz: -0.4},
  {x: 0, y: 8, z: 10, rx: 2, ry: -1, rz: 0.1},
  {x: -70, y: -16, z: 110, rx: -3, ry: 10, rz: -1.2},
  {x: 50, y: 8, z: 60, rx: 1, ry: -6, rz: 0.6},
  {x: -16, y: 12, z: 30, rx: 0, ry: 4, rz: 0},
  {x: 8, y: -4, z: 36, rx: -1, ry: -2, rz: 0.2},
  {x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0},
];

const portrait: Pose[] = [
  {x: 2, y: 10, z: 90, rx: 1.6, ry: -2.4, rz: -0.4},
  {x: -6, y: 18, z: 40, rx: 1, ry: 2, rz: 0.2},
  {x: 16, y: -20, z: 90, rx: -1.4, ry: -5, rz: 0.6},
  {x: 0, y: 12, z: 12, rx: 1.4, ry: 2.5, rz: -0.2},
  {x: 0, y: 12, z: 8, rx: 2, ry: 0, rz: 0},
  {x: -18, y: -8, z: 70, rx: -2, ry: 5, rz: -0.6},
  {x: 12, y: 10, z: 36, rx: 1, ry: -3, rz: 0.3},
  {x: -4, y: 8, z: 16, rx: 0, ry: 2, rz: 0},
  {x: 2, y: -4, z: 18, rx: -0.6, ry: -1, rz: 0.1},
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

export function cameraAt(t: number, isPortrait: boolean): Pose {
  const poses = isPortrait ? portrait : desktop;
  if (t >= 55) {
    const settle = smooth((t - 55) / 3.2);
    const drift = (1 - settle) * Math.sin(t * 0.7) * 4;
    return {...poses[9], x: poses[9].x + drift, y: poses[9].y + drift * 0.4};
  }
  let i = 0;
  while (i < STATIONS.length - 2 && t >= STATIONS[i + 1]) i++;
  const start = STATIONS[i];
  const end = STATIONS[i + 1];
  const local = smooth((t - start) / (end - start));
  const pose = mixPose(poses[i], poses[i + 1], local);
  const live = Math.sin(t * 0.55) * (isPortrait ? 3 : 6) * (1 - local * 0.35);
  return {...pose, x: pose.x + live, y: pose.y + Math.cos(t * 0.41) * (isPortrait ? 2 : 4)};
}

export function planeLife(t: number, at: number, linger = false) {
  const index = STATIONS.indexOf(at as (typeof STATIONS)[number]);
  const next = linger || index < 0 ? at + 8 : (STATIONS[index + 1] ?? at + 8);
  const appear = at <= 0 ? 1 : smooth((t - (at - 1.15)) / 1.2);
  const leave = linger ? 1 : 1 - smooth((t - (next - 0.9)) / 1.15);
  return appear * leave;
}
