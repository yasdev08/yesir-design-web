import type { Environment } from "./types";

const LAT = (35.7 * Math.PI) / 180;
const DECL = { winter: -23.44, equinox: 0, summer: 23.44 };

/** Sun position for Oran/Mascara (latitude 35.7° N, longitude ≈ 0°, clock UTC+1, so solar noon is near 13:00). */
export function sunPosition({ hour, season, bearing }: Environment) {
  const d = (DECL[season] * Math.PI) / 180;
  const H = ((hour - 13) * 15 * Math.PI) / 180;
  const alt = Math.asin(Math.sin(LAT) * Math.sin(d) + Math.cos(LAT) * Math.cos(d) * Math.cos(H));
  const az = Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(LAT) - Math.cos(d) * Math.sin(LAT) * Math.cos(H));
  // Compass azimuth to plan axes: the top of the plan (-z) points towards `bearing`.
  const a = az - (bearing * Math.PI) / 180;
  return { altitude: alt, azimuth: az, dir: { x: Math.sin(a) * Math.cos(alt), y: Math.sin(alt), z: -Math.cos(a) * Math.cos(alt) } };
}
