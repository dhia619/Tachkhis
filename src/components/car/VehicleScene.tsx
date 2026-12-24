import React, { Component, ErrorInfo, ReactNode, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { LayerType, SystemCondition } from '../../types';
import { PART_CAMERA_TARGETS, WireframeCar } from './WireframeCar';

class SceneErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D VehicleScene error:', error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div className="w-full h-full flex items-center justify-center p-6 text-center bg-slate-950 text-slate-200">
          <div className="max-w-md space-y-2">
            <div className="text-sm font-bold text-red-400">3D View Error</div>
            <p className="text-xs text-slate-400 font-mono break-words">{this.state.error.message}</p>
            <button
              onClick={() => this.setState({ error: null })}
              className="mt-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white"
            >
              Retry
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export type CameraPreset = 'iso' | 'front' | 'rear' | 'top' | 'underside' | 'interior';

const PRESET_VIEWS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  iso: { pos: [4.35, 1.85, 4.15], target: [0, 0.68, 0.05] },
  front: { pos: [0, 1.28, 5.4], target: [0, 0.68, 0.4] },
  rear: { pos: [0, 1.38, -5.4], target: [0, 0.68, -0.4] },
  top: { pos: [0, 6.8, 0.01], target: [0, 0.4, 0] },
  underside: { pos: [2.8, -1.6, 2.8], target: [0, 0.42, 0] },
  interior: { pos: [0.38, 1.22, -0.58], target: [0.35, 0.88, 0.9] },
};

interface CameraRigProps {
  preset: CameraPreset;
  presetNonce: number;
  selectedPartId: string | null;
  focusNonce: number;
  zoomCommand?: { delta: number; nonce: number } | null;
}

const CameraRig: React.FC<CameraRigProps> = ({ preset, presetNonce, selectedPartId, focusNonce, zoomCommand }) => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const desiredPos = useRef(new THREE.Vector3(...PRESET_VIEWS.iso.pos));
  const desiredTarget = useRef(new THREE.Vector3(...PRESET_VIEWS.iso.target));
  const animating = useRef(false);

  useEffect(() => {
    const view = PRESET_VIEWS[preset];
    desiredPos.current.set(...view.pos);
    desiredTarget.current.set(...view.target);
    animating.current = true;
  }, [preset, presetNonce]);

  useEffect(() => {
    if (focusNonce > 0 && selectedPartId && PART_CAMERA_TARGETS[selectedPartId]) {
      const view = PART_CAMERA_TARGETS[selectedPartId];
      desiredPos.current.set(...view.pos);
      desiredTarget.current.set(...view.target);
      animating.current = true;
    }
  }, [selectedPartId, focusNonce]);

  useEffect(() => {
    if (!zoomCommand || !controlsRef.current) return;
    const target = controlsRef.current.target.clone();
    const dir = camera.position.clone().sub(target);
    const currentDist = dir.length();
    const nextDist = THREE.MathUtils.clamp(currentDist + zoomCommand.delta, 1.8, 10.5);
    dir.normalize().multiplyScalar(nextDist);
    desiredPos.current.copy(target).add(dir);
    desiredTarget.current.copy(target);
    animating.current = true;
  }, [zoomCommand, camera]);

  useFrame((_state, delta) => {
    if (!animating.current || !controlsRef.current) return;
    const t = 1 - Math.exp(-5.5 * Math.min(delta, 0.05));
    camera.position.lerp(desiredPos.current, t);
    controlsRef.current.target.lerp(desiredTarget.current, t);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPos.current) < 0.03 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.03
    ) {
      animating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={1.4}
      maxDistance={12}
      onStart={() => {
        animating.current = false;
      }}
    />
  );
};

interface VehicleSceneProps {
  conditions: SystemCondition[];
  selectedPartId: string | null;
  onSelectPart: (partId: string | null) => void;
  xray: boolean;
  showOnlyProblems: boolean;
  activeLayer: LayerType;
  preset: CameraPreset;
  presetNonce: number;
  focusNonce?: number;
  zoomCommand?: { delta: number; nonce: number } | null;
  isDark: boolean;
}

export const VehicleScene: React.FC<VehicleSceneProps> = ({
  conditions,
  selectedPartId,
  onSelectPart,
  xray,
  showOnlyProblems,
  activeLayer,
  preset,
  presetNonce,
  focusNonce = 0,
  zoomCommand,
  isDark,
}) => {
  return (
    <SceneErrorBoundary>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: PRESET_VIEWS.iso.pos, fov: 38, near: 0.1, far: 100 }}
        onPointerMissed={() => onSelectPart(null)}
        className="w-full h-full touch-none"
        gl={{ alpha: true, antialias: true }}
      >
        {/* Subtle transparent studio lighting so the car floats seamlessly on the frosted backdrop */}
        <ambientLight intensity={isDark ? 0.6 : 1.05} />
        <directionalLight position={[6, 9, 6]} intensity={isDark ? 1.15 : 1.35} color={isDark ? '#e0f2fe' : '#ffffff'} />
        <directionalLight position={[-6, 4, -5]} intensity={isDark ? 0.6 : 0.7} color={isDark ? '#38bdf8' : '#c7d6f2'} />
        <pointLight position={[0, 2.2, 2.4]} intensity={isDark ? 0.8 : 0.4} color={isDark ? '#06b6d4' : '#ffffff'} distance={8} />

        <WireframeCar
          conditions={conditions}
          selectedPartId={selectedPartId}
          onSelectPart={(id) => onSelectPart(id)}
          xray={xray}
          showOnlyProblems={showOnlyProblems}
          activeLayer={activeLayer}
          isDark={isDark}
        />

        {/* Soft circular 360° turntable studio ring under the car */}
        <group position={[0, 0.01, 0]} raycast={() => null}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[2.72, 2.745, 96]} />
            <meshBasicMaterial
              color={isDark ? '#22d3ee' : '#8fa2c9'}
              transparent
              opacity={isDark ? 0.35 : 0.55}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]}>
            <circleGeometry args={[2.72, 96]} />
            <meshBasicMaterial
              color={isDark ? '#0e7490' : '#ffffff'}
              transparent
              opacity={isDark ? 0.08 : 0.28}
            />
          </mesh>
        </group>

        {isDark && (
          <Grid
            position={[0, 0, 0]}
            args={[18, 18]}
            cellSize={0.5}
            cellThickness={0.55}
            cellColor="#1e293b"
            sectionSize={2}
            sectionThickness={1.0}
            sectionColor="#0e7490"
            fadeDistance={14}
            fadeStrength={1.6}
            infiniteGrid
          />
        )}

        <CameraRig
          preset={preset}
          presetNonce={presetNonce}
          selectedPartId={selectedPartId}
          focusNonce={focusNonce}
          zoomCommand={zoomCommand}
        />
      </Canvas>
    </SceneErrorBoundary>
  );
};
