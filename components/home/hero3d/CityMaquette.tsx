'use client'

import { MAQUETTE } from './colors'

type BuildingProps = {
  position: [number, number, number]
  size: [number, number, number]
  windows?: boolean
  door?: 'orange' | 'dark' | false
  sign?: boolean
}

function WindowGrid({
  width,
  height,
  depth,
  rows = 3,
  cols = 3,
}: {
  width: number
  height: number
  depth: number
  rows?: number
  cols?: number
}) {
  const panes = []
  const marginX = width * 0.18
  const marginY = height * 0.18
  const usableW = width - marginX * 2
  const usableH = height - marginY * 2
  const cellW = usableW / cols
  const cellH = usableH / rows

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = -width / 2 + marginX + cellW * (c + 0.5)
      const y = marginY + cellH * (r + 0.5)
      panes.push(
        <mesh key={`${r}-${c}`} position={[x, y, depth / 2 + 0.02]}>
          <boxGeometry args={[cellW * 0.55, cellH * 0.55, 0.04]} />
          <meshStandardMaterial color="#D8D2CA" roughness={0.35} metalness={0.15} />
        </mesh>,
      )
    }
  }
  return <group>{panes}</group>
}

export function Building({
  position,
  size,
  windows = true,
  door = false,
  sign = false,
}: BuildingProps) {
  const [w, h, d] = size
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={MAQUETTE.building} roughness={0.78} metalness={0.03} />
      </mesh>
      <mesh position={[0, h + 0.05, 0]} receiveShadow>
        <boxGeometry args={[w * 1.03, 0.1, d * 1.03]} />
        <meshStandardMaterial color={MAQUETTE.buildingRoof} roughness={0.92} metalness={0} />
      </mesh>
      {windows && (
        <WindowGrid
          width={w}
          height={h}
          depth={d}
          rows={Math.max(2, Math.floor(h))}
          cols={Math.max(2, Math.floor(w))}
        />
      )}
      {door === 'orange' && (
        <mesh position={[0, 0.58, d / 2 + 0.03]}>
          <boxGeometry args={[0.7, 1.15, 0.08]} />
          <meshStandardMaterial color={MAQUETTE.accentDoor} roughness={0.4} metalness={0.12} />
        </mesh>
      )}
      {door === 'dark' && (
        <mesh position={[0, 0.55, d / 2 + 0.03]}>
          <boxGeometry args={[0.6, 1.1, 0.06]} />
          <meshStandardMaterial color="#C4BDB4" roughness={0.55} metalness={0.05} />
        </mesh>
      )}
      {sign && (
        <mesh position={[0, h * 0.78, d / 2 + 0.04]}>
          <boxGeometry args={[Math.min(w * 0.5, 1.8), 0.32, 0.08]} />
          <meshStandardMaterial color={MAQUETTE.agency} roughness={0.35} metalness={0.15} />
        </mesh>
      )}
    </group>
  )
}

export function OpenDepot({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.04, 0.4]} receiveShadow>
        <boxGeometry args={[5.2, 0.08, 4.2]} />
        <meshStandardMaterial color="#EFEBE6" roughness={0.95} metalness={0} />
      </mesh>
      <mesh position={[0, 1.4, -1.5]} castShadow receiveShadow>
        <boxGeometry args={[5, 2.8, 0.25]} />
        <meshStandardMaterial color={MAQUETTE.building} roughness={0.8} metalness={0.02} />
      </mesh>
      <mesh position={[-2.4, 1.4, 0.1]} castShadow receiveShadow>
        <boxGeometry args={[0.25, 2.8, 3.4]} />
        <meshStandardMaterial color={MAQUETTE.building} roughness={0.8} metalness={0.02} />
      </mesh>
      <mesh position={[2.4, 1.4, 0.1]} castShadow receiveShadow>
        <boxGeometry args={[0.25, 2.8, 3.4]} />
        <meshStandardMaterial color={MAQUETTE.building} roughness={0.8} metalness={0.02} />
      </mesh>
      <mesh position={[0, 2.9, 0]} castShadow>
        <boxGeometry args={[5.2, 0.18, 3.8]} />
        <meshStandardMaterial color={MAQUETTE.buildingRoof} roughness={0.9} metalness={0} />
      </mesh>
      <mesh position={[0, 2.55, 1.75]}>
        <boxGeometry args={[5, 0.22, 0.12]} />
        <meshStandardMaterial color={MAQUETTE.agency} roughness={0.4} metalness={0.1} />
      </mesh>
      {[
        [-1.4, 0.25, -0.6],
        [-1.4, 0.55, -0.6],
        [-0.95, 0.25, -0.6],
        [1.2, 0.25, -0.4],
        [1.55, 0.25, -0.4],
        [1.35, 0.55, -0.4],
        [0.2, 0.25, -0.9],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <boxGeometry args={[0.35, 0.28, 0.3]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? MAQUETTE.parcel : '#FB923C'}
            roughness={0.5}
            metalness={0.05}
          />
        </mesh>
      ))}
    </group>
  )
}

function Wheel({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Cylinder axis along Z = axle, so the disc faces left/right of the car */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.17, 0.17, 0.14, 16]} />
        <meshStandardMaterial color={MAQUETTE.carTire} roughness={0.9} metalness={0.1} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 0.15, 12]} />
        <meshStandardMaterial color="#A8A29E" roughness={0.4} metalness={0.4} />
      </mesh>
    </group>
  )
}

type CarProps = {
  position: [number, number, number]
  rotation?: [number, number, number]
  accent?: boolean
  bodyColor?: string
}

/** More readable city car — bumper, cabin, glass, lights. */
export function CityCar({
  position,
  rotation = [0, 0, 0],
  accent = false,
  bodyColor = MAQUETTE.carBody,
}: CarProps) {
  return (
    <group position={position} rotation={rotation}>
      {/* Lower body */}
      <mesh position={[0, 0.28, 0]} castShadow>
        <boxGeometry args={[1.7, 0.36, 0.85]} />
        <meshStandardMaterial color={bodyColor} roughness={0.35} metalness={0.18} />
      </mesh>
      {/* Cabin */}
      <mesh position={[-0.08, 0.58, 0]} castShadow>
        <boxGeometry args={[0.95, 0.36, 0.8]} />
        <meshStandardMaterial color={bodyColor} roughness={0.35} metalness={0.15} />
      </mesh>
      {/* Windshield / side glass */}
      <mesh position={[0.35, 0.6, 0]}>
        <boxGeometry args={[0.08, 0.28, 0.72]} />
        <meshStandardMaterial color={MAQUETTE.carGlass} roughness={0.15} metalness={0.35} transparent opacity={0.85} />
      </mesh>
      <mesh position={[-0.08, 0.6, 0.41]}>
        <boxGeometry args={[0.75, 0.26, 0.04]} />
        <meshStandardMaterial color={MAQUETTE.carGlass} roughness={0.15} metalness={0.35} transparent opacity={0.85} />
      </mesh>
      <mesh position={[-0.08, 0.6, -0.41]}>
        <boxGeometry args={[0.75, 0.26, 0.04]} />
        <meshStandardMaterial color={MAQUETTE.carGlass} roughness={0.15} metalness={0.35} transparent opacity={0.85} />
      </mesh>
      {/* Bumpers */}
      <mesh position={[0.88, 0.22, 0]}>
        <boxGeometry args={[0.08, 0.16, 0.88]} />
        <meshStandardMaterial color="#D6D3D1" roughness={0.5} metalness={0.3} />
      </mesh>
      <mesh position={[-0.88, 0.22, 0]}>
        <boxGeometry args={[0.08, 0.16, 0.88]} />
        <meshStandardMaterial color="#D6D3D1" roughness={0.5} metalness={0.3} />
      </mesh>
      {/* Headlights / taillights */}
      <mesh position={[0.86, 0.3, 0.28]}>
        <boxGeometry args={[0.06, 0.1, 0.16]} />
        <meshStandardMaterial color={MAQUETTE.carLight} roughness={0.3} metalness={0.4} emissive={MAQUETTE.carLight} emissiveIntensity={0.25} />
      </mesh>
      <mesh position={[0.86, 0.3, -0.28]}>
        <boxGeometry args={[0.06, 0.1, 0.16]} />
        <meshStandardMaterial color={MAQUETTE.carLight} roughness={0.3} metalness={0.4} emissive={MAQUETTE.carLight} emissiveIntensity={0.25} />
      </mesh>
      <mesh position={[-0.86, 0.3, 0.28]}>
        <boxGeometry args={[0.06, 0.1, 0.16]} />
        <meshStandardMaterial color="#EF4444" roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[-0.86, 0.3, -0.28]}>
        <boxGeometry args={[0.06, 0.1, 0.16]} />
        <meshStandardMaterial color="#EF4444" roughness={0.4} metalness={0.2} />
      </mesh>
      {accent && (
        <mesh position={[0.1, 0.28, 0.44]}>
          <boxGeometry args={[1.1, 0.1, 0.04]} />
          <meshStandardMaterial color={MAQUETTE.agency} roughness={0.4} metalness={0.1} />
        </mesh>
      )}
      <Wheel position={[0.52, 0.17, 0.42]} />
      <Wheel position={[0.52, 0.17, -0.42]} />
      <Wheel position={[-0.52, 0.17, 0.42]} />
      <Wheel position={[-0.52, 0.17, -0.42]} />
    </group>
  )
}

type VanProps = {
  position: [number, number, number]
  rotation?: [number, number, number]
}

/** Compact delivery van. */
export function FleetVan({ position, rotation = [0, 0, 0] }: VanProps) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[-0.15, 0.55, 0]} castShadow>
        <boxGeometry args={[1.5, 1.05, 1.05]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.4} metalness={0.12} />
      </mesh>
      <mesh position={[0.75, 0.48, 0]} castShadow>
        <boxGeometry args={[0.7, 0.85, 1.02]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.4} metalness={0.12} />
      </mesh>
      <mesh position={[0.95, 0.62, 0]}>
        <boxGeometry args={[0.08, 0.42, 0.9]} />
        <meshStandardMaterial color={MAQUETTE.carGlass} roughness={0.15} metalness={0.3} transparent opacity={0.85} />
      </mesh>
      <mesh position={[0, 0.7, 0.54]}>
        <boxGeometry args={[1.6, 0.22, 0.05]} />
        <meshStandardMaterial color={MAQUETTE.agency} roughness={0.4} metalness={0.1} />
      </mesh>
      <mesh position={[1.05, 0.35, 0.35]}>
        <boxGeometry args={[0.06, 0.12, 0.18]} />
        <meshStandardMaterial color={MAQUETTE.carLight} roughness={0.3} metalness={0.4} emissive={MAQUETTE.carLight} emissiveIntensity={0.2} />
      </mesh>
      <Wheel position={[0.55, 0.18, 0.52]} />
      <Wheel position={[0.55, 0.18, -0.52]} />
      <Wheel position={[-0.55, 0.18, 0.52]} />
      <Wheel position={[-0.55, 0.18, -0.52]} />
    </group>
  )
}

type TruckProps = {
  position: [number, number, number]
  rotation?: [number, number, number]
}

/** Box truck parked outside agency — clear logistics read. */
export function DeliveryTruck({ position, rotation = [0, 0, 0] }: TruckProps) {
  return (
    <group position={position} rotation={rotation}>
      {/* Cargo box */}
      <mesh position={[-0.55, 1.05, 0]} castShadow>
        <boxGeometry args={[2.4, 1.55, 1.35]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.45} metalness={0.1} />
      </mesh>
      {/* Orange brand panel */}
      <mesh position={[-0.55, 1.15, 0.69]}>
        <boxGeometry args={[2.1, 0.55, 0.05]} />
        <meshStandardMaterial color={MAQUETTE.agency} roughness={0.4} metalness={0.12} />
      </mesh>
      {/* Cab */}
      <mesh position={[1.25, 0.85, 0]} castShadow>
        <boxGeometry args={[1.05, 1.15, 1.3]} />
        <meshStandardMaterial color="#F5F5F4" roughness={0.4} metalness={0.12} />
      </mesh>
      {/* Windshield */}
      <mesh position={[1.7, 1.05, 0]}>
        <boxGeometry args={[0.08, 0.55, 1.15]} />
        <meshStandardMaterial color={MAQUETTE.carGlass} roughness={0.12} metalness={0.35} transparent opacity={0.88} />
      </mesh>
      {/* Side windows */}
      <mesh position={[1.25, 1.05, 0.66]}>
        <boxGeometry args={[0.7, 0.4, 0.04]} />
        <meshStandardMaterial color={MAQUETTE.carGlass} roughness={0.12} metalness={0.35} transparent opacity={0.88} />
      </mesh>
      {/* Chassis */}
      <mesh position={[0.2, 0.28, 0]} castShadow>
        <boxGeometry args={[3.5, 0.22, 1.15]} />
        <meshStandardMaterial color="#292524" roughness={0.7} metalness={0.2} />
      </mesh>
      {/* Bumper + lights */}
      <mesh position={[1.8, 0.42, 0]}>
        <boxGeometry args={[0.12, 0.28, 1.32]} />
        <meshStandardMaterial color="#A8A29E" roughness={0.5} metalness={0.35} />
      </mesh>
      <mesh position={[1.82, 0.55, 0.4]}>
        <boxGeometry args={[0.06, 0.14, 0.22]} />
        <meshStandardMaterial color={MAQUETTE.carLight} roughness={0.25} metalness={0.4} emissive={MAQUETTE.carLight} emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[1.82, 0.55, -0.4]}>
        <boxGeometry args={[0.06, 0.14, 0.22]} />
        <meshStandardMaterial color={MAQUETTE.carLight} roughness={0.25} metalness={0.4} emissive={MAQUETTE.carLight} emissiveIntensity={0.3} />
      </mesh>
      {/* Rear door lines */}
      <mesh position={[-1.76, 1.05, 0]}>
        <boxGeometry args={[0.05, 1.35, 1.2]} />
        <meshStandardMaterial color="#E7E5E4" roughness={0.5} metalness={0.08} />
      </mesh>
      <Wheel position={[1.15, 0.22, 0.62]} />
      <Wheel position={[1.15, 0.22, -0.62]} />
      <Wheel position={[-0.2, 0.22, 0.62]} />
      <Wheel position={[-0.2, 0.22, -0.62]} />
      <Wheel position={[-1.15, 0.22, 0.62]} />
      <Wheel position={[-1.15, 0.22, -0.62]} />
    </group>
  )
}

function RoadMark({ length, width = 3.4 }: { length: number; width?: number }) {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial color={MAQUETTE.road} roughness={1} metalness={0} />
      </mesh>
      {Array.from({ length: Math.floor(length / 2.2) }).map((_, i) => (
        <mesh
          key={i}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.02, -length / 2 + 1.2 + i * 2.2]}
        >
          <planeGeometry args={[0.12, 0.9]} />
          <meshStandardMaterial color="#F7F5F2" roughness={1} metalness={0} />
        </mesh>
      ))}
    </>
  )
}

export function CityMaquette() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[56, 56]} />
        <meshStandardMaterial color={MAQUETTE.ground} roughness={1} metalness={0} />
      </mesh>

      <group>
        <RoadMark length={36} width={3.6} />
      </group>
      <group rotation={[0, Math.PI / 2, 0]}>
        <RoadMark length={36} width={3.6} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4.5, 0.011, 6.5]} receiveShadow>
        <planeGeometry args={[12, 3.4]} />
        <meshStandardMaterial color={MAQUETTE.road} roughness={1} metalness={0} />
      </mesh>

      <Building position={[-7.2, 0, -6.5]} size={[3.4, 3.6, 3]} door="dark" />
      <Building position={[-11.2, 0, -5.5]} size={[2.6, 2.4, 2.4]} />
      <Building position={[-8.8, 0, -10]} size={[2.8, 2.8, 2.2]} door="dark" />
      <Building position={[-4.2, 0, -10.5]} size={[3, 2.2, 2.6]} />
      <Building position={[-12, 0, -1]} size={[2.4, 4.2, 3.2]} />
      <Building position={[-11.5, 0, 4.5]} size={[3, 3.2, 2.8]} door="dark" />
      <Building position={[-7.5, 0, 8.5]} size={[3.2, 2.6, 2.6]} />
      <Building position={[-11, 0, 9.2]} size={[2.4, 2.1, 2.2]} />
      <Building position={[-3.8, 0, 10.5]} size={[2.6, 3.4, 2.4]} door="dark" />

      <Building position={[0.5, 0, -9.5]} size={[3.6, 3.8, 2.8]} />
      <Building position={[4.8, 0, -10]} size={[2.8, 2.5, 2.4]} door="dark" />
      <Building position={[8.5, 0, -8.5]} size={[3.2, 4.4, 3]} />
      <Building position={[12.2, 0, -6]} size={[2.6, 2.8, 2.6]} />
      <Building position={[12.8, 0, -2]} size={[2.4, 3.6, 2.8]} door="dark" />

      <Building position={[14.5, 0, 12]} size={[2.8, 2.4, 2.6]} />
      <Building position={[15.2, 0, 1.5]} size={[2.4, 3.2, 2.4]} door="dark" />
      <Building position={[11.5, 0, 13]} size={[2.6, 2.2, 2.4]} />
      <Building position={[5.5, 0, 13.2]} size={[2.8, 2.8, 2.2]} />

      <Building position={[2.4, 0, 0.6]} size={[4.6, 4.6, 3.2]} door="orange" sign />

      <mesh position={[2.4, 0.05, 4.35]} receiveShadow>
        <boxGeometry args={[4.8, 0.1, 2.8]} />
        <meshStandardMaterial color="#F2EEE9" roughness={0.95} metalness={0} />
      </mesh>
      {([-1.8, 1.8] as const).map((x) => (
        <mesh key={x} position={[2.4 + x, 1.15, 5.2]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 2.2, 8]} />
          <meshStandardMaterial color="#E7E2DC" roughness={0.6} metalness={0.05} />
        </mesh>
      ))}
      <mesh position={[2.4, 2.25, 4.6]} castShadow>
        <boxGeometry args={[4.4, 0.1, 2.4]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.7} metalness={0.05} />
      </mesh>
      <mesh position={[2.4, 2.3, 5.75]}>
        <boxGeometry args={[4.4, 0.12, 0.1]} />
        <meshStandardMaterial color={MAQUETTE.agency} roughness={0.4} metalness={0.1} />
      </mesh>

      <OpenDepot position={[11.2, 0, 2.4]} rotation={[0, -Math.PI / 2, 0]} />

      <CityCar position={[-2.4, 0, -1.15]} rotation={[0, Math.PI / 2, 0]} bodyColor="#E7E5E4" />
      <CityCar position={[-6, 0, 1.15]} rotation={[0, Math.PI / 2, 0]} bodyColor="#D6D3D1" />
      <CityCar position={[9, 0, -1.2]} rotation={[0, -Math.PI / 2, 0]} bodyColor="#F5F5F4" />
      <CityCar position={[-1.15, 0, -5.2]} bodyColor="#E7E5E4" />
      <CityCar position={[-4.5, 0, 9.5]} rotation={[0, Math.PI, 0]} bodyColor="#FAFAF9" />

      <mesh position={[7.6, 0.03, 2.4]} receiveShadow>
        <boxGeometry args={[4.2, 0.06, 5.2]} />
        <meshStandardMaterial color="#E8E4DF" roughness={1} metalness={0} />
      </mesh>
      {[1.0, 3.2].map((z) => (
        <mesh key={z} position={[7.6, 0.07, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.6, 0.06]} />
          <meshStandardMaterial color="#F5F5F4" roughness={1} metalness={0} />
        </mesh>
      ))}
      <DeliveryTruck position={[7.6, 0, 1.0]} rotation={[0, 0, 0]} />
      <DeliveryTruck position={[7.6, 0, 3.2]} rotation={[0, 0, 0]} />

      {/* Exit lane — clear eastbound path for departing van */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[8, 0.011, 7.5]} receiveShadow>
        <planeGeometry args={[22, 3.2]} />
        <meshStandardMaterial color={MAQUETTE.road} roughness={1} metalness={0} />
      </mesh>

      <mesh position={[2.4, 0.06, 5.9]} receiveShadow>
        <boxGeometry args={[5.2, 0.08, 0.35]} />
        <meshStandardMaterial color="#E4DFD8" roughness={1} metalness={0} />
      </mesh>
    </group>
  )
}
