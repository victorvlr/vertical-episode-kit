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

const RainParticles: React.FC<{ count?: number }> = ({ count = 240 }) => {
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
        const y = ((y0 - frame * 0.28) % 8 + 8) % 8;
        return (
          <mesh key={idx} position={[x, y, z]}>
            <boxGeometry args={[0.012, 0.22, 0.012]} />
            <meshBasicMaterial color="#9ec5fe" transparent opacity={0.45} />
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
    return (
      <group>
        <ambientLight intensity={0.18 + 0.35 * p} color="#d8e2ff" />
        <Spot position={[0, 3.2, 1.5]} target={[0, 1, 0]} intensity={5 * p} color="#ffe8c2" castShadow />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[8, 8]} />
          <meshStandardMaterial color="#2b2623" roughness={0.85} />
        </mesh>
        <mesh position={[0, 2, -3.5]}>
          <boxGeometry args={[8, 4, 0.2]} />
          <meshStandardMaterial color="#242938" roughness={0.9} />
        </mesh>
        {/* Bed */}
        <mesh position={[-1.8, 0.35, -2.0]} castShadow receiveShadow>
          <boxGeometry args={[1.6, 0.7, 2.2]} />
          <meshStandardMaterial color="#3c4c6b" />
        </mesh>
        {/* Desk + monitor */}
        <mesh position={[1.8, 0.45, -2.6]}>
          <boxGeometry args={[1.4, 0.9, 0.7]} />
          <meshStandardMaterial color="#3b2f2f" />
        </mesh>
        <mesh position={[1.8, 1.15, -2.75]}>
          <boxGeometry args={[0.7, 0.42, 0.05]} />
          <meshStandardMaterial color="#111" emissive="#2a9df4" emissiveIntensity={0.6 * p} />
        </mesh>
      </group>
    );
  }

  if (env === "hallway") {
    const flicker = frame % 19 === 0 || frame % 37 === 0 ? 0.15 : 1.0;
    return (
      <group>
        <ambientLight intensity={0.15} color="#a9b7d0" />
        <Spot position={[0, 3.1, -1]} target={[0, 0.8, -1]} intensity={6 * flicker} color="#d9f0ff" castShadow />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[3.4, 14]} />
          <meshStandardMaterial color="#1c2026" roughness={0.7} />
        </mesh>
        <mesh position={[-1.7, 1.8, 0]}>
          <boxGeometry args={[0.2, 3.6, 14]} />
          <meshStandardMaterial color="#282f38" />
        </mesh>
        <mesh position={[1.7, 1.8, 0]}>
          <boxGeometry args={[0.2, 3.6, 14]} />
          <meshStandardMaterial color="#282f38" />
        </mesh>
      </group>
    );
  }

  if (env === "street") {
    return (
      <group>
        <ambientLight intensity={0.14} color="#6c84a8" />
        <Spot position={[2.2, 5.2, -1]} target={[0, 0.5, 0]} intensity={9} color="#ffd180" castShadow />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[14, 24]} />
          <meshStandardMaterial color="#181b20" roughness={0.45} metalness={0.2} />
        </mesh>
        {/* Single lit lamppost */}
        <mesh position={[2.2, 2.6, -1]}>
          <cylinderGeometry args={[0.06, 0.08, 5.2, 8]} />
          <meshStandardMaterial color="#2a2e35" />
        </mesh>
        <mesh position={[2.2, 5.2, -1]}>
          <sphereGeometry args={[0.18, 12, 12]} />
          <meshBasicMaterial color="#ffe0a3" />
        </mesh>
        {rain && <RainParticles />}
      </group>
    );
  }

  if (env === "neighborhood") {
    return (
      <group>
        <ambientLight intensity={0.3} color="#9fb3cc" />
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
    return (
      <group>
        <ambientLight intensity={0.22} color="#b8d0eb" />
        <Spot position={[0, 4.4, 0.5]} target={[0, 0.5, 0]} intensity={8} color="#e0f7ff" castShadow />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[18, 18]} />
          <meshStandardMaterial color="#1d2126" roughness={0.6} />
        </mesh>
        {/* Canopy */}
        <mesh position={[0, 4.6, -1.5]}>
          <boxGeometry args={[8, 0.35, 5]} />
          <meshStandardMaterial color="#c1121f" emissive="#400408" />
        </mesh>
        {/* Fuel pump */}
        <mesh position={[-1.6, 0.85, -1.5]}>
          <boxGeometry args={[0.7, 1.7, 0.55]} />
          <meshStandardMaterial color="#e63946" />
        </mesh>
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
