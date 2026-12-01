import React from "react";
import { clamp, lerp } from "./math";

/** Night football pitch with perspective stripes, goal, floodlights and a parallax crowd. */
export const FootballPitch: React.FC<{
  power?: number; // 0 = blackout, 1 = full floodlights
  rain?: boolean;
  frame: number;
  camX?: number;
  camY?: number;
}> = ({ power = 1, rain = false, frame, camX = 0, camY = 0 }) => {
  const p = clamp(power, 0, 1);
  const sky = p > 0.3 ? "#0B1424" : "#05060A";
  const grassA = p > 0.3 ? "#2E7A3A" : "#16301C";
  const grassB = p > 0.3 ? "#246830" : "#102416";
  const crowdBob = Math.sin(frame * 0.12) * 3;
  const flicker = p > 0.05 && p < 0.85 ? 0.75 + Math.sin(frame * 1.7) * 0.25 * (1 - p) : 1;
  const light = p * flicker;

  const stripes = Array.from({ length: 12 }, (_, i) => i);
  const crowdRows = [0, 1, 2, 3, 4];

  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={sky} />
          <stop offset="100%" stopColor="#121C2C" />
        </linearGradient>
        <radialGradient id="spot" cx="50%" cy="30%" r="70%">
          <stop offset="0%" stopColor={`rgba(255,240,200,${0.22 * light})`} />
          <stop offset="100%" stopColor="rgba(255,240,200,0)" />
        </radialGradient>
        <linearGradient id="stand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1A2230" />
          <stop offset="100%" stopColor="#0E141E" />
        </linearGradient>
      </defs>

      <rect width={1080} height={1920} fill="url(#sky)" />

      {/* stadium bowl */}
      <path d="M-40 820 L160 520 H920 L1120 820 Z" fill="url(#stand)" />
      <path d="M160 520 H920 L860 390 H220 Z" fill="#151B26" />

      {/* crowd — simple silhouettes, parallax */}
      {crowdRows.map((row) => {
        const y = 430 + row * 48 + crowdBob * (1 + row * 0.15) + camY * (0.15 + row * 0.04);
        const xOff = camX * (0.12 + row * 0.05);
        const people = 22 + row * 2;
        return (
          <g key={row} opacity={0.85 - row * 0.06}>
            {Array.from({ length: people }, (_, i) => {
              const x = 200 + (i / people) * 700 + xOff + (i % 3) * 6;
              const h = 28 + ((i * 13 + row * 7) % 14);
              const col = ["#2A1E28", "#1E2A28", "#2A2430", "#3A2030", "#1A2830"][(i + row) % 5];
              return (
                <g key={i}>
                  <ellipse cx={x} cy={y - h + 4} rx={8} ry={8} fill={col} />
                  <rect x={x - 9} y={y - h + 10} width={18} height={h} rx={5} fill={col} />
                </g>
              );
            })}
          </g>
        );
      })}

      {/* floodlight towers */}
      {[180, 900].map((tx) => (
        <g key={tx} opacity={0.9}>
          <rect x={tx} y={300} width={10} height={230} fill="#2A3038" />
          <polygon points={`${tx - 36},300 ${tx + 46},300 ${tx + 16},250 ${tx - 6},250`} fill="#3A4048" />
          {[0, 1, 2].map((k) => (
            <ellipse key={k} cx={tx + 5 + (k - 1) * 16} cy={262} rx={10} ry={8} fill={`rgba(255,236,180,${0.4 + 0.6 * light})`} />
          ))}
        </g>
      ))}
      <rect width={1080} height={1920} fill="url(#spot)" />

      {/* pitch — perspective trapezoid */}
      <path d="M-80 820 L160 560 H920 L1160 820 L1200 1920 H-120 Z" fill={grassA} />
      {stripes.map((i) => {
        const t0 = i / 12;
        const t1 = (i + 1) / 12;
        const y0 = lerp(560, 1920, t0);
        const y1 = lerp(560, 1920, t1);
        const half0 = lerp(380, 640, t0);
        const half1 = lerp(380, 640, t1);
        const mid = 540;
        if (i % 2 === 0) return null;
        return (
          <path
            key={i}
            d={`M${mid - half0} ${y0} L${mid + half0} ${y0} L${mid + half1} ${y1} L${mid - half1} ${y1} Z`}
            fill={grassB}
          />
        );
      })}

      {/* pitch lines */}
      <g fill="none" stroke={`rgba(245,245,230,${0.55 + 0.3 * p})`} strokeWidth={6}>
        {/* touch lines */}
        <path d="M160 560 H920 L1080 1500" />
        <path d="M160 560 L0 1500" />
        {/* penalty box */}
        <path d="M300 560 L250 760 H830 L780 560" />
        <path d="M400 560 L380 640 H700 L680 560" />
        <circle cx={540} cy={860} r={70} />
        <circle cx={540} cy={700} r={8} fill="#F5F5E6" stroke="none" />
      </g>

      {/* goal at the far end */}
      <g stroke="#F4F1EA" strokeWidth={10} fill="none" strokeLinecap="square">
        <path d="M430 560 L430 430 H650 L650 560" />
        <path d="M430 430 L418 548" stroke="#D8D4CC" strokeWidth={4} />
        <path d="M650 430 L662 548" stroke="#D8D4CC" strokeWidth={4} />
        {/* net */}
        <g stroke="rgba(230,230,230,0.45)" strokeWidth={2}>
          {Array.from({ length: 8 }, (_, i) => (
            <line key={`v${i}`} x1={430 + i * 27.5} y1={430} x2={418 + i * 30.5} y2={548} />
          ))}
          {Array.from({ length: 5 }, (_, i) => (
            <line key={`h${i}`} x1={430} y1={430 + i * 24} x2={650} y2={430 + i * 24} />
          ))}
        </g>
      </g>
      <rect x={430} y={556} width={220} height={10} fill="#EDEAE3" />

      {/* rain */}
      {rain &&
        Array.from({ length: 40 }, (_, i) => {
          const sx = ((i * 97 + frame * 18) % 1200) - 60;
          const sy = ((i * 53 + frame * 42) % 2000) - 40;
          return <line key={i} x1={sx} y1={sy} x2={sx + 8} y2={sy + 28} stroke="rgba(210,230,255,0.35)" strokeWidth={2} />;
        })}
    </svg>
  );
};

export const Tunnel: React.FC<{ power?: number; frame: number }> = ({ power = 0.6, frame }) => {
  const flicker = 0.55 + Math.sin(frame * 0.35) * 0.25 * (1 - power);
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
      <rect width={1080} height={1920} fill="#0C0E14" />
      <path d="M80 0 H1000 L860 1920 H220 Z" fill="#161A22" />
      <path d="M80 0 H1000 L920 400 H160 Z" fill="#12151C" />
      {Array.from({ length: 8 }, (_, i) => {
        const y = 180 + i * 220;
        const on = flicker + (i % 2 === 0 ? 0.1 : -0.1);
        return (
          <g key={i}>
            <rect x={500} y={y} width={80} height={16} rx={4} fill="#2A3038" />
            <rect x={508} y={y + 2} width={64} height={8} rx={3} fill={`rgba(255,220,160,${clamp(on, 0.15, 0.9)})`} />
            <rect x={120} y={y + 80} width={36} height={120} rx={4} fill="#1C222C" />
            <rect x={924} y={y + 80} width={36} height={120} rx={4} fill="#1C222C" />
          </g>
        );
      })}
      <rect x={0} y={1500} width={1080} height={420} fill="#0A0C10" />
      <rect x={200} y={1520} width={680} height={400} fill="#14181F" />
    </svg>
  );
};

export const NightStreet: React.FC<{ frame: number; rain?: boolean }> = ({ frame, rain = true }) => {
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
      <rect width={1080} height={1920} fill="#0A1020" />
      <rect x={0} y={900} width={1080} height={1020} fill="#1A1E24" />
      <rect x={0} y={1100} width={1080} height={820} fill="#14181E" />
      {/* wet road reflection */}
      <rect x={0} y={1200} width={1080} height={720} fill="#10141A" />
      <rect x={500} y={1200} width={16} height={720} fill="#C9A227" opacity={0.35} />
      <rect x={540} y={1200} width={16} height={720} fill="#C9A227" opacity={0.35} />
      {/* lamp */}
      <rect x={820} y={400} width={14} height={800} fill="#2A3038" />
      <circle cx={827} cy={400} r={28} fill="#FFE7A3" opacity={0.9} />
      <ellipse cx={700} cy={1280} rx={280} ry={80} fill="rgba(255,220,140,0.12)" />
      <rect x={60} y={760} width={260} height={360} fill="#1A222C" />
      <rect x={100} y={820} width={60} height={80} fill="#3A4A2A" />
      <rect x={180} y={820} width={60} height={80} fill="#2A3A4A" />
      {rain &&
        Array.from({ length: 50 }, (_, i) => {
          const sx = ((i * 91 + frame * 20) % 1200) - 40;
          const sy = ((i * 59 + frame * 48) % 2000) - 40;
          return <line key={i} x1={sx} y1={sy} x2={sx + 7} y2={sy + 26} stroke="rgba(210,230,255,0.4)" strokeWidth={2} />;
        })}
    </svg>
  );
};

export const Ball: React.FC<{
  x: number;
  y: number;
  r?: number;
  spin?: number; // degrees
  trail?: { x: number; y: number }[];
}> = ({ x, y, r = 36, spin = 0, trail = [] }) => (
  <g>
    {trail.map((p, i) => {
      const t = (i + 1) / (trail.length + 1);
      return <circle key={i} cx={p.x} cy={p.y} r={r * (0.3 + t * 0.5)} fill="#F4F0EA" opacity={0.12 + t * 0.2} />;
    })}
    <g transform={`translate(${x} ${y}) rotate(${spin})`}>
      <circle r={r + 2} fill="#141018" />
      <circle r={r} fill="#F4F0EA" />
      {/* generic pentagon-style patches — not a licensed ball design */}
      <polygon points={`0,${-r * 0.45} ${r * 0.42},${-r * 0.12} ${r * 0.26},${r * 0.38} ${-r * 0.26},${r * 0.38} ${-r * 0.42},${-r * 0.12}`} fill="#141018" />
      <circle cx={-r * 0.55} cy={-r * 0.35} r={r * 0.16} fill="#141018" />
      <circle cx={r * 0.55} cy={-r * 0.35} r={r * 0.16} fill="#141018" />
      <circle cx={-r * 0.5} cy={r * 0.45} r={r * 0.16} fill="#141018" />
      <circle cx={r * 0.5} cy={r * 0.45} r={r * 0.16} fill="#141018" />
      <ellipse cx={-r * 0.3} cy={-r * 0.35} rx={r * 0.12} ry={r * 0.07} fill="#fff" opacity={0.7} />
    </g>
  </g>
);

export const SpeedLines: React.FC<{ x: number; y: number; dir?: number; amount: number }> = ({ x, y, dir = -1, amount }) => {
  if (amount < 0.05) return null;
  const n = Math.round(8 * amount);
  return (
    <g opacity={clamp(amount, 0, 0.85)} stroke="#F4F0EA" strokeWidth={4} strokeLinecap="round">
      {Array.from({ length: n }, (_, i) => {
        const yy = y - 80 + i * 28;
        const len = 40 + (i % 3) * 50;
        return <line key={i} x1={x + dir * 20} y1={yy} x2={x + dir * (20 + len)} y2={yy - 6} />;
      })}
    </g>
  );
};

export const Camera2D: React.FC<{
  x?: number;
  y?: number;
  zoom?: number;
  shake?: number;
  frame: number;
  children: React.ReactNode;
}> = ({ x = 0, y = 0, zoom = 1, shake = 0, frame, children }) => {
  const sx = shake * Math.sin(frame * 1.9) * 14;
  const sy = shake * Math.cos(frame * 2.3) * 10;
  const rot = shake * Math.sin(frame * 1.5) * 1.2;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        transform: `translate(${x + sx}px, ${y + sy}px) scale(${zoom}) rotate(${rot}deg)`,
        transformOrigin: "50% 62%",
      }}
    >
      {children}
    </div>
  );
};
