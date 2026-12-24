import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import { LayerType, Status, SystemCondition } from '../../types';
import { STATUS_COLORS } from '../../i18n/translations';
import { useApp } from '../../context/AppContext';

export const PART_CAMERA_TARGETS: Record<string, { pos: [number, number, number]; target: [number, number, number] }> = {
  brake_front_left: { pos: [2.75, 0.85, 2.35], target: [0.85, 0.4, 1.38] },
  brake_front_right: { pos: [-2.75, 0.85, 2.35], target: [-0.85, 0.4, 1.38] },
  brake_rear_left: { pos: [2.75, 0.85, -2.3], target: [0.85, 0.4, -1.35] },
  brake_rear_right: { pos: [-2.75, 0.85, -2.3], target: [-0.85, 0.4, -1.35] },
  tire_front_left: { pos: [2.95, 0.95, 2.45], target: [0.92, 0.4, 1.38] },
  tire_front_right: { pos: [-2.95, 0.95, 2.45], target: [-0.92, 0.4, 1.38] },
  tire_rear_left: { pos: [2.95, 0.95, -2.45], target: [0.92, 0.4, -1.35] },
  tire_rear_right: { pos: [-2.95, 0.95, -2.45], target: [-0.92, 0.4, -1.35] },
  engine_bay: { pos: [2.35, 1.75, 2.75], target: [0, 0.68, 1.42] },
  transmission: { pos: [2.45, 0.65, 0.85], target: [0, 0.44, 0.35] },
  battery: { pos: [-1.85, 1.85, 2.65], target: [-0.52, 0.72, 1.6] },
  suspension_front: { pos: [2.6, 1.05, 2.15], target: [0.68, 0.62, 1.38] },
  suspension_rear: { pos: [2.6, 1.05, -2.15], target: [0.68, 0.62, -1.35] },
  steering: { pos: [1.55, 1.85, 0.95], target: [0.35, 0.88, 0.55] },
  lights_front: { pos: [1.65, 0.98, 3.55], target: [0, 0.7, 2.12] },
  lights_rear: { pos: [1.65, 1.08, -3.55], target: [0, 0.78, -2.1] },
  electronics_abs: { pos: [1.95, 1.7, 2.1], target: [0.42, 0.68, 1.02] },
};

/**
 * Generates a sculpted, tapered lofted CAD car shell geometry with realistic
 * hood, greenhouse tumblehome, fastback roofline, and bumper curvature.
 */
function buildSculptedCarShell(): {
  shellGeo: THREE.BufferGeometry;
  wireGeo: THREE.BufferGeometry;
  cabinGeo: THREE.BufferGeometry;
  cabinWireGeo: THREE.BufferGeometry;
  contourLines: [number, number, number][][];
} {
  // Longitudinal stations from rear (-2.16) to front (+2.20)
  // [z, halfWidth, bottomY, beltY, roofY, roofHalfWidth]
  const stations: [number, number, number, number, number, number][] = [
    [-2.16, 0.66, 0.34, 0.76, 0.78, 0.56], // rear bumper tip
    [-2.04, 0.83, 0.32, 0.90, 0.94, 0.72], // rear decklid edge
    [-1.72, 0.90, 0.30, 0.94, 1.06, 0.74], // rear quarter
    [-1.35, 0.92, 0.30, 0.95, 1.24, 0.70], // C-pillar base / rear wheel
    [-0.92, 0.91, 0.29, 0.94, 1.41, 0.66], // C-pillar top
    [-0.30, 0.91, 0.29, 0.93, 1.46, 0.65], // B-pillar / roof peak
    [0.35, 0.90, 0.29, 0.92, 1.41, 0.66],  // A-pillar top
    [0.88, 0.90, 0.29, 0.91, 1.04, 0.76],  // cowl / windshield base
    [1.38, 0.91, 0.30, 0.88, 0.90, 0.78],  // front fender / wheel
    [1.82, 0.86, 0.30, 0.81, 0.83, 0.72],  // hood slope
    [2.08, 0.75, 0.31, 0.72, 0.74, 0.60],  // grille top
    [2.20, 0.58, 0.34, 0.58, 0.60, 0.48],  // front bumper nose
  ];

  // Cross-section profile points around each station (normalized 0..11 loop)
  // Symmetric loop: bottom-center -> right rocker -> right belt -> right roof -> roof-center -> left roof -> left belt -> left rocker -> bottom-center
  const ringCount = 13;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < stations.length; s++) {
    const [z, hw, by, bty, ry, rhw] = stations[s];
    const pts: [number, number, number][] = [
      [0, by, z],                          // 0 bottom center
      [hw * 0.86, by + 0.02, z],           // 1 right sill
      [hw, by + 0.22, z],                  // 2 right lower door
      [hw * 0.98, bty, z],                 // 3 right beltline
      [rhw + (hw - rhw) * 0.45, bty + (ry - bty) * 0.52, z], // 4 right pillar mid
      [rhw, ry - 0.02, z],                 // 5 right roof rail
      [0, ry + 0.025, z],                  // 6 roof crown
      [-rhw, ry - 0.02, z],                // 7 left roof rail
      [-(rhw + (hw - rhw) * 0.45), bty + (ry - bty) * 0.52, z], // 8 left pillar mid
      [-hw * 0.98, bty, z],                // 9 left beltline
      [-hw, by + 0.22, z],                 // 10 left lower door
      [-hw * 0.86, by + 0.02, z],          // 11 left sill
      [0, by, z],                          // 12 close loop
    ];
    for (const p of pts) positions.push(p[0], p[1], p[2]);
  }

  for (let s = 0; s < stations.length - 1; s++) {
    for (let r = 0; r < ringCount - 1; r++) {
      const a = s * ringCount + r;
      const b = (s + 1) * ringCount + r;
      const c = (s + 1) * ringCount + (r + 1);
      const d = s * ringCount + (r + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shellGeo.setIndex(indices);
  shellGeo.computeVertexNormals();

  // Clean wireframe edges for CAD aesthetic
  const wireGeo = new THREE.WireframeGeometry(shellGeo);

  // Greenhouse glass volume (stations 3..7)
  const cabinPts: number[] = [];
  const cabinIdx: number[] = [];
  const cabSlice = stations.slice(3, 8);
  const cabRing = 7;
  for (let s = 0; s < cabSlice.length; s++) {
    const [z, hw, , bty, ry, rhw] = cabSlice[s];
    const pts: [number, number, number][] = [
      [hw * 0.92, bty + 0.02, z],
      [rhw * 0.96, ry - 0.03, z],
      [0, ry + 0.015, z],
      [-rhw * 0.96, ry - 0.03, z],
      [-hw * 0.92, bty + 0.02, z],
      [-hw * 0.65, bty, z],
      [hw * 0.65, bty, z],
    ];
    for (const p of pts) cabinPts.push(p[0], p[1], p[2]);
  }
  for (let s = 0; s < cabSlice.length - 1; s++) {
    for (let r = 0; r < cabRing - 1; r++) {
      const a = s * cabRing + r;
      const b = (s + 1) * cabRing + r;
      const c = (s + 1) * cabRing + (r + 1);
      const d = s * cabRing + (r + 1);
      cabinIdx.push(a, b, d, b, c, d);
    }
  }
  const cabinGeo = new THREE.BufferGeometry();
  cabinGeo.setAttribute('position', new THREE.Float32BufferAttribute(cabinPts, 3));
  cabinGeo.setIndex(cabinIdx);
  cabinGeo.computeVertexNormals();
  const cabinWireGeo = new THREE.EdgesGeometry(cabinGeo, 15);

  // Crisp character contour lines (beltline, roof rails, spine, door shutlines)
  const contourLines: [number, number, number][][] = [];
  for (const ringIdx of [3, 5, 6, 7, 9]) {
    const line: [number, number, number][] = [];
    for (let s = 0; s < stations.length; s++) {
      const base = (s * ringCount + ringIdx) * 3;
      line.push([positions[base], positions[base + 1], positions[base + 2]]);
    }
    contourLines.push(line);
  }

  return { shellGeo, wireGeo, cabinGeo, cabinWireGeo, contourLines };
}

interface WireframeCarProps {
  conditions: SystemCondition[];
  selectedPartId: string | null;
  onSelectPart: (partId: string) => void;
  xray: boolean;
  showOnlyProblems: boolean;
  activeLayer: LayerType;
  isDark: boolean;
}

export const WireframeCar: React.FC<WireframeCarProps> = ({
  conditions,
  selectedPartId,
  onSelectPart,
  xray,
  showOnlyProblems,
  activeLayer,
  isDark,
}) => {
  const { lang, t } = useApp();
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const pulseRefs = useRef<Record<string, THREE.MeshStandardMaterial | null>>({});
  const ringRefs = useRef<Record<string, THREE.Mesh | null>>({});

  const condByPart = useMemo(() => {
    const m = new Map<string, SystemCondition>();
    for (const c of conditions) m.set(c.part_id, c);
    return m;
  }, [conditions]);

  const { shellGeo, wireGeo, cabinGeo, cabinWireGeo, contourLines } = useMemo(
    () => buildSculptedCarShell(),
    []
  );

  // Coil spring helix geometry for suspension
  const springGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const turns = 5;
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const tt = i / steps;
      const angle = tt * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(angle) * 0.065, tt * 0.34, Math.sin(angle) * 0.065));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 52, 0.013, 8, false);
  }, []);

  // Smooth breathing pulse on Poor (Red) parts & selection glow
  useFrame(({ clock }) => {
    const elapsed = clock.getElapsedTime();
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.2);

    for (const c of conditions) {
      const mat = pulseRefs.current[c.part_id];
      const ring = ringRefs.current[c.part_id];
      if (mat) {
        const isSelected = selectedPartId === c.part_id;
        const isHovered = hoveredPart === c.part_id;
        if (c.status === 'Poor') {
          mat.emissiveIntensity = isSelected ? 1.85 : isHovered ? 1.55 : 0.8 + pulse * 0.9;
        } else if (isSelected) {
          mat.emissiveIntensity = 1.15 + pulse * 0.35;
        } else if (isHovered) {
          mat.emissiveIntensity = 0.7;
        } else if (c.status === 'Moderate') {
          mat.emissiveIntensity = 0.45 + pulse * 0.16;
        } else {
          mat.emissiveIntensity = 0.15;
        }
      }
      if (ring) {
        const scale = 1 + pulse * 0.32;
        ring.scale.set(scale, scale, scale);
        const rMat = ring.material as THREE.MeshBasicMaterial;
        rMat.opacity = 0.25 + (1 - pulse) * 0.55;
      }
    }
  });

  function getVisual(partId: string) {
    const c = condByPart.get(partId);
    const status: Status = c?.status || 'No data';
    const baseColor = STATUS_COLORS[status];
    const inLayer = activeLayer === 'All' || c?.layer === activeLayer;
    const isProblem = status === 'Poor' || status === 'Moderate';
    const isSelected = selectedPartId === partId;
    const isHovered = hoveredPart === partId;

    let dimmed = false;
    if (!inLayer && !isSelected) dimmed = true;
    if (showOnlyProblems && !isProblem && !isSelected) dimmed = true;

    const opacity = dimmed
      ? 0.1
      : status === 'Poor'
        ? 0.96
        : status === 'Moderate'
          ? 0.86
          : xray
            ? 0.62
            : 0.72;
    const color = dimmed ? (isDark ? '#334155' : '#94a3b8') : baseColor;
    const emissive = isSelected ? '#38bdf8' : dimmed ? '#000000' : baseColor;

    return { c, status, color, emissive, opacity, dimmed, isSelected, isHovered, isProblem };
  }

  function makeHandlers(partId: string) {
    return {
      onClick: (e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onSelectPart(partId);
      },
      onPointerOver: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHoveredPart(partId);
        document.body.style.cursor = 'pointer';
      },
      onPointerOut: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHoveredPart((prev) => (prev === partId ? null : prev));
        document.body.style.cursor = 'auto';
      },
    };
  }

  const wheelPositions: { side: 'left' | 'right'; axle: 'front' | 'rear'; x: number; z: number }[] = [
    { side: 'left', axle: 'front', x: 0.89, z: 1.38 },
    { side: 'right', axle: 'front', x: -0.89, z: 1.38 },
    { side: 'left', axle: 'rear', x: 0.89, z: -1.35 },
    { side: 'right', axle: 'rear', x: -0.89, z: -1.35 },
  ];

  const wireColor = isDark ? '#22d3ee' : '#32467c';
  const wireSecondary = isDark ? '#3b82f6' : '#566ca3';
  const bodyTint = isDark ? '#0e7490' : '#b7c7e8';

  const hoveredCond = hoveredPart ? condByPart.get(hoveredPart) : null;
  const hoveredAnchor = hoveredPart ? PART_CAMERA_TARGETS[hoveredPart]?.target : null;

  return (
    <group position={[0, 0, 0]}>
      {/* Chassis floor pan / undercarriage rails */}
      <mesh position={[0, 0.29, 0]} raycast={() => null}>
        <boxGeometry args={[1.42, 0.035, 3.65]} />
        <meshStandardMaterial
          color={isDark ? '#0f172a' : '#8ea2cb'}
          transparent
          opacity={xray ? 0.22 : 0.65}
          metalness={0.5}
          roughness={0.5}
        />
      </mesh>

      {/* Sculpted Tapered Translucent CAD Car Shell */}
      <mesh geometry={shellGeo} renderOrder={2} raycast={() => null}>
        <meshPhysicalMaterial
          color={bodyTint}
          transparent
          opacity={xray ? 0.08 : 0.36}
          roughness={0.14}
          metalness={0.3}
          clearcoat={0.7}
          depthWrite={!xray}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Precision CAD Wireframe Mesh */}
      <lineSegments geometry={wireGeo} renderOrder={3} raycast={() => null}>
        <lineBasicMaterial color={wireColor} transparent opacity={xray ? 0.34 : 0.24} />
      </lineSegments>

      {/* Primary Character Contour Lines */}
      {contourLines.map((pts, idx) => (
        <Line
          key={idx}
          points={pts}
          color={wireColor}
          lineWidth={1.3}
          transparent
          opacity={xray ? 0.65 : 0.5}
        />
      ))}

      {/* Greenhouse Glass & Pillar Edges */}
      <mesh geometry={cabinGeo} renderOrder={2} raycast={() => null}>
        <meshPhysicalMaterial
          color={wireSecondary}
          transparent
          opacity={xray ? 0.06 : 0.22}
          roughness={0.08}
          metalness={0.2}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <lineSegments geometry={cabinWireGeo} renderOrder={3} raycast={() => null}>
        <lineBasicMaterial color={wireSecondary} transparent opacity={xray ? 0.55 : 0.4} />
      </lineSegments>

      {/* Front Grille Slats & Side Mirrors (CAD silhouette details) */}
      <group raycast={() => null}>
        {[-0.04, 0, 0.04].map((gy, idx) => (
          <Line
            key={idx}
            points={[[-0.42, 0.52 + gy, 2.16], [0, 0.52 + gy, 2.21], [0.42, 0.52 + gy, 2.16]]}
            color={wireColor}
            lineWidth={1.2}
            transparent
            opacity={0.55}
          />
        ))}
        {[0.96, -0.96].map((mx, i) => (
          <mesh key={i} position={[mx, 0.96, 0.72]}>
            <boxGeometry args={[0.14, 0.07, 0.1]} />
            <meshStandardMaterial color={wireColor} transparent opacity={0.35} wireframe />
          </mesh>
        ))}
        {/* Wheel arch halo rings */}
        {[
          [0.9, 0.39, 1.38],
          [-0.9, 0.39, 1.38],
          [0.9, 0.39, -1.35],
          [-0.9, 0.39, -1.35],
        ].map(([wx, wy, wz], idx) => (
          <mesh key={idx} position={[wx, wy, wz]} rotation={[0, Math.PI / 2, 0]}>
            <ringGeometry args={[0.41, 0.43, 32, 1, 0, Math.PI]} />
            <meshBasicMaterial color={wireColor} transparent opacity={0.45} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>

      {/* Subtle interior seats silhouette */}
      {xray && (
        <group name="interior_seats">
          {[0.36, -0.36].map((sx, idx) => (
            <group key={idx} position={[sx, 0.64, 0.08]}>
              <mesh position={[0, 0, 0]} raycast={() => null}>
                <boxGeometry args={[0.4, 0.09, 0.42]} />
                <meshStandardMaterial color={isDark ? '#1e293b' : '#7b8eb8'} transparent opacity={0.2} />
              </mesh>
              <mesh position={[0, 0.27, -0.18]} rotation={[-0.22, 0, 0]} raycast={() => null}>
                <boxGeometry args={[0.38, 0.46, 0.07]} />
                <meshStandardMaterial color={isDark ? '#1e293b' : '#7b8eb8'} transparent opacity={0.2} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* === 4 WHEELS: TIRES + BRAKE DISCS & CALIPERS === */}
      {wheelPositions.map(({ side, axle, x, z }) => {
        const tireId = `tire_${axle}_${side}`;
        const brakeId = `brake_${axle}_${side}`;
        const tv = getVisual(tireId);
        const bv = getVisual(brakeId);
        const dir = side === 'left' ? 1 : -1;

        return (
          <group key={tireId} position={[x, 0.37, z]}>
            {/* TIRE */}
            <group name={tireId} {...makeHandlers(tireId)}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.36, 0.36, 0.22, 36, 1, true]} />
                <meshStandardMaterial
                  ref={(el) => { pulseRefs.current[tireId] = el; }}
                  color={tv.status === 'Good' ? (isDark ? '#1e293b' : '#334155') : tv.color}
                  emissive={tv.emissive}
                  emissiveIntensity={0.2}
                  transparent
                  opacity={tv.dimmed ? 0.12 : tv.status === 'Poor' ? 0.85 : xray ? 0.42 : 0.82}
                  roughness={0.6}
                  metalness={0.2}
                  side={THREE.DoubleSide}
                />
              </mesh>
              <mesh rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[0.305, 0.064, 14, 36]} />
                <meshStandardMaterial
                  color={tv.status === 'Good' ? (isDark ? '#334155' : '#475569') : tv.color}
                  emissive={tv.emissive}
                  emissiveIntensity={tv.status === 'Poor' ? 0.85 : 0.2}
                  transparent
                  opacity={tv.dimmed ? 0.12 : tv.status === 'Poor' ? 0.88 : xray ? 0.5 : 0.85}
                  roughness={0.55}
                />
              </mesh>
              {/* Multi-spoke alloy rim */}
              {[0, 1, 2, 3, 4, 5, 6].map((sp) => (
                <mesh key={sp} rotation={[sp * ((Math.PI * 2) / 7), 0, 0]} position={[dir * 0.075, 0, 0]}>
                  <boxGeometry args={[0.02, 0.44, 0.03]} />
                  <meshStandardMaterial
                    color={isDark ? '#cbd5e1' : '#64748b'}
                    transparent
                    opacity={tv.dimmed ? 0.1 : 0.65}
                    metalness={0.85}
                    roughness={0.2}
                  />
                </mesh>
              ))}
              {tv.status === 'Poor' && (
                <mesh
                  ref={(el) => { ringRefs.current[tireId] = el; }}
                  rotation={[0, Math.PI / 2, 0]}
                  position={[dir * 0.13, 0, 0]}
                  raycast={() => null}
                >
                  <ringGeometry args={[0.38, 0.42, 32]} />
                  <meshBasicMaterial color="#EF4444" transparent opacity={0.65} side={THREE.DoubleSide} />
                </mesh>
              )}
            </group>

            {/* BRAKE DISC + CALIPER */}
            <group name={brakeId} position={[-dir * 0.04, 0, 0]} {...makeHandlers(brakeId)}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.21, 0.21, 0.036, 32]} />
                <meshStandardMaterial
                  ref={(el) => { pulseRefs.current[brakeId] = el; }}
                  color={bv.status === 'Good' ? '#94a3b8' : bv.color}
                  emissive={bv.emissive}
                  emissiveIntensity={0.25}
                  transparent
                  opacity={bv.dimmed ? 0.12 : 0.9}
                  metalness={0.75}
                  roughness={0.25}
                />
              </mesh>
              <mesh position={[0, 0.1, axle === 'front' ? -0.14 : 0.14]}>
                <boxGeometry args={[0.085, 0.12, 0.1]} />
                <meshStandardMaterial
                  color={bv.color}
                  emissive={bv.emissive}
                  emissiveIntensity={bv.status === 'Poor' ? 1.25 : 0.35}
                  transparent
                  opacity={bv.opacity}
                  metalness={0.45}
                  roughness={0.3}
                />
              </mesh>
              {bv.status === 'Poor' && (
                <mesh
                  ref={(el) => { ringRefs.current[brakeId] = el; }}
                  rotation={[0, Math.PI / 2, 0]}
                  position={[dir * 0.02, 0, 0]}
                  raycast={() => null}
                >
                  <ringGeometry args={[0.23, 0.27, 28]} />
                  <meshBasicMaterial color="#EF4444" transparent opacity={0.75} side={THREE.DoubleSide} />
                </mesh>
              )}
            </group>
          </group>
        );
      })}

      {/* === ENGINE BAY === */}
      {(() => {
        const v = getVisual('engine_bay');
        return (
          <group name="engine_bay" position={[0, 0.6, 1.44]} {...makeHandlers('engine_bay')}>
            <mesh>
              <boxGeometry args={[0.64, 0.32, 0.56]} />
              <meshStandardMaterial
                ref={(el) => { pulseRefs.current['engine_bay'] = el; }}
                color={v.color}
                emissive={v.emissive}
                emissiveIntensity={0.3}
                transparent
                opacity={v.opacity}
                metalness={0.55}
                roughness={0.3}
              />
            </mesh>
            {[-0.18, -0.06, 0.06, 0.18].map((cx, i) => (
              <mesh key={i} position={[cx, 0.19, 0]}>
                <cylinderGeometry args={[0.048, 0.048, 0.08, 16]} />
                <meshStandardMaterial color={v.color} emissive={v.emissive} emissiveIntensity={0.45} transparent opacity={v.opacity} metalness={0.7} roughness={0.25} />
              </mesh>
            ))}
            <mesh position={[0, 0.01, 0.42]}>
              <boxGeometry args={[0.78, 0.26, 0.055]} />
              <meshStandardMaterial color={v.color} emissive={v.emissive} emissiveIntensity={0.22} transparent opacity={v.dimmed ? 0.1 : 0.58} metalness={0.6} roughness={0.35} />
            </mesh>
            {v.status === 'Poor' && (
              <mesh ref={(el) => { ringRefs.current['engine_bay'] = el; }} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.28, 0]} raycast={() => null}>
                <ringGeometry args={[0.38, 0.44, 32]} />
                <meshBasicMaterial color="#EF4444" transparent opacity={0.7} side={THREE.DoubleSide} />
              </mesh>
            )}
          </group>
        );
      })()}

      {/* === TRANSMISSION === */}
      {(() => {
        const v = getVisual('transmission');
        return (
          <group name="transmission" position={[0, 0.42, 0.42]} {...makeHandlers('transmission')}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.14, 0.18, 0.58, 18]} />
              <meshStandardMaterial
                ref={(el) => { pulseRefs.current['transmission'] = el; }}
                color={v.color}
                emissive={v.emissive}
                emissiveIntensity={0.2}
                transparent
                opacity={v.opacity}
                metalness={0.6}
                roughness={0.3}
              />
            </mesh>
            <mesh position={[0, -0.02, -0.92]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.036, 0.036, 1.5, 12]} />
              <meshStandardMaterial color={v.color} emissive={v.emissive} emissiveIntensity={0.18} transparent opacity={v.opacity} metalness={0.7} roughness={0.3} />
            </mesh>
            {v.status === 'Poor' && (
              <mesh ref={(el) => { ringRefs.current['transmission'] = el; }} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]} raycast={() => null}>
                <ringGeometry args={[0.24, 0.29, 24]} />
                <meshBasicMaterial color="#EF4444" transparent opacity={0.7} side={THREE.DoubleSide} />
              </mesh>
            )}
          </group>
        );
      })()}

      {/* === BATTERY === */}
      {(() => {
        const v = getVisual('battery');
        return (
          <group name="battery" position={[-0.52, 0.68, 1.62]} {...makeHandlers('battery')}>
            <mesh>
              <boxGeometry args={[0.22, 0.18, 0.28]} />
              <meshStandardMaterial
                ref={(el) => { pulseRefs.current['battery'] = el; }}
                color={v.color}
                emissive={v.emissive}
                emissiveIntensity={0.25}
                transparent
                opacity={v.opacity}
                roughness={0.35}
                metalness={0.3}
              />
            </mesh>
            {v.status === 'Poor' && (
              <mesh ref={(el) => { ringRefs.current['battery'] = el; }} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.16, 0]} raycast={() => null}>
                <ringGeometry args={[0.16, 0.21, 24]} />
                <meshBasicMaterial color="#EF4444" transparent opacity={0.7} side={THREE.DoubleSide} />
              </mesh>
            )}
          </group>
        );
      })()}

      {/* === SUSPENSION FRONT & REAR === */}
      {(['front', 'rear'] as const).map((axle) => {
        const partId = `suspension_${axle}`;
        const v = getVisual(partId);
        const z = axle === 'front' ? 1.38 : -1.35;
        return (
          <group key={partId} name={partId} {...makeHandlers(partId)}>
            {[0.66, -0.66].map((sx, idx) => (
              <group key={idx} position={[sx, 0.42, z]}>
                <mesh geometry={springGeo}>
                  <meshStandardMaterial
                    ref={idx === 0 ? (el) => { pulseRefs.current[partId] = el; } : undefined}
                    color={v.color}
                    emissive={v.emissive}
                    emissiveIntensity={0.25}
                    transparent
                    opacity={v.opacity}
                    metalness={0.65}
                    roughness={0.28}
                  />
                </mesh>
                <mesh position={[0, 0.17, 0]}>
                  <cylinderGeometry args={[0.024, 0.024, 0.4, 12]} />
                  <meshStandardMaterial color={v.color} emissive={v.emissive} emissiveIntensity={0.2} transparent opacity={v.opacity} metalness={0.7} roughness={0.25} />
                </mesh>
              </group>
            ))}
            <mesh position={[0, 0.38, z]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.026, 0.026, 1.42, 12]} />
              <meshStandardMaterial color={v.color} emissive={v.emissive} emissiveIntensity={0.18} transparent opacity={v.dimmed ? 0.1 : 0.65} metalness={0.6} roughness={0.35} />
            </mesh>
          </group>
        );
      })}

      {/* === STEERING === */}
      {(() => {
        const v = getVisual('steering');
        return (
          <group name="steering" {...makeHandlers('steering')}>
            <mesh position={[0.36, 0.9, 0.46]} rotation={[0.45, 0, 0]}>
              <torusGeometry args={[0.15, 0.022, 12, 24]} />
              <meshStandardMaterial
                ref={(el) => { pulseRefs.current['steering'] = el; }}
                color={v.color}
                emissive={v.emissive}
                emissiveIntensity={0.2}
                transparent
                opacity={v.opacity}
                roughness={0.35}
              />
            </mesh>
            <mesh position={[0.36, 0.72, 0.78]} rotation={[1.05, 0, 0]}>
              <cylinderGeometry args={[0.024, 0.024, 0.72, 12]} />
              <meshStandardMaterial color={v.color} emissive={v.emissive} emissiveIntensity={0.2} transparent opacity={v.opacity} metalness={0.65} />
            </mesh>
            <mesh position={[0, 0.41, 1.18]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.026, 0.026, 1.48, 12]} />
              <meshStandardMaterial color={v.color} emissive={v.emissive} emissiveIntensity={0.2} transparent opacity={v.opacity} metalness={0.65} />
            </mesh>
          </group>
        );
      })()}

      {/* === ELECTRONICS (ABS / ESC MODULE + CAN HARNESS) === */}
      {(() => {
        const v = getVisual('electronics_abs');
        return (
          <group name="electronics_abs" {...makeHandlers('electronics_abs')}>
            <mesh position={[0.46, 0.68, 1.02]}>
              <boxGeometry args={[0.2, 0.14, 0.2]} />
              <meshStandardMaterial
                ref={(el) => { pulseRefs.current['electronics_abs'] = el; }}
                color={v.color}
                emissive={v.emissive}
                emissiveIntensity={0.35}
                transparent
                opacity={v.opacity}
                metalness={0.5}
                roughness={0.25}
              />
            </mesh>
            {[
              [0.84, 0.4, 1.38],
              [-0.84, 0.4, 1.38],
              [0.84, 0.4, -1.35],
              [-0.84, 0.4, -1.35],
            ].map((end, i) => (
              <Line
                key={i}
                points={[[0.46, 0.65, 1.02], [end[0] * 0.6, 0.44, end[2] * 0.4], end as [number, number, number]]}
                color={v.color}
                lineWidth={v.status === 'Poor' ? 2.2 : 1.2}
                transparent
                opacity={v.dimmed ? 0.1 : 0.68}
              />
            ))}
            {v.status === 'Poor' && (
              <mesh ref={(el) => { ringRefs.current['electronics_abs'] = el; }} rotation={[-Math.PI / 2, 0, 0]} position={[0.46, 0.8, 1.02]} raycast={() => null}>
                <ringGeometry args={[0.16, 0.21, 24]} />
                <meshBasicMaterial color="#EF4444" transparent opacity={0.75} side={THREE.DoubleSide} />
              </mesh>
            )}
          </group>
        );
      })()}

      {/* === FRONT LIGHTS === */}
      {(() => {
        const v = getVisual('lights_front');
        return (
          <group name="lights_front" {...makeHandlers('lights_front')}>
            {[0.58, -0.58].map((lx, idx) => (
              <mesh key={idx} position={[lx, 0.67, 2.02]} rotation={[0, lx > 0 ? 0.28 : -0.28, 0]}>
                <boxGeometry args={[0.3, 0.08, 0.06]} />
                <meshStandardMaterial
                  ref={idx === 0 ? (el) => { pulseRefs.current['lights_front'] = el; } : undefined}
                  color={v.color}
                  emissive={v.emissive}
                  emissiveIntensity={0.4}
                  transparent
                  opacity={v.opacity}
                />
              </mesh>
            ))}
          </group>
        );
      })()}

      {/* === REAR LIGHTS / BRAKE LIGHTS === */}
      {(() => {
        const v = getVisual('lights_rear');
        return (
          <group name="lights_rear" {...makeHandlers('lights_rear')}>
            {[0.56, -0.56].map((lx, idx) => (
              <mesh key={idx} position={[lx, 0.82, -2.06]} rotation={[0, lx > 0 ? -0.2 : 0.2, 0]}>
                <boxGeometry args={[0.34, 0.09, 0.06]} />
                <meshStandardMaterial
                  ref={idx === 0 ? (el) => { pulseRefs.current['lights_rear'] = el; } : undefined}
                  color={v.color}
                  emissive={v.emissive}
                  emissiveIntensity={0.5}
                  transparent
                  opacity={v.opacity}
                />
              </mesh>
            ))}
            {v.status === 'Poor' && (
              <mesh ref={(el) => { ringRefs.current['lights_rear'] = el; }} position={[0, 0.82, -2.14]} raycast={() => null}>
                <ringGeometry args={[0.22, 0.27, 24]} />
                <meshBasicMaterial color="#EF4444" transparent opacity={0.75} side={THREE.DoubleSide} />
              </mesh>
            )}
          </group>
        );
      })()}

      {/* Hover Tooltip inside 3D scene */}
      {hoveredCond && hoveredAnchor && (
        <Html
          position={[hoveredAnchor[0], hoveredAnchor[1] + 0.35, hoveredAnchor[2]]}
          center
          distanceFactor={8}
          style={{ pointerEvents: 'none' }}
        >
          <div className="px-3 py-1.5 rounded-xl bg-slate-900/95 text-white border border-slate-700/80 shadow-xl backdrop-blur-md whitespace-nowrap flex items-center gap-2 text-xs">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: STATUS_COLORS[hoveredCond.status] }}
            />
            <span className="font-semibold">
              {lang === 'fr' ? hoveredCond.label_fr : hoveredCond.label_en}
            </span>
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide"
              style={{
                backgroundColor: `${STATUS_COLORS[hoveredCond.status]}28`,
                color: STATUS_COLORS[hoveredCond.status],
              }}
            >
              {t.status[hoveredCond.status]}
            </span>
          </div>
        </Html>
      )}
    </group>
  );
};
