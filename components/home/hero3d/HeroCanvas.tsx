'use client'

import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import AgencyScene from './AgencyScene'
import { LIGHTING, MAQUETTE, setMaquetteTheme } from './colors'
import { useTheme } from '@/components/providers/ThemeProvider'

export default function HeroCanvas() {
  const { resolved } = useTheme()
  // La palette doit être fixée avant que la scène ne se rende ; la clé remonte le canvas au changement de thème.
  setMaquetteTheme(resolved)
  const L = LIGHTING[resolved]
  return (
    <div className="absolute inset-0 w-full h-full">
      <Canvas
        key={resolved}
        shadows
        dpr={[1, 1.6]}
        camera={{ position: [-8, 11, 14], fov: 36, near: 0.1, far: 100 }}
        gl={{ antialias: true, alpha: true }}
        style={{ width: '100%', height: '100%' }}
      >
        <color attach="background" args={[MAQUETTE.sky]} />
        <fog attach="fog" args={[MAQUETTE.sky, 22, 48]} />

        <ambientLight intensity={L.ambient} />
        <directionalLight
          castShadow
          position={[10, 16, 8]}
          intensity={L.sun}
          shadow-mapSize={[1024, 1024]}
          shadow-camera-far={50}
          shadow-camera-left={-20}
          shadow-camera-right={20}
          shadow-camera-top={20}
          shadow-camera-bottom={-20}
        />
        <hemisphereLight args={[L.hemiSky, L.hemiGround, L.hemi]} />

        <Suspense fallback={null}>
          <AgencyScene />
          <ContactShadows
            position={[0, 0.01, 0]}
            opacity={L.contactOpacity}
            scale={40}
            blur={2.4}
            far={14}
            color={L.contact}
          />
        </Suspense>
      </Canvas>
    </div>
  )
}
