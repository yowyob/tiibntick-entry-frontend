'use client'

import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import AgencyScene from './AgencyScene'
import { MAQUETTE } from './colors'

export default function HeroCanvas() {
  return (
    <div className="absolute inset-0 w-full h-full">
      <Canvas
        shadows
        dpr={[1, 1.6]}
        camera={{ position: [-8, 11, 14], fov: 36, near: 0.1, far: 100 }}
        gl={{ antialias: true, alpha: true }}
        style={{ width: '100%', height: '100%' }}
      >
        <color attach="background" args={[MAQUETTE.sky]} />
        <fog attach="fog" args={[MAQUETTE.sky, 22, 48]} />

        <ambientLight intensity={0.78} />
        <directionalLight
          castShadow
          position={[10, 16, 8]}
          intensity={1.25}
          shadow-mapSize={[1024, 1024]}
          shadow-camera-far={50}
          shadow-camera-left={-20}
          shadow-camera-right={20}
          shadow-camera-top={20}
          shadow-camera-bottom={-20}
        />
        <hemisphereLight args={['#ffffff', '#E8E4DF', 0.42]} />

        <Suspense fallback={null}>
          <AgencyScene />
          <ContactShadows
            position={[0, 0.01, 0]}
            opacity={0.3}
            scale={40}
            blur={2.4}
            far={14}
            color="#B0A89E"
          />
        </Suspense>
      </Canvas>
    </div>
  )
}
