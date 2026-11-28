import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * JarvisCore: 3D Age of Ultron Golden Yellow Source Code & Neural Matrix
 * Represents the iconic golden amber AI mind matrix created by Tony Stark
 */
export default function JarvisCore({ state = 'ACTIVE', audioLevel = 0, isSpeaking = false }) {
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  const rendererRef = useRef(null);
  const frameIdRef = useRef(null);

  // Dynamic references for animation updates
  const coreGroupRef = useRef(null);
  const ringsGroupRef = useRef(null);
  const neuralPointsRef = useRef(null);
  const neuralLinesRef = useRef(null);
  const embersPointsRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    // 1. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.z = 8.5;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const mainGroup = new THREE.Group();
    scene.add(mainGroup);
    coreGroupRef.current = mainGroup;

    // 2. Generate Golden Synaptic Neural Matrix (Spherical points + connecting lines)
    const nodeCount = 180;
    const radius = 2.0;
    const positions = new Float32Array(nodeCount * 3);
    const nodeCoords = [];

    for (let i = 0; i < nodeCount; i++) {
      // Golden spiral distribution on sphere surface + some internal depth
      const phi = Math.acos(-1 + (2 * i) / nodeCount);
      const theta = Math.sqrt(nodeCount * Math.PI) * phi;
      const r = radius * (0.65 + Math.random() * 0.45);

      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.sin(phi) * Math.sin(theta);
      const z = r * Math.cos(phi);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      nodeCoords.push(new THREE.Vector3(x, y, z));
    }

    // Points Geometry
    const pointsGeo = new THREE.BufferGeometry();
    pointsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // Particle sprite
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.2, '#FFE57F');
    grad.addColorStop(0.5, '#FFB800');
    grad.addColorStop(0.8, '#FF8C00');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const pointTexture = new THREE.CanvasTexture(canvas);

    const pointsMat = new THREE.PointsMaterial({
      size: 0.18,
      map: pointTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: new THREE.Color(0xFFD700)
    });

    const neuralPoints = new THREE.Points(pointsGeo, pointsMat);
    mainGroup.add(neuralPoints);
    neuralPointsRef.current = neuralPoints;

    // Neural Synapse Connecting Lines
    const linePositions = [];
    const maxConnectDistance = 1.0;

    for (let i = 0; i < nodeCount; i++) {
      for (let j = i + 1; j < nodeCount; j++) {
        const dist = nodeCoords[i].distanceTo(nodeCoords[j]);
        if (dist < maxConnectDistance) {
          linePositions.push(
            nodeCoords[i].x, nodeCoords[i].y, nodeCoords[i].z,
            nodeCoords[j].x, nodeCoords[j].y, nodeCoords[j].z
          );
        }
      }
    }

    const linesGeo = new THREE.BufferGeometry();
    linesGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));

    const linesMat = new THREE.LineBasicMaterial({
      color: 0xF59E0B,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending
    });

    const neuralLines = new THREE.LineSegments(linesGeo, linesMat);
    mainGroup.add(neuralLines);
    neuralLinesRef.current = neuralLines;

    // 3. Central Core Glowing Sphere (Arc Reactor Inner Mind)
    const innerSphereGeo = new THREE.SphereGeometry(0.7, 32, 32);
    const innerSphereMat = new THREE.MeshBasicMaterial({
      color: 0xFFB800,
      transparent: true,
      opacity: 0.65,
      wireframe: true
    });
    const innerSphere = new THREE.Mesh(innerSphereGeo, innerSphereMat);
    mainGroup.add(innerSphere);

    // 4. Concentric Holographic Orbital Rings with Code Glyphs
    const ringsGroup = new THREE.Group();
    mainGroup.add(ringsGroup);
    ringsGroupRef.current = ringsGroup;

    // Ring 1: Calibrated Outer Arc
    const ring1Geo = new THREE.RingGeometry(2.7, 2.75, 96);
    const ring1Mat = new THREE.MeshBasicMaterial({
      color: 0xFFD700,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending
    });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.x = Math.PI / 3;
    ringsGroup.add(ring1);

    // Ring 2: Segmented Equatorial Ring
    const ring2Geo = new THREE.RingGeometry(3.1, 3.14, 64);
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: 0xF59E0B,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.y = Math.PI / 4;
    ring2.rotation.x = -Math.PI / 6;
    ringsGroup.add(ring2);

    // Ring 3: Deep Outer Gyro Ring
    const ring3Geo = new THREE.TorusGeometry(3.4, 0.02, 16, 100);
    const ring3Mat = new THREE.MeshBasicMaterial({
      color: 0xFFE57F,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending
    });
    const ring3 = new THREE.Mesh(ring3Geo, ring3Mat);
    ringsGroup.add(ring3);

    // 5. Floating Amber Embers (Gold source code particles)
    const emberCount = 300;
    const emberPositions = new Float32Array(emberCount * 3);
    const emberVelocities = [];

    for (let i = 0; i < emberCount; i++) {
      emberPositions[i * 3] = (Math.random() - 0.5) * 8;
      emberPositions[i * 3 + 1] = (Math.random() - 0.5) * 8;
      emberPositions[i * 3 + 2] = (Math.random() - 0.5) * 8;

      emberVelocities.push({
        x: (Math.random() - 0.5) * 0.005,
        y: 0.003 + Math.random() * 0.008,
        z: (Math.random() - 0.5) * 0.005
      });
    }

    const embersGeo = new THREE.BufferGeometry();
    embersGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
    const embersMat = new THREE.PointsMaterial({
      size: 0.1,
      map: pointTexture,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0xFFB800
    });
    const embersPoints = new THREE.Points(embersGeo, embersMat);
    scene.add(embersPoints);
    embersPointsRef.current = { mesh: embersPoints, geo: embersGeo, vels: emberVelocities };

    // 6. Interactive Mouse Orbit Tracking
    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;

    const handleMouseMove = (e) => {
      const rect = container.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      targetX = x * 0.4;
      targetY = y * 0.4;
    };

    window.addEventListener('mousemove', handleMouseMove);

    // 7. Resize Observer
    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // 8. Animation Loop
    let clock = new THREE.Clock();

    const animate = () => {
      frameIdRef.current = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const elapsedTime = clock.getElapsedTime();

      // Smooth mouse interpolation
      mouseX += (targetX - mouseX) * 0.05;
      mouseY += (targetY - mouseY) * 0.05;

      if (mainGroup) {
        // Base rotation
        const isStandby = state === 'STANDBY';
        const speedMultiplier = isStandby ? 0.2 : (isSpeaking ? 1.8 : 1.0);

        mainGroup.rotation.y += 0.008 * speedMultiplier;
        mainGroup.rotation.x = mouseY * 0.5 + Math.sin(elapsedTime * 0.5) * 0.05;
        mainGroup.rotation.z = mouseX * 0.5;

        // Dynamic pulsing calculation
        let pulseScale = 1.0;
        if (isStandby) {
          // Slow calm breathing cycle
          pulseScale = 0.85 + Math.sin(elapsedTime * 1.5) * 0.04;
          pointsMat.color.setHex(0xD97706); // deeper amber
          linesMat.color.setHex(0xB45309);
          linesMat.opacity = 0.2;
        } else {
          // Active state + audio reactivity
          const audioBoost = Math.min(1.5, audioLevel * 2.2);
          const speakMod = isSpeaking ? Math.sin(elapsedTime * 12) * 0.15 : 0;
          pulseScale = 1.0 + audioBoost * 0.2 + speakMod;

          pointsMat.color.setHex(isSpeaking ? 0xFFFBEB : 0xFFD700);
          linesMat.color.setHex(0xF59E0B);
          linesMat.opacity = 0.35 + audioBoost * 0.3;
        }

        mainGroup.scale.set(pulseScale, pulseScale, pulseScale);
      }

      // Orbital Rings Rotation
      if (ringsGroup) {
        ring1.rotation.z += 0.015;
        ring2.rotation.z -= 0.02;
        ring3.rotation.x += 0.01;
        ring3.rotation.y += 0.012;
      }

      // Amber Embers floating physics
      if (embersPointsRef.current) {
        const { geo, vels } = embersPointsRef.current;
        const posArr = geo.attributes.position.array;
        for (let i = 0; i < emberCount; i++) {
          posArr[i * 3 + 1] += vels[i].y;
          posArr[i * 3] += vels[i].x;
          posArr[i * 3 + 2] += vels[i].z;

          // Reset if too high
          if (posArr[i * 3 + 1] > 4) {
            posArr[i * 3 + 1] = -4;
          }
        }
        geo.attributes.position.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      if (frameIdRef.current) cancelAnimationFrame(frameIdRef.current);
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [state]);

  return (
    <div className="relative w-full h-full flex items-center justify-center pointer-events-auto">
      {/* Three.js Canvas container */}
      <div ref={containerRef} className="w-full h-full absolute inset-0 cursor-grab active:cursor-grabbing" />

      {/* Decorative Source Code Ring Overlays (HTML HUD Layer) */}
      <div className="absolute pointer-events-none select-none flex items-center justify-center w-[540px] h-[540px] max-w-[90vw] max-h-[90vw]">
        {/* Outer Circular Degree Marks */}
        <div className={`w-full h-full rounded-full border border-jarvis-gold/25 border-dashed animate-spin-slow transition-opacity duration-700 ${state === 'STANDBY' ? 'opacity-20' : 'opacity-70'}`} />
        
        {/* Hex Data ring */}
        <div className={`absolute w-[440px] h-[440px] max-w-[75vw] max-h-[75vw] rounded-full border border-jarvis-amber/30 animate-spin-reverse transition-opacity duration-700 ${state === 'STANDBY' ? 'opacity-10' : 'opacity-50'}`} />

        {/* Outer Hexadecimal Coordinates */}
        <div className="absolute w-[580px] h-[580px] max-w-[95vw] max-h-[95vw] pointer-events-none text-[9px] font-mono text-jarvis-gold/60 flex justify-between items-center px-2">
          <span>[SYS_CORE: 0x7FA91]</span>
          <span>[NEURAL_SYNC: 99.8%]</span>
        </div>
      </div>
    </div>
  );
}
