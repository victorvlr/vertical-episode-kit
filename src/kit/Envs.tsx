import React, { useMemo } from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { EnvType } from "../schema";
import { Spot } from "./Spot";

export interface EnvProps {
  env: EnvType;
  power?: number;
  rain?: boolean;
}

/** Deterministic multi-harmonic horror light flicker in [0.08, 1.0]. */
export function horrorFlicker(frame: number, seed = 1): number {
  const s = frame + seed * 37;
  // Occasional sudden stutter bursts
  const burst = Math.sin(s * 0.23) > 0.86 ? (Math.sin(s * 2.9) > 0 ? 0.12 : 0.85) : 1.0;
  const blip = s % 47 === 0 || s % 73 === 1 ? 0.14 : 1.0;
  const hum = 0.92 + 0.08 * Math.sin(s * 0.71);
  return Math.max(0.08, Math.min(1.0, burst * blip * hum));
}

const RainParticles: React.FC<{ count?: number }> = ({ count = 260 }) => {
  const frame = useCurrentFrame();
  const drops = useMemo(() => {
    const arr: Array<[number, number, number]> = [];
    for (let i = 0; i < count; i++) {
      const x = ((i * 73.13) % 14) - 7;
      const y = (i * 19.7) % 8;
      const z = ((i * 41.9) % 14) - 7;
      arr.push([x, y, z]);
    }
    return arr;
  }, [count]);

  return (
    <group>
      {drops.map(([x, y0, z], idx) => {
        const y = ((y0 - frame * 0.34) % 8 + 8) % 8;
        return (
          <mesh key={idx} position={[x, y, z]}>
            <boxGeometry args={[0.012, 0.28, 0.012]} />
            <meshBasicMaterial color="#9ec5fe" transparent opacity={0.42} />
          </mesh>
        );
      })}
    </group>
  );
};

const InstancedCrowd: React.FC = () => {
  const meshRef = React.useRef<THREE.InstancedMesh>(null);
  const count = 180;

  React.useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 30);
      const col = i % 30;
      dummy.position.set((col - 15) * 0.75, 1.4 + row * 0.65, -11 - row * 0.9);
      dummy.scale.set(0.35, 0.75, 0.25);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#364156" roughness={0.9} />
    </instancedMesh>
  );
};

export const EnvScene: React.FC<EnvProps> = ({ env, power = 1, rain = false }) => {
  const frame = useCurrentFrame();

  if (env === "bedroom") {
    const p = Math.max(0, Math.min(1, power));
    const clockPulse = 0.65 + 0.35 * Math.sin(frame * 0.25);
    return (
      <group>
        <ambientLight intensity={0.34 + 0.25 * p} color="#9db8e8" />
        {/* Warm dim desk/room overhead + cool moonlit window shaft + subtle back-wall bounce */}
        <Spot position={[0.4, 3.4, 1.6]} target={[0, 1.1, 0]} intensity={5.2 * p} color="#ffd9a8" castShadow />
        <Spot position={[-2.2, 2.8, -3.0]} target={[0.4, 1.3, -1.6]} intensity={6.5} color="#6ea8fe" angle={0.8} penumbra={0.65} />
        <pointLight position={[1.4, 1.8, -2.2]} intensity={2.0} color="#6ea8fe" distance={8} decay={1.6} />
        <pointLight position={[-1.4, 1.2, -2.2]} intensity={1.35} color="#ffb77a" distance={5.5} decay={1.6} />

        {/* Floor + rug */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[8.5, 9]} />
          <meshStandardMaterial color="#2a2422" roughness={0.85} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -0.4]} receiveShadow>
          <planeGeometry args={[3.6, 3.2]} />
          <meshStandardMaterial color="#3b2c32" roughness={0.95} />
        </mesh>

        {/* Back wall, side walls, ceiling */}
        <mesh position={[0, 2.0, -3.6]} receiveShadow>
          <boxGeometry args={[8.5, 4.2, 0.2]} />
          <meshStandardMaterial color="#272f42" roughness={0.88} />
        </mesh>
        <mesh position={[-3.9, 2.0, 0.5]}>
          <boxGeometry args={[0.2, 4.2, 9]} />
          <meshStandardMaterial color="#181d29" roughness={0.9} />
        </mesh>
        <mesh position={[3.9, 2.0, 0.5]}>
          <boxGeometry args={[0.2, 4.2, 9]} />
          <meshStandardMaterial color="#181d29" roughness={0.9} />
        </mesh>
        <mesh position={[0, 4.05, 0.5]}>
          <boxGeometry args={[8.5, 0.2, 9]} />
          <meshStandardMaterial color="#12151f" roughness={0.95} />
        </mesh>

        {/* Moonlit window on left back wall */}
        <mesh position={[-1.9, 2.1, -3.48]}>
          <boxGeometry args={[1.5, 1.7, 0.06]} />
          <meshStandardMaterial color="#0b1528" emissive="#274c77" emissiveIntensity={0.85} />
        </mesh>
        {[-0.4, 0, 0.4].map((dy, idx) => (
          <mesh key={idx} position={[-1.9, 2.1 + dy, -3.44]}>
            <boxGeometry args={[1.55, 0.04, 0.04]} />
            <meshStandardMaterial color="#0c0f17" />
          </mesh>
        ))}

        {/* Bed + pillow + headboard + blanket */}
        <mesh position={[-2.15, 0.32, -2.05]} castShadow receiveShadow>
          <boxGeometry args={[1.7, 0.55, 2.3]} />
          <meshStandardMaterial color="#2b374f" roughness={0.9} />
        </mesh>
        <mesh position={[-2.15, 0.78, -3.15]}>
          <boxGeometry args={[1.74, 0.95, 0.12]} />
          <meshStandardMaterial color="#2e2420" roughness={0.85} />
        </mesh>
        <mesh position={[-2.15, 0.65, -2.75]}>
          <boxGeometry args={[1.1, 0.16, 0.45]} />
          <meshStandardMaterial color="#8f98ab" roughness={0.9} />
        </mesh>

        {/* Nightstand + glowing red digital clock */}
        <mesh position={[-0.9, 0.3, -2.85]}>
          <boxGeometry args={[0.55, 0.6, 0.55]} />
          <meshStandardMaterial color="#2b211e" />
        </mesh>
        <mesh position={[-0.9, 0.65, -2.85]}>
          <boxGeometry args={[0.2, 0.1, 0.12]} />
          <meshStandardMaterial color="#1a0505" emissive="#e63946" emissiveIntensity={1.2 * clockPulse} />
        </mesh>

        {/* Tall fogged standing mirror on back-right with ghostly handprint */}
        <mesh position={[1.25, 1.3, -3.25]}>
          <boxGeometry args={[1.05, 2.25, 0.1]} />
          <meshStandardMaterial color="#1d1817" roughness={0.8} />
        </mesh>
        <mesh position={[1.25, 1.3, -3.18]}>
          <planeGeometry args={[0.88, 2.05]} />
          <meshStandardMaterial color="#3c4f65" emissive="#182636" emissiveIntensity={0.45} roughness={0.28} metalness={0.45} />
        </mesh>
        {/* Subtle ghostly palm + fingers smear on fogged mirror (materializes as tension builds) */}
        {(() => {
          const printOp = Math.min(0.42, Math.max(0.08, (frame - 420) / 150));
          return (
            <>
              <mesh position={[1.18, 1.48, -3.17]}>
                <circleGeometry args={[0.075, 12]} />
                <meshBasicMaterial color="#b8d6ff" transparent opacity={printOp} />
              </mesh>
              {[-0.055, -0.028, 0, 0.028, 0.058].map((dx, i) => (
                <mesh key={`fp-${i}`} position={[1.18 + dx, 1.59 - Math.abs(dx) * 0.45, -3.17]}>
                  <boxGeometry args={[0.018, 0.09, 0.005]} />
                  <meshBasicMaterial color="#cfe3ff" transparent opacity={printOp * 1.05} />
                </mesh>
              ))}
            </>
          );
        })()}

        {/* Desk + glowing monitor */}
        <mesh position={[2.45, 0.45, -1.9]}>
          <boxGeometry args={[1.3, 0.9, 0.75]} />
          <meshStandardMaterial color="#332724" />
        </mesh>
        <mesh position={[2.45, 1.16, -2.05]}>
          <boxGeometry args={[0.72, 0.44, 0.05]} />
          <meshStandardMaterial color="#0e141f" emissive="#38a3ff" emissiveIntensity={0.9 * (0.4 + 0.6 * p)} />
        </mesh>

        {/* Ajar dark bedroom door frame on back-center */}
        <mesh position={[0.1, 1.25, -3.47]}>
          <boxGeometry args={[1.05, 2.5, 0.08]} />
          <meshStandardMaterial color="#040508" />
        </mesh>
        <mesh position={[-0.36, 1.25, -3.22]} rotation={[0, 0.45, 0]}>
          <boxGeometry args={[0.92, 2.44, 0.06]} />
          <meshStandardMaterial color="#2a2220" />
        </mesh>
      </group>
    );
  }

  if (env === "hallway") {
    const fl1 = horrorFlicker(frame, 1);
    const fl2 = horrorFlicker(frame, 4);
    const p = Math.max(0.35, Math.min(1, power));
    return (
      <group>
        <ambientLight intensity={0.34} color="#9bb4d8" />
        <Spot position={[0, 3.25, -0.6]} target={[0, 1.1, -0.5]} intensity={7.0 * fl1 * p} color="#cfe8ff" castShadow angle={0.85} penumbra={0.55} />
        <Spot position={[0, 3.25, -4.2]} target={[0, 1.2, -5.2]} intensity={6.5 * fl2} color="#b7d5ff" angle={0.85} penumbra={0.6} />
        <pointLight position={[0, 2.3, -2.5]} intensity={2.8 * fl1} color="#9bc2f0" distance={8} decay={1.3} />
        <pointLight position={[0, 2.1, -4.8]} intensity={2.2 * fl2} color="#ff595e" distance={6} decay={1.5} />

        {/* Floor + dark runner rug */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[3.0, 15]} />
          <meshStandardMaterial color="#252b36" roughness={0.72} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -1.0]} receiveShadow>
          <planeGeometry args={[1.15, 11.5]} />
          <meshStandardMaterial color="#521d26" roughness={0.92} />
        </mesh>

        {/* Ceiling */}
        <mesh position={[0, 3.65, 0]}>
          <boxGeometry args={[3.1, 0.2, 15]} />
          <meshStandardMaterial color="#161a23" roughness={0.9} />
        </mesh>

        {/* Flickering fluorescent ceiling fixtures */}
        <mesh position={[0, 3.5, -0.6]}>
          <boxGeometry args={[0.85, 0.07, 0.26]} />
          <meshStandardMaterial color="#dceeff" emissive="#bfe3ff" emissiveIntensity={1.6 * fl1} />
        </mesh>
        <mesh position={[0, 3.5, -4.2]}>
          <boxGeometry args={[0.85, 0.07, 0.26]} />
          <meshStandardMaterial color="#dceeff" emissive="#bfe3ff" emissiveIntensity={1.4 * fl2} />
        </mesh>

        {/* Narrower left & right walls so corridor framing reads clearly in 9:16 */}
        <mesh position={[-1.45, 1.8, 0]}>
          <boxGeometry args={[0.2, 3.7, 15]} />
          <meshStandardMaterial color="#343d4f" roughness={0.85} />
        </mesh>
        <mesh position={[1.45, 1.8, 0]}>
          <boxGeometry args={[0.2, 3.7, 15]} />
          <meshStandardMaterial color="#343d4f" roughness={0.85} />
        </mesh>
        <mesh position={[-1.34, 0.1, 0]}>
          <boxGeometry args={[0.04, 0.2, 15]} />
          <meshStandardMaterial color="#151921" />
        </mesh>
        <mesh position={[1.34, 0.1, 0]}>
          <boxGeometry args={[0.04, 0.2, 15]} />
          <meshStandardMaterial color="#151921" />
        </mesh>

        {/* Crooked picture frames with inner mats along the corridor */}
        {[-1.5, -3.4, -5.0].map((zPos, i) => (
          <group key={`l-${i}`} position={[-1.33, 1.65, zPos]} rotation={[i % 2 === 0 ? 0.09 : -0.11, 0, 0]}>
            <mesh>
              <boxGeometry args={[0.04, 0.58, 0.44]} />
              <meshStandardMaterial color="#121318" />
            </mesh>
            <mesh position={[0.025, 0, 0]}>
              <boxGeometry args={[0.01, 0.44, 0.32]} />
              <meshStandardMaterial color="#586278" roughness={0.9} />
            </mesh>
          </group>
        ))}
        {[-2.2, -4.1].map((zPos, i) => (
          <group key={`r-${i}`} position={[1.33, 1.62, zPos]} rotation={[i === 0 ? -0.12 : 0.07, 0, 0]}>
            <mesh>
              <boxGeometry args={[0.04, 0.54, 0.42]} />
              <meshStandardMaterial color="#121318" />
            </mesh>
            <mesh position={[-0.025, 0, 0]}>
              <boxGeometry args={[0.01, 0.4, 0.3]} />
              <meshStandardMaterial color="#586278" roughness={0.9} />
            </mesh>
          </group>
        ))}

        {/* End wall & closed door with faint red-amber crack underneath */}
        <mesh position={[0, 1.8, -6.2]}>
          <boxGeometry args={[3.1, 3.7, 0.25]} />
          <meshStandardMaterial color="#232934" />
        </mesh>
        <mesh position={[0, 1.25, -6.05]}>
          <boxGeometry args={[1.05, 2.5, 0.08]} />
          <meshStandardMaterial color="#36241d" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.03, -6.02]}>
          <boxGeometry args={[1.0, 0.04, 0.06]} />
          <meshStandardMaterial color="#ff595e" emissive="#ff3b47" emissiveIntensity={1.6 * fl2} />
        </mesh>
      </group>
    );
  }

  if (env === "street") {
    const lampFlicker = horrorFlicker(frame, 9);
    return (
      <group>
        <ambientLight intensity={0.34} color="#7e9bc9" />
        <Spot position={[1.25, 4.1, -2.5]} target={[0, 0.8, -0.5]} intensity={10.5 * lampFlicker} color="#ffd180" castShadow angle={0.78} penumbra={0.6} />
        {/* Moonlight wash on apartment building across the street so facade & roofline read clearly */}
        <pointLight position={[0, 4.4, -5.2]} intensity={5.2} color="#6b8ec2" distance={14} decay={1.2} />
        {/* Low sodium curb bounce so sprinting legs read against wet asphalt */}
        <pointLight position={[0.7, 0.75, 1.3]} intensity={1.45 * lampFlicker} color="#ffcf87" distance={5} decay={1.5} />

        {/* Wet dark asphalt road + faint dashed center line */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[16, 26]} />
          <meshStandardMaterial color="#1b202b" roughness={0.25} metalness={0.38} />
        </mesh>
        {[-4.5, -2.5, -0.5, 1.5].map((zPos, i) => (
          <mesh key={`line-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, zPos]}>
            <planeGeometry args={[0.1, 1.0]} />
            <meshStandardMaterial color="#8f7832" roughness={0.8} />
          </mesh>
        ))}

        {/* Sidewalk curbs left & right */}
        <mesh position={[-3.2, 0.08, -2]}>
          <boxGeometry args={[2.0, 0.16, 26]} />
          <meshStandardMaterial color="#2a303d" roughness={0.85} />
        </mesh>
        <mesh position={[3.2, 0.08, -2]}>
          <boxGeometry args={[2.0, 0.16, 26]} />
          <meshStandardMaterial color="#2a303d" roughness={0.85} />
        </mesh>

        {/* Apartment building across the street with roofline + dark window grid + 1 lit 3rd-floor window */}
        <mesh position={[0, 2.7, -9.2]}>
          <boxGeometry args={[9.0, 5.6, 1.8]} />
          <meshStandardMaterial color="#252f44" roughness={0.88} />
        </mesh>
        <mesh position={[0, 5.55, -8.35]}>
          <boxGeometry args={[9.2, 0.24, 0.35]} />
          <meshStandardMaterial color="#151c2b" />
        </mesh>
        {/* Dark unlit apartment windows */}
        {[-1.5, 0, 1.5].map((wx, xi) =>
          [1.6, 3.2, 4.5].map((wy, yi) => {
            if (xi === 0 && yi === 1) return null;
            return (
              <mesh key={`win-${xi}-${yi}`} position={[wx, wy, -8.28]}>
                <boxGeometry args={[0.72, 0.92, 0.05]} />
                <meshStandardMaterial color="#0c121e" roughness={0.3} metalness={0.4} />
              </mesh>
            );
          }),
        )}
        {/* Eerily lit third-floor apartment window + mullions + silhouette figure */}
        <mesh position={[-0.95, 3.35, -8.26]}>
          <boxGeometry args={[0.85, 1.05, 0.06]} />
          <meshStandardMaterial color="#f4c95d" emissive="#e9a825" emissiveIntensity={0.72} />
        </mesh>
        <mesh position={[-0.95, 3.35, -8.21]}>
          <boxGeometry args={[0.87, 0.04, 0.04]} />
          <meshStandardMaterial color="#141820" />
        </mesh>
        <mesh position={[-0.95, 3.2, -8.2]}>
          <boxGeometry args={[0.24, 0.68, 0.05]} />
          <meshStandardMaterial color="#080a0f" />
        </mesh>

        {/* Sodium lamppost visible inside 9:16 portrait frame */}
        <mesh position={[1.25, 2.05, -2.5]}>
          <cylinderGeometry args={[0.05, 0.075, 4.1, 8]} />
          <meshStandardMaterial color="#2a2f38" metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[1.25, 4.1, -2.5]}>
          <sphereGeometry args={[0.17, 12, 12]} />
          <meshStandardMaterial color="#ffe0a3" emissive="#ffc46b" emissiveIntensity={1.9 * lampFlicker} />
        </mesh>

        {rain && <RainParticles />}
      </group>
    );
  }

  if (env === "neighborhood") {
    return (
      <group>
        <ambientLight intensity={0.28} color="#9fb3cc" />
        <Spot position={[4, 7, 4]} target={[0, 1, 0]} intensity={7} color="#ffe4b5" castShadow />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[24, 24]} />
          <meshStandardMaterial color="#24272c" roughness={0.85} />
        </mesh>
        {[-5, -2.5, 3.2, 6].map((x, i) => (
          <mesh key={i} position={[x, 1.8 + (i % 2) * 0.6, -6.5]}>
            <boxGeometry args={[2.2, 3.6 + (i % 2) * 1.2, 3]} />
            <meshStandardMaterial color={i % 2 === 0 ? "#4a3f35" : "#384654"} />
          </mesh>
        ))}
      </group>
    );
  }

  if (env === "gas_station") {
    const fl = horrorFlicker(frame, 14);
    return (
      <group>
        <ambientLight intensity={0.28} color="#a4c2e5" />
        <Spot position={[0, 3.8, 0.5]} target={[0, 0.9, -0.8]} intensity={8.5 * (0.78 + 0.22 * fl)} color="#dff5ff" castShadow angle={0.8} penumbra={0.5} />
        <pointLight position={[-0.9, 1.5, -2.0]} intensity={1.8} color="#2ec4b6" distance={4.5} decay={1.6} />

        {/* Wet concrete forecourt */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[20, 20]} />
          <meshStandardMaterial color="#1a1f27" roughness={0.28} metalness={0.32} />
        </mesh>

        {/* Canopy visible inside top of 9:16 portrait frame + glowing red neon fascia */}
        <mesh position={[0, 3.65, -2.2]}>
          <boxGeometry args={[7.2, 0.36, 4.8]} />
          <meshStandardMaterial color="#7d0913" emissive="#220205" roughness={0.6} />
        </mesh>
        <mesh position={[0, 3.65, 0.22]}>
          <boxGeometry args={[7.22, 0.12, 0.06]} />
          <meshStandardMaterial color="#ff4d5a" emissive="#e63946" emissiveIntensity={1.45 * fl} />
        </mesh>
        <mesh position={[0, 3.44, -1.6]}>
          <boxGeometry args={[1.6, 0.05, 0.24]} />
          <meshStandardMaterial color="#e0f7ff" emissive="#bdeeff" emissiveIntensity={1.6 * fl} />
        </mesh>

        {/* Canopy support pillar framed visibly behind right shoulder */}
        <mesh position={[1.15, 1.8, -3.5]}>
          <boxGeometry args={[0.26, 3.6, 0.26]} />
          <meshStandardMaterial color="#2c323d" metalness={0.4} roughness={0.5} />
        </mesh>
        <mesh position={[-1.4, 1.8, -3.5]}>
          <boxGeometry args={[0.26, 3.6, 0.26]} />
          <meshStandardMaterial color="#2c323d" metalness={0.4} roughness={0.5} />
        </mesh>

        {/* Fuel pumps framed in mid-ground inside 9:16 portrait */}
        <mesh position={[-0.95, 0.07, -2.35]}>
          <boxGeometry args={[0.95, 0.14, 0.85]} />
          <meshStandardMaterial color="#2f3540" roughness={0.8} />
        </mesh>
        <group position={[-0.95, 0, -2.35]}>
          <mesh position={[0, 0.9, 0]} castShadow>
            <boxGeometry args={[0.62, 1.65, 0.48]} />
            <meshStandardMaterial color="#b51422" roughness={0.55} />
          </mesh>
          <mesh position={[0, 1.32, 0.25]}>
            <boxGeometry args={[0.38, 0.24, 0.03]} />
            <meshStandardMaterial color="#0b1f1a" emissive="#2ec4b6" emissiveIntensity={1.3} />
          </mesh>
        </group>

        {/* Dark convenience store storefront in back (no giant flat slab) */}
        <mesh position={[0, 1.65, -6.4]}>
          <boxGeometry args={[7.2, 3.3, 0.4]} />
          <meshStandardMaterial color="#141820" />
        </mesh>
        {/* Framed glass panes + red OPEN bar */}
        {[-0.95, 0, 0.95].map((wx, i) => (
          <mesh key={`gs-win-${i}`} position={[wx, 1.45, -6.18]}>
            <boxGeometry args={[0.82, 1.75, 0.05]} />
            <meshStandardMaterial color="#182b38" emissive="#21465c" emissiveIntensity={0.35} roughness={0.25} />
          </mesh>
        ))}
        <mesh position={[0.95, 2.55, -6.15]}>
          <boxGeometry args={[0.52, 0.14, 0.04]} />
          <meshStandardMaterial color="#ff595e" emissive="#e63946" emissiveIntensity={1.5 * fl} />
        </mesh>

        {rain && <RainParticles />}
      </group>
    );
  }

  // Stadium (default): pitch, goal, net, ball, instanced crowd, floodlights
  const p = Math.max(0, Math.min(1, power));
  return (
    <group>
      <ambientLight intensity={0.2 + 0.35 * p} color="#cfe0ff" />
      <Spot position={[-6, 10, 4]} target={[0, 1, -2]} intensity={14 * p} color="#ffffff" castShadow />
      <Spot position={[6, 10, 4]} target={[0, 1, -2]} intensity={14 * p} color="#e6f2ff" />
      {/* Pitch */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#1f5e2e" roughness={0.9} />
      </mesh>
      {/* Goal frame */}
      <mesh position={[0, 2.4, -7.5]}>
        <boxGeometry args={[5.4, 0.12, 0.12]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[-2.7, 1.2, -7.5]}>
        <boxGeometry args={[0.12, 2.4, 0.12]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[2.7, 1.2, -7.5]}>
        <boxGeometry args={[0.12, 2.4, 0.12]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {/* Net */}
      <mesh position={[0, 1.2, -8.3]}>
        <boxGeometry args={[5.3, 2.3, 1.5]} />
        <meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.35} />
      </mesh>
      {/* Ball */}
      <mesh position={[0.4, 0.14, 1.2]} castShadow>
        <sphereGeometry args={[0.14, 16, 16]} />
        <meshStandardMaterial color="#f8f9fa" roughness={0.4} />
      </mesh>
      <InstancedCrowd />
      {rain && <RainParticles />}
    </group>
  );
};
