import React, { Component, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

export interface TwinStationProps {
  equipmentId: string;
  name: string;
  operatingStatus: string;
  healthScore: number;
  effectiveCapacityPerHour: number;
  nominalCapacityPerHour: number;
  queueSize: number;
  isBottleneck: boolean;
  latestTelemetry?: Record<string, any>;
}

interface FactoryTwin3DProps {
  stations: TwinStationProps[];
  selectedId: string | null;
  onSelectStation: (equipmentId: string) => void;
  isSimulationPreview?: boolean;
  previewLabel?: string;
}

function getStatusColor(status: string): string {
  switch (status?.toUpperCase()) {
    case 'CRITICAL':
    case 'BREAKDOWN':
      return '#dc2626';
    case 'WARNING':
    case 'BLOCKED':
    case 'STARVED':
      return '#d97706';
    case 'MAINTENANCE':
      return '#0284c7';
    case 'SHUTDOWN':
    case 'OFFLINE':
      return '#475569';
    default:
      return '#16a34a';
  }
}

const MovingPart: React.FC<{ startX: number; endX: number; speed: number; offset: number; color: string }> = ({
  startX,
  endX,
  speed,
  offset,
  color,
}) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (speed <= 0.01) return;
    const t = ((clock.getElapsedTime() * speed + offset) % 1 + 1) % 1;
    ref.current.position.x = THREE.MathUtils.lerp(startX, endX, t);
  });

  return (
    <mesh ref={ref} position={[startX, 0.72, 0]} castShadow>
      <boxGeometry args={[0.32, 0.24, 0.32]} />
      <meshStandardMaterial color={color} metalness={0.4} roughness={0.35} />
    </mesh>
  );
};

const MachineMesh: React.FC<{
  station: TwinStationProps;
  position: [number, number, number];
  isSelected: boolean;
  onSelect: () => void;
}> = ({ station, position, isSelected, onSelect }) => {
  const beaconRef = useRef<THREE.Mesh>(null);
  const rotorRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const statusColor = getStatusColor(station.operatingStatus);
  const isRunning = !['BREAKDOWN', 'MAINTENANCE', 'SHUTDOWN', 'BLOCKED', 'STARVED'].includes(
    station.operatingStatus?.toUpperCase()
  );

  useFrame(({ clock }) => {
    if (beaconRef.current) {
      const pulse = station.isBottleneck || station.operatingStatus === 'CRITICAL'
        ? 0.55 + Math.sin(clock.getElapsedTime() * 6) * 0.45
        : 0.85;
      beaconRef.current.scale.setScalar(pulse);
    }
    if (rotorRef.current && isRunning) {
      const rate = Math.max(0.4, (station.effectiveCapacityPerHour || 60) / 80);
      rotorRef.current.rotation.y += 0.035 * rate;
    }
  });

  const isCnc = station.equipmentId.startsWith('CNC');
  const isAsm = station.equipmentId.startsWith('ASM');

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      {/* Bottleneck / Selection Floor Ring */}
      {(station.isBottleneck || isSelected) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[1.45, 1.72, 48]} />
          <meshBasicMaterial color={station.isBottleneck ? '#dc2626' : '#5D0D18'} />
        </mesh>
      )}

      {/* Machine Base Pedestal */}
      <RoundedBox args={[2.2, 0.35, 2.0]} radius={0.08} position={[0, 0.18, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={isSelected || hovered ? '#3b1c22' : '#262b33'} metalness={0.5} roughness={0.45} />
      </RoundedBox>

      {/* Station-Specific Procedural Geometry */}
      {isCnc && (
        <group position={[0, 0.35, 0]}>
          <RoundedBox args={[1.85, 1.55, 1.65]} radius={0.08} position={[0, 0.78, 0]} castShadow>
            <meshStandardMaterial color="#e7e5e4" metalness={0.35} roughness={0.4} />
          </RoundedBox>
          <mesh position={[0, 0.82, 0.84]}>
            <boxGeometry args={[1.15, 0.85, 0.05]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.2} />
          </mesh>
          <group ref={rotorRef} position={[0, 0.95, 0.2]}>
            <mesh>
              <cylinderGeometry args={[0.16, 0.12, 0.65, 16]} />
              <meshStandardMaterial color="#5D0D18" metalness={0.7} roughness={0.25} />
            </mesh>
          </group>
        </group>
      )}

      {isAsm && (
        <group position={[0, 0.35, 0]}>
          {/* Gantry & Articulated Robotic Assembly Head */}
          <RoundedBox args={[1.7, 0.25, 1.6]} radius={0.05} position={[0, 0.12, 0]}>
            <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.4} />
          </RoundedBox>
          <group ref={rotorRef} position={[0, 0.25, 0]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.28, 0.36, 0.9, 20]} />
              <meshStandardMaterial color="#b45309" metalness={0.55} roughness={0.35} />
            </mesh>
            <mesh position={[0.35, 1.05, 0]} rotation={[0, 0, -0.5]} castShadow>
              <boxGeometry args={[0.95, 0.22, 0.22]} />
              <meshStandardMaterial color="#f59e0b" metalness={0.5} roughness={0.35} />
            </mesh>
            <mesh position={[0.7, 0.82, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.14, 0.45, 16]} />
              <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.25} />
            </mesh>
          </group>
        </group>
      )}

      {!isCnc && !isAsm && (
        <group position={[0, 0.35, 0]}>
          {/* Packaging Flow Wrapper Tunnel */}
          <RoundedBox args={[1.9, 1.25, 1.45]} radius={0.08} position={[0, 0.62, 0]} castShadow>
            <meshStandardMaterial color="#dbeafe" metalness={0.3} roughness={0.4} />
          </RoundedBox>
          <group ref={rotorRef} position={[0, 1.32, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.28, 0.28, 1.1, 20]} />
              <meshStandardMaterial color="#1d4ed8" metalness={0.45} roughness={0.35} />
            </mesh>
          </group>
        </group>
      )}

      {/* Status Stack Light Beacon */}
      <mesh position={[0.72, 2.05, 0.62]}>
        <cylinderGeometry args={[0.04, 0.04, 0.45, 12]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <mesh ref={beaconRef} position={[0.72, 2.35, 0.62]}>
        <sphereGeometry args={[0.14, 20, 20]} />
        <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={1.6} />
      </mesh>

      {/* Queue / Buffer Stack Visualization */}
      {station.queueSize > 0 && (
        <group position={[-1.45, 0.15, 0.55]}>
          {Array.from({ length: Math.min(8, Math.ceil(station.queueSize / 2)) }).map((_, idx) => (
            <mesh key={idx} position={[(idx % 2) * 0.28, Math.floor(idx / 2) * 0.24, 0]} castShadow>
              <boxGeometry args={[0.22, 0.2, 0.22]} />
              <meshStandardMaterial color={station.queueSize >= 14 ? '#dc2626' : '#5D0D18'} />
            </mesh>
          ))}
        </group>
      )}

      {/* Floating Crisp HUD Label */}
      <Html position={[0, 2.75, 0]} center distanceFactor={11}>
        <div
          onClick={onSelect}
          className={`cursor-pointer px-2.5 py-1 rounded-xl border text-[10px] font-mono shadow-lg whitespace-nowrap transition-transform ${
            isSelected
              ? 'bg-[#5D0D18] text-[#FFF9EB] border-[#FFF9EB] scale-105'
              : 'bg-[#FFFDF7]/95 text-[#2B0509] border-[#9FB2AC]'
          }`}
        >
          <div className="font-black flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: statusColor }} />
            {station.equipmentId}
            {station.isBottleneck && (
              <span className="px-1 py-0.2 bg-red-600 text-white rounded text-[8px]">BOTTLENECK</span>
            )}
          </div>
          <div className="text-[9px] opacity-80">
            {station.operatingStatus} • {station.effectiveCapacityPerHour}/{station.nominalCapacityPerHour} u/hr • Q:{station.queueSize}
          </div>
        </div>
      </Html>
    </group>
  );
};

class WebGLErrorBoundary extends Component<{ children: React.ReactNode; fallback: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export const FactoryTwin3D: React.FC<FactoryTwin3DProps> = ({
  stations,
  selectedId,
  onSelectStation,
  isSimulationPreview = false,
  previewLabel,
}) => {
  const ordered = [...stations].slice(0, 3);
  const positions: Array<[number, number, number]> = [
    [-4.2, 0, 0],
    [0, 0, 0],
    [4.2, 0, 0],
  ];

  const lineThroughput = ordered.length
    ? Math.min(...ordered.map((s) => s.effectiveCapacityPerHour || 0))
    : 0;
  const conveyorSpeed = lineThroughput > 0 ? Math.max(0.12, lineThroughput / 180) : 0;

  const fallback2D = (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#1e1b1e] text-[#FFF9EB] p-6 rounded-2xl">
      <div className="text-xs font-mono uppercase tracking-wider text-[#9FB2AC] mb-4">
        Interactive Digital Twin Schematic (WebGL Unavailable Fallback)
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4">
        {ordered.map((s, idx) => (
          <React.Fragment key={s.equipmentId}>
            <button
              onClick={() => onSelectStation(s.equipmentId)}
              className={`p-4 rounded-2xl border-2 text-left min-w-[180px] ${
                selectedId === s.equipmentId ? 'border-[#FFF9EB] bg-[#5D0D18]' : 'border-[#9FB2AC]/40 bg-[#2B0509]'
              }`}
            >
              <div className="font-mono font-black text-sm">{s.equipmentId}</div>
              <div className="text-xs opacity-80">{s.operatingStatus}</div>
              <div className="text-xs font-mono mt-1">Health: {s.healthScore}% | Cap: {s.effectiveCapacityPerHour} u/hr</div>
            </button>
            {idx < ordered.length - 1 && <span className="text-xl font-bold text-[#9FB2AC]">→</span>}
          </React.Fragment>
        ))}
      </div>
    </div>
  );

  return (
    <div className="relative w-full h-[460px] rounded-2xl overflow-hidden border border-[#9FB2AC]/50 bg-[#1a181c] shadow-inner">
      {/* Live vs Simulated Mode Banner */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
        <span
          className={`px-3 py-1 rounded-full text-[11px] font-mono font-black shadow ${
            isSimulationPreview
              ? 'bg-amber-500 text-slate-950'
              : 'bg-emerald-600 text-white'
          }`}
        >
          {isSimulationPreview
            ? `HYPOTHETICAL SIMULATION PREVIEW${previewLabel ? `: ${previewLabel}` : ''}`
            : 'LIVE SYNCHRONIZED DIGITAL TWIN'}
        </span>
      </div>

      <div className="absolute bottom-3 left-3 z-10 bg-[#FFFDF7]/90 text-[#2B0509] px-3 py-1.5 rounded-xl text-[10px] font-mono font-bold border border-[#9FB2AC]/50">
        Drag to Orbit • Scroll to Zoom • Click any machine to inspect
      </div>

      <WebGLErrorBoundary fallback={fallback2D}>
        <Canvas shadows camera={{ position: [0, 5.5, 10.5], fov: 44 }}>
          <color attach="background" args={[isSimulationPreview ? '#1e2230' : '#181417']} />
          <ambientLight intensity={0.65} />
          <directionalLight position={[6, 10, 6]} intensity={1.2} castShadow />
          <pointLight position={[-6, 4, -4]} intensity={0.4} color="#FFF9EB" />

          {/* Factory Floor Grid */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
            <planeGeometry args={[18, 10]} />
            <meshStandardMaterial color="#272429" roughness={0.85} />
          </mesh>
          <gridHelper args={[18, 18, '#5D0D18', '#3a343b']} position={[0, 0.01, 0]} />

          {/* Conveyor Belts Connecting CNC-001 -> ASM-001 -> PKG-001 */}
          <mesh position={[-2.1, 0.5, 0]} receiveShadow>
            <boxGeometry args={[2.3, 0.16, 0.72]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[2.1, 0.5, 0]} receiveShadow>
            <boxGeometry args={[2.3, 0.16, 0.72]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
          </mesh>

          {/* Animated Material Flow Workpieces */}
          {conveyorSpeed > 0 && (
            <>
              <MovingPart startX={-3.1} endX={-1.1} speed={conveyorSpeed} offset={0.0} color="#f59e0b" />
              <MovingPart startX={-3.1} endX={-1.1} speed={conveyorSpeed} offset={0.5} color="#f59e0b" />
              <MovingPart startX={1.1} endX={3.1} speed={conveyorSpeed} offset={0.25} color="#38bdf8" />
              <MovingPart startX={1.1} endX={3.1} speed={conveyorSpeed} offset={0.75} color="#38bdf8" />
            </>
          )}

          {/* Machine Stations */}
          {ordered.map((station, idx) => (
            <MachineMesh
              key={station.equipmentId}
              station={station}
              position={positions[idx] || [idx * 4, 0, 0]}
              isSelected={selectedId === station.equipmentId}
              onSelect={() => onSelectStation(station.equipmentId)}
            />
          ))}

          <OrbitControls enablePan enableZoom maxPolarAngle={Math.PI / 2.15} minDistance={5} maxDistance={18} />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
};
