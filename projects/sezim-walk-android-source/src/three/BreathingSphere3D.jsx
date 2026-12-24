import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/**
 * 3D Breathing Sphere for Calm Zone (`Тыныштық аймағы`).
 * Smoothly expands/contracts with breathing phases (`in`, `hold`, `out`, `hold2`),
 * surrounded by glowing aurora rings and floating calm particles.
 */
export default function BreathingSphere3D({ phase = 'in', running = false, size = 300 }) {
  const mountRef = useRef(null)
  const stateRef = useRef({ phase, running })
  stateRef.current = { phase, running }

  useEffect(() => {
    const el = mountRef.current
    if (!el) return

    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(size, size)
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50)
    camera.position.set(0, 0, 5.2)

    scene.add(new THREE.HemisphereLight(0xe0f7ff, 0x4c1d95, 1.35))
    const dir = new THREE.DirectionalLight(0xffffff, 1.4)
    dir.position.set(3, 4, 5)
    scene.add(dir)

    const ptLight = new THREE.PointLight(0x38bdf8, 3.5, 10)
    scene.add(ptLight)

    const group = new THREE.Group()
    scene.add(group)

    // Outer translucent aura sphere
    const outerGeo = new THREE.IcosahedronGeometry(1.25, 4)
    const outerMat = new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9,
      emissive: 0x6366f1,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.1,
      transmission: 0.65,
      transparent: true,
      opacity: 0.86,
      clearcoat: 1,
    })
    const outerMesh = new THREE.Mesh(outerGeo, outerMat)
    group.add(outerMesh)

    // Inner glowing core
    const coreGeo = new THREE.IcosahedronGeometry(0.72, 3)
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
    const coreMesh = new THREE.Mesh(coreGeo, coreMat)
    group.add(coreMesh)

    // Orbiting calm rings
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.62, 0.022, 16, 80),
      new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.55 })
    )
    ring1.rotation.x = Math.PI / 2.6
    group.add(ring1)

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.88, 0.016, 16, 80),
      new THREE.MeshBasicMaterial({ color: 0xc4b5fd, transparent: true, opacity: 0.4 })
    )
    ring2.rotation.y = Math.PI / 3
    group.add(ring2)

    // Calm floating particles
    const pCount = 48
    const pGeo = new THREE.BufferGeometry()
    const pos = new Float32Array(pCount * 3)
    for (let i = 0; i < pCount; i++) {
      const a = Math.random() * Math.PI * 2
      const b = (Math.random() - 0.5) * Math.PI
      const r = 1.6 + Math.random() * 0.9
      pos[i * 3] = Math.cos(a) * Math.cos(b) * r
      pos[i * 3 + 1] = Math.sin(b) * r
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(b) * r
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const pMat = new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.06, transparent: true, opacity: 0.8 })
    const particles = new THREE.Points(pGeo, pMat)
    group.add(particles)

    let currentScale = 0.85
    let raf = 0
    let last = performance.now()

    const animate = (now) => {
      raf = requestAnimationFrame(animate)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const t = now * 0.001

      const { phase: p, running: run } = stateRef.current
      let targetScale = 0.82 + Math.sin(t * 1.4) * 0.08
      if (run) {
        if (p === 'in' || p === 'hold') targetScale = 1.18
        else targetScale = 0.64
      }
      currentScale += (targetScale - currentScale) * Math.min(1, dt * 2.2)

      outerMesh.scale.setScalar(currentScale)
      coreMesh.scale.setScalar(currentScale * 0.9 + Math.sin(t * 3) * 0.03)
      ring1.scale.setScalar(0.85 + currentScale * 0.2)
      ring2.scale.setScalar(0.85 + currentScale * 0.25)

      outerMesh.rotation.y = t * 0.25
      outerMesh.rotation.x = Math.sin(t * 0.4) * 0.15
      ring1.rotation.z = t * 0.35
      ring2.rotation.x = t * 0.28
      particles.rotation.y = -t * 0.18

      // Color shift between inhale (cyan-teal) and exhale (lavender-indigo)
      const targetColor = (p === 'in' || p === 'hold') ? new THREE.Color(0x38bdf8) : new THREE.Color(0x8b5cf6)
      outerMat.emissive.lerp(targetColor, dt * 2)
      ptLight.color.lerp(targetColor, dt * 2)

      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(raf)
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose()
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach(m => m.dispose())
          else o.material.dispose()
        }
      })
      renderer.dispose()
      if (renderer.domElement && renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement)
      }
    }
  }, [size])

  return <div ref={mountRef} style={{ width: size, height: size }} className="grid place-items-center pointer-events-none select-none" />
}
