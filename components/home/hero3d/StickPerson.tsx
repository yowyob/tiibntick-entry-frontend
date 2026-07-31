'use client'

import { forwardRef, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard } from '@react-three/drei'
import * as THREE from 'three'
import { MAQUETTE } from './colors'

type StickPersonProps = {
  position?: [number, number, number]
  rotation?: [number, number, number]
  color?: string
  scale?: number
  walking?: boolean
  walkingRef?: MutableRefObject<boolean>
  /** Show parcel held in front of the pictogram (billboard-local). */
  carryParcel?: boolean
  carryParcelRef?: MutableRefObject<boolean>
}

/**
 * Exact 2D restroom pictogram, extruded thinly and billboarded so the film
 * camera always sees the classic silhouette (circle head, rounded torso,
 * vertical arm/leg pills) — same as the toilet-door icon.
 */
export function StickPerson({
  position = [0, 0, 0],
  rotation: _rotation = [0, 0, 0],
  color = MAQUETTE.client,
  scale = 1,
  walking = false,
  walkingRef,
  carryParcel = false,
  carryParcelRef,
}: StickPersonProps) {
  const leftLeg = useRef<THREE.Group>(null)
  const rightLeg = useRef<THREE.Group>(null)
  const parcelHold = useRef<THREE.Group>(null)
  const phase = useRef(0)

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.35,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
    [color],
  )

  useFrame((_, delta) => {
    const isWalking = walkingRef?.current ?? walking
    if (isWalking) phase.current += delta * 9
    else phase.current *= 0.85
    const swing = Math.sin(phase.current) * 0.12
    // Pivot at hips — keep tops joined to torso (no vertical gap)
    if (leftLeg.current) {
      leftLeg.current.rotation.z = swing * 0.35
      leftLeg.current.position.y = 0.38
    }
    if (rightLeg.current) {
      rightLeg.current.rotation.z = -swing * 0.35
      rightLeg.current.position.y = 0.38
    }

    const holding = carryParcelRef?.current ?? carryParcel
    if (parcelHold.current) parcelHold.current.visible = holding
  })

  // Thin “sign” depth
  const D = 0.11

  return (
    <group position={position} scale={scale}>
      <Billboard follow lockX={false} lockY={false} lockZ={false}>
        <group>
          {/* HEAD — perfect circle */}
          <mesh position={[0, 1.7, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow material={material}>
            <cylinderGeometry args={[0.2, 0.2, D, 48]} />
          </mesh>

          {/* TORSO — rounded rectangle (shaft + round top/bottom) */}
          <group position={[0, 1.14, 0]}>
            <mesh castShadow material={material}>
              <boxGeometry args={[0.44, 0.4, D]} />
            </mesh>
            <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow material={material}>
              <cylinderGeometry args={[0.22, 0.22, D, 32]} />
            </mesh>
            <mesh position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow material={material}>
              <cylinderGeometry args={[0.22, 0.22, D, 32]} />
            </mesh>
          </group>

          {/* ARMS — vertical pills, flush to torso */}
          <Pill x={-0.28} y={1.08} w={0.125} h={0.6} d={D} material={material} />
          <Pill x={0.28} y={1.08} w={0.125} h={0.6} d={D} material={material} />

          {/* LEGS — tops overlap torso bottom so they touch the body (no gap) */}
          <group ref={leftLeg} position={[-0.12, 0.38, 0]}>
            <Pill x={0} y={0} w={0.135} h={0.78} d={D} material={material} />
          </group>
          <group ref={rightLeg} position={[0.12, 0.38, 0]}>
            <Pill x={0} y={0} w={0.135} h={0.78} d={D} material={material} />
          </group>

          {/*
            Parcel held at RIGHT ARM height, flush to the pictogram plane.
            Same XY plane as the body → never “behind”, never at the feet.
          */}
          <group ref={parcelHold} position={[0.48, 1.15, 0]} visible={false}>
            <mesh castShadow>
              <boxGeometry args={[0.36, 0.28, 0.28]} />
              <meshStandardMaterial color={MAQUETTE.parcel} roughness={0.4} metalness={0.08} />
            </mesh>
            <mesh position={[0, 0.02, 0.15]}>
              <boxGeometry args={[0.36, 0.05, 0.02]} />
              <meshStandardMaterial color="#FFF7ED" roughness={0.6} metalness={0} />
            </mesh>
          </group>
        </group>
      </Billboard>
    </group>
  )
}

function Pill({
  x,
  y,
  w,
  h,
  d,
  material,
}: {
  x: number
  y: number
  w: number
  h: number
  d: number
  material: THREE.Material
}) {
  const r = w / 2
  const shaft = Math.max(0.02, h - w)
  return (
    <group position={[x, y, 0]}>
      <mesh castShadow material={material}>
        <boxGeometry args={[w, shaft, d]} />
      </mesh>
      <mesh position={[0, shaft / 2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow material={material}>
        <cylinderGeometry args={[r, r, d, 24]} />
      </mesh>
      <mesh position={[0, -shaft / 2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow material={material}>
        <cylinderGeometry args={[r, r, d, 24]} />
      </mesh>
    </group>
  )
}

type ParcelProps = {
  position?: [number, number, number]
  scale?: number
  color?: string
}

export const ParcelBox = forwardRef<THREE.Group, ParcelProps>(function ParcelBox(
  { position = [0, 0, 0], scale = 1, color = MAQUETTE.parcel },
  ref,
) {
  return (
    <group ref={ref} position={position} scale={scale}>
      <mesh castShadow>
        <boxGeometry args={[0.38, 0.3, 0.3]} />
        <meshStandardMaterial color={color} roughness={0.45} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.02, 0.155]}>
        <boxGeometry args={[0.38, 0.06, 0.02]} />
        <meshStandardMaterial color="#FFF7ED" roughness={0.6} metalness={0} />
      </mesh>
    </group>
  )
})
