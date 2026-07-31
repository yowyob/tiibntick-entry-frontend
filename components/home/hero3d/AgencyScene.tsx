'use client'

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CityMaquette, FleetVan } from './CityMaquette'
import { ParcelBox, StickPerson } from './StickPerson'
import { AGENCY_LOOP_SECONDS, MAQUETTE } from './colors'

type Keyframe = {
  t: number
  position: THREE.Vector3
  lookAt: THREE.Vector3
}

function lerpKeyframes(keys: Keyframe[], t: number) {
  const n = keys.length
  if (t <= keys[0].t) return { position: keys[0].position.clone(), lookAt: keys[0].lookAt.clone() }
  if (t >= keys[n - 1].t) {
    return { position: keys[n - 1].position.clone(), lookAt: keys[n - 1].lookAt.clone() }
  }
  for (let i = 0; i < n - 1; i++) {
    const a = keys[i]
    const b = keys[i + 1]
    if (t >= a.t && t <= b.t) {
      const u = (t - a.t) / (b.t - a.t)
      const e = u * u * (3 - 2 * u)
      return {
        position: a.position.clone().lerp(b.position, e),
        lookAt: a.lookAt.clone().lerp(b.lookAt, e),
      }
    }
  }
  return { position: keys[n - 1].position.clone(), lookAt: keys[n - 1].lookAt.clone() }
}

function ease(u: number) {
  return u * u * (3 - 2 * u)
}

function bezier2(a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, u: number) {
  const t = 1 - u
  return new THREE.Vector3(
    t * t * a.x + 2 * t * u * c.x + u * u * b.x,
    t * t * a.y + 2 * t * u * c.y + u * u * b.y,
    t * t * a.z + 2 * t * u * c.z + u * u * b.z,
  )
}

function FilmCamera() {
  const lookRef = useRef(new THREE.Vector3(4, 1.3, 3.5))

  const keys = useMemo<Keyframe[]>(
    () => [
      { t: 0, position: new THREE.Vector3(-7, 10.5, 13), lookAt: new THREE.Vector3(4, 1.4, 3.2) },
      { t: 3, position: new THREE.Vector3(-2.5, 6, 10), lookAt: new THREE.Vector3(3, 1.3, 4.5) },
      { t: 6.5, position: new THREE.Vector3(0.8, 3.6, 9), lookAt: new THREE.Vector3(2.4, 1.15, 5.2) },
      { t: 10, position: new THREE.Vector3(4.2, 3.5, 8.8), lookAt: new THREE.Vector3(3.2, 1.2, 5.3) },
      { t: 14, position: new THREE.Vector3(7, 4.8, 10), lookAt: new THREE.Vector3(5.5, 1.2, 7.2) },
      { t: 17.5, position: new THREE.Vector3(12, 5.5, 11), lookAt: new THREE.Vector3(10, 1.2, 7.5) },
      {
        t: AGENCY_LOOP_SECONDS,
        position: new THREE.Vector3(-7, 10.5, 13),
        lookAt: new THREE.Vector3(4, 1.4, 3.2),
      },
    ],
    [],
  )

  useFrame((state) => {
    const t = state.clock.elapsedTime % AGENCY_LOOP_SECONDS
    const { position, lookAt } = lerpKeyframes(keys, t)
    state.camera.position.lerp(position, 0.05)
    lookRef.current.lerp(lookAt, 0.05)
    state.camera.lookAt(lookRef.current)
  })

  return null
}

function AgencyActors() {
  const clientRef = useRef<THREE.Group>(null)
  const agentRef = useRef<THREE.Group>(null)
  const courierRef = useRef<THREE.Group>(null)
  const parcelRef = useRef<THREE.Group>(null)
  const vanLeave = useRef<THREE.Group>(null)
  const clientWalking = useRef(false)
  const courierWalking = useRef(false)
  const clientCarrying = useRef(true)
  const courierCarrying = useRef(false)

  const COUNTER = { x: 2.4, z: 4.55, topY: 1.05 }
  const CLIENT_STOP = { x: 2.4, z: 5.95 }
  const DESK_REST = { x: 2.4, z: 4.82, y: COUNTER.topY + 0.17 }

  const COURIER_START = { x: 6.8, z: 5.6 }
  const COURIER_PICKUP = { x: 3.35, z: 5.55 }
  // Van parked on clear exit lane, facing east
  const VAN_HOME = { x: 5.2, z: 7.5 }
  const COURIER_DOOR = { x: 5.55, z: 6.85 } // passenger/driver side, outside cab

  useFrame((state) => {
    const t = state.clock.elapsedTime % AGENCY_LOOP_SECONDS

    // Van pose this frame (parcel / boarding follow it when loaded)
    let vanX = VAN_HOME.x
    let vanZ = VAN_HOME.z
    if (t >= 16.4) {
      const u = Math.min(1, (t - 16.4) / 3.4)
      vanX = VAN_HOME.x + u * 14
      vanZ = VAN_HOME.z
    }

    // ——— Client ———
    let clientX = 0.3
    let clientZ = 8.4
    let cWalk = false
    let cCarry = false

    if (t < 1.8) {
      clientX = 0.3
      clientZ = 8.4
      cCarry = true
    } else if (t < 5.8) {
      const u = ease((t - 1.8) / 4)
      clientX = THREE.MathUtils.lerp(0.3, CLIENT_STOP.x, u)
      clientZ = THREE.MathUtils.lerp(8.4, CLIENT_STOP.z, u)
      cWalk = true
      cCarry = true
    } else if (t < 6.2) {
      clientX = CLIENT_STOP.x
      clientZ = CLIENT_STOP.z
      cCarry = true
    } else if (t < 8.0) {
      clientX = CLIENT_STOP.x
      clientZ = CLIENT_STOP.z
      cCarry = false
    } else if (t < 10.8) {
      const u = ease(Math.min(1, (t - 8.0) / 2.8))
      clientX = THREE.MathUtils.lerp(CLIENT_STOP.x, -0.5, u)
      clientZ = THREE.MathUtils.lerp(CLIENT_STOP.z, 7.2, u)
      cWalk = u < 0.95
      cCarry = false
    } else {
      clientX = -0.5
      clientZ = 7.2
      cCarry = false
    }

    clientWalking.current = cWalk
    clientCarrying.current = cCarry
    if (clientRef.current) clientRef.current.position.set(clientX, 0, clientZ)

    if (agentRef.current) {
      agentRef.current.position.set(COUNTER.x, 0, COUNTER.z - 0.7)
      agentRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 1.1) * 0.04
    }

    // ——— Livreur ———
    // Phases: wait → walk to desk → pick up → walk to van → load parcel → enter cab (HIDE) → ride away
    let courierX = COURIER_START.x
    let courierZ = COURIER_START.z
    let kWalk = false
    let kCarry = false
    let courierVisible = true

    if (t < 7.0) {
      courierX = COURIER_START.x
      courierZ = COURIER_START.z
    } else if (t < 9.6) {
      const u = ease((t - 7.0) / 2.6)
      courierX = THREE.MathUtils.lerp(COURIER_START.x, COURIER_PICKUP.x, u)
      courierZ = THREE.MathUtils.lerp(COURIER_START.z, COURIER_PICKUP.z, u)
      kWalk = true
    } else if (t < 10.6) {
      courierX = COURIER_PICKUP.x
      courierZ = COURIER_PICKUP.z
      kCarry = t >= 10.55
    } else if (t < 13.6) {
      const u = ease((t - 10.6) / 3)
      courierX = THREE.MathUtils.lerp(COURIER_PICKUP.x, COURIER_DOOR.x, u)
      courierZ = THREE.MathUtils.lerp(COURIER_PICKUP.z, COURIER_DOOR.z, u)
      kWalk = true
      kCarry = true
    } else if (t < 14.6) {
      courierX = VAN_HOME.x - 0.35
      courierZ = VAN_HOME.z + 0.95
      kCarry = t < 14.0
    } else if (t < 15.6) {
      const u = ease((t - 14.6) / 1)
      courierX = THREE.MathUtils.lerp(VAN_HOME.x - 0.35, COURIER_DOOR.x, u)
      courierZ = THREE.MathUtils.lerp(VAN_HOME.z + 0.95, COURIER_DOOR.z, u)
      kWalk = true
    } else {
      courierVisible = false
      courierX = vanX + 0.55
      courierZ = vanZ
    }

    courierWalking.current = kWalk
    courierCarrying.current = kCarry
    if (courierRef.current) {
      courierRef.current.visible = courierVisible
      courierRef.current.position.set(courierX, 0, courierZ)
    }

    // ——— Parcel (world) ———
    // While someone carries it on their StickPerson, hide the world parcel.
    if (parcelRef.current) {
      if (t < 6.2) {
        // On client's arms (billboard) — hide world copy
        parcelRef.current.visible = false
      } else if (t < 7.9) {
        // Leave the arms → land on desk (start at chest height beside client)
        const u = ease((t - 6.2) / 1.7)
        const start = new THREE.Vector3(CLIENT_STOP.x + 0.45, 1.2, CLIENT_STOP.z + 0.15)
        const apex = new THREE.Vector3(2.4, 1.75, 5.4)
        const end = new THREE.Vector3(DESK_REST.x, DESK_REST.y, DESK_REST.z)
        const pos = bezier2(start, apex, end, u)
        if (u > 0.25) pos.y = Math.max(pos.y, DESK_REST.y)
        if (u < 0.92) pos.z = Math.max(pos.z, DESK_REST.z)
        parcelRef.current.visible = true
        parcelRef.current.position.copy(pos)
      } else if (t < 10.5) {
        parcelRef.current.visible = true
        parcelRef.current.position.set(DESK_REST.x, DESK_REST.y, DESK_REST.z)
      } else if (t < 10.55) {
        // Brief lift off desk into courier's hands (then billboard takes over)
        parcelRef.current.visible = true
        parcelRef.current.position.set(DESK_REST.x, DESK_REST.y + 0.15, DESK_REST.z + 0.1)
      } else if (t < 14.0) {
        // On courier's arms (billboard)
        parcelRef.current.visible = false
      } else if (t < 14.6) {
        // Load into van cargo from arm height
        const u = ease((t - 14.0) / 0.6)
        const start = new THREE.Vector3(VAN_HOME.x - 0.1, 1.15, VAN_HOME.z + 1.0)
        const end = new THREE.Vector3(VAN_HOME.x - 0.35, 0.72, VAN_HOME.z)
        const apex = new THREE.Vector3((start.x + end.x) / 2, 1.35, (start.z + end.z) / 2)
        parcelRef.current.visible = true
        parcelRef.current.position.copy(bezier2(start, apex, end, u))
      } else {
        parcelRef.current.visible = true
        parcelRef.current.position.set(vanX - 0.35, 0.72, vanZ)
      }
    }

    if (vanLeave.current) {
      vanLeave.current.position.set(vanX, 0, vanZ)
      vanLeave.current.rotation.y = 0 // facing east, drive along clear lane
    }
  })

  return (
    <group>
      <group ref={clientRef}>
        <StickPerson
          color={MAQUETTE.client}
          walkingRef={clientWalking}
          carryParcelRef={clientCarrying}
          scale={1.08}
        />
      </group>

      <group ref={agentRef}>
        <StickPerson color={MAQUETTE.agency} scale={1.05} />
      </group>

      <group ref={courierRef}>
        <StickPerson
          color={MAQUETTE.agencySoft}
          walkingRef={courierWalking}
          carryParcelRef={courierCarrying}
          scale={1.05}
        />
      </group>

      <StickPerson position={[-1.6, 0, 7.8]} color={MAQUETTE.client} scale={0.95} />

      <ParcelBox ref={parcelRef} />

      <group ref={vanLeave}>
        <FleetVan position={[0, 0, 0]} />
      </group>

      <mesh position={[COUNTER.x, 0.525, COUNTER.z]} castShadow>
        <boxGeometry args={[2.0, 1.05, 0.55]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.45} metalness={0.05} />
      </mesh>
      <mesh position={[COUNTER.x, 1.08, COUNTER.z + 0.2]}>
        <boxGeometry args={[2.0, 0.08, 0.06]} />
        <meshStandardMaterial color={MAQUETTE.agency} roughness={0.4} metalness={0.1} />
      </mesh>
    </group>
  )
}

export default function AgencyScene() {
  return (
    <>
      <FilmCamera />
      <CityMaquette />
      <AgencyActors />
    </>
  )
}
