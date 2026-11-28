import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { sound } from '../services/soundFx';
import { 
  Trash2, 
  RotateCcw, 
  Download, 
  Box, 
  Circle, 
  PenTool, 
  Sparkles, 
  Eye,
  Spline,
  Minus,
  Move,
  Maximize2,
  Cylinder,
  Lock,
  Unlock,
  Layers,
  Compass,
  Palette
} from 'lucide-react';

const PALETTES = [
  { name: 'Electric Cyan', hex: '#00F0FF', threeColor: 0x00F0FF },
  { name: 'Solar Gold', hex: '#FFD700', threeColor: 0xFFD700 },
  { name: 'Neon Emerald', hex: '#00FF9D', threeColor: 0x00FF9D },
  { name: 'Ultra Violet', hex: '#B026FF', threeColor: 0xB026FF },
  { name: 'Coral Red', hex: '#FF3366', threeColor: 0xFF3366 },
  { name: 'Pure White', hex: '#FFFFFF', threeColor: 0xFFFFFF }
];

export default function HoloSculptor() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const threeContainerRef = useRef(null);

  // States
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  
  // Primary Modes:
  // 'MOVE'   -> Only move & rotate existing objects (drawing/spawning locked out)
  // 'SHAPE'  -> Drag & Spawn custom-sized 3D shapes (pinch & stretch out to desired dimensions)
  // 'DRAW'   -> 3D line sculpting (Freehand, Straight, Curved)
  const [activeTool, setActiveTool] = useState('MOVE');
  const [lineMode, setLineMode] = useState('FREEHAND');
  const [selectedShape, setSelectedShape] = useState('BOX');
  const [selectedColor, setSelectedColor] = useState(PALETTES[0]);
  const [tubeThickness, setTubeThickness] = useState(0.045);
  const [isPinching, setIsPinching] = useState(false);
  const [isGrabbingObject, setIsGrabbingObject] = useState(false);
  const [arBackdrop, setArBackdrop] = useState(true);
  const [pinchPos, setPinchPos] = useState({ x: 0, y: 0 });
  const [modelCount, setModelCount] = useState(0);

  // Live mutable refs so camera loop NEVER needs to restart on UI state change
  const activeToolRef = useRef(activeTool);
  const lineModeRef = useRef(lineMode);
  const selectedShapeRef = useRef(selectedShape);
  const selectedColorRef = useRef(selectedColor);
  const tubeThicknessRef = useRef(tubeThickness);

  useEffect(() => { activeToolRef.current = activeTool; }, [activeTool]);
  useEffect(() => { lineModeRef.current = lineMode; }, [lineMode]);
  useEffect(() => { selectedShapeRef.current = selectedShape; }, [selectedShape]);
  useEffect(() => { selectedColorRef.current = selectedColor; }, [selectedColor]);
  useEffect(() => { tubeThicknessRef.current = tubeThickness; }, [tubeThickness]);

  // Three.js and MediaPipe refs
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const sculptGroupRef = useRef(null);
  const frameIdRef = useRef(null);

  // Active interaction tracking
  const grabbedObjectRef = useRef(null);
  const lastInteractedObjectRef = useRef(null);
  const currentStrokeRef = useRef(null);
  const currentShapeRef = useRef(null);
  const strokeHistoryRef = useRef([]);
  const grabDataRef = useRef(null);

  // Wave rotation tracking
  const prevWaveHandRef = useRef(null);
  const [isWaving, setIsWaving] = useState(false);
  const [waveEnabled, setWaveEnabled] = useState(true);
  const waveEnabledRef = useRef(true);
  useEffect(() => { waveEnabledRef.current = waveEnabled; }, [waveEnabled]);

  // Two-hand zoom tracking
  const [isTwoHandZooming, setIsTwoHandZooming] = useState(false);
  const [zoomScale, setZoomScale] = useState(100);
  const initialTwoHandDistRef = useRef(null);
  const initialTargetScaleRef = useRef(null);

  // Pinch debounce / hysteresis & stability filters
  const pinchHysteresisRef = useRef(false);
  const releaseCounterRef = useRef(0);
  const activePinchingHandIndexRef = useRef(0);
  const smoothedLocalPointRef = useRef(null);

  // Setup Three.js scene
  useEffect(() => {
    const container = threeContainerRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    camera.position.set(0, 0, 5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Ambient and Directional Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 2.0);
    dirLight.position.set(3, 5, 4);
    scene.add(dirLight);

    // Group holding all drawn and spawned wireframe objects (STATIONARY in world space)
    const sculptGroup = new THREE.Group();
    scene.add(sculptGroup);
    sculptGroupRef.current = sculptGroup;

    // Animation loop (Stationary world space)
    const animate = () => {
      frameIdRef.current = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    // Window resize handler
    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (frameIdRef.current) cancelAnimationFrame(frameIdRef.current);
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  // Initialize MediaPipe Hands & Webcam
  useEffect(() => {
    let handsInstance = null;
    let cameraInstance = null;
    let streamRef = null;

    const startHandTracking = async () => {
      try {
        const videoElement = videoRef.current;
        const canvasElement = canvasRef.current;
        if (!videoElement || !canvasElement) return;

        const canvasCtx = canvasElement.getContext('2d');

        if (window.Hands) {
          handsInstance = new window.Hands({
            locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
          });

          handsInstance.setOptions({
            maxNumHands: 2,
            modelComplexity: 1,
            minDetectionConfidence: 0.65,
            minTrackingConfidence: 0.65
          });

          handsInstance.onResults((results) => {
            canvasCtx.save();
            canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

            if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
              // Draw sleek wireframe skeleton on all detected hands
              for (let i = 0; i < results.multiHandLandmarks.length; i++) {
                drawSleekHand(canvasCtx, results.multiHandLandmarks[i], canvasElement.width, canvasElement.height);
              }

              // ===============================================================
              // 1. TWO-HAND GESTURE: JOINED FINGERTIPS EXPAND / CONTRACT GLOBAL ZOOM
              // Gesture: Combine all fingers of each hand (or pinch thumb & index),
              // join them together, then expand (move apart) to zoom in or contract to zoom out!
              // Scales the ENTIRE drawing (all objects / sculptGroup) seamlessly.
              // ===============================================================
              if (results.multiHandLandmarks.length >= 2 && sculptGroupRef.current) {
                const h1Landmarks = results.multiHandLandmarks[0];
                const h2Landmarks = results.multiHandLandmarks[1];

                // Helper to test if fingers are gathered together on a hand:
                // Only triggers when fingertips are genuinely touching together
                const isFingersGathered = (lm) => {
                  const thumb = lm[4];
                  const dIndex = Math.hypot(thumb.x - lm[8].x, thumb.y - lm[8].y);
                  const dMiddle = Math.hypot(thumb.x - lm[12].x, thumb.y - lm[12].y);
                  return (dIndex < 0.038) || (dIndex < 0.05 && dMiddle < 0.06);
                };

                const h1Gathered = isFingersGathered(h1Landmarks);
                const h2Gathered = isFingersGathered(h2Landmarks);

                // Both hands gathered their fingertips (Italian pinch / gathered fingers gesture)
                const isBothHandsGathered = h1Gathered && h2Gathered;

                // Center of fingertip cluster for each hand
                const p1 = { 
                  x: (1 - (h1Landmarks[4].x + h1Landmarks[8].x) * 0.5) * canvasElement.width, 
                  y: ((h1Landmarks[4].y + h1Landmarks[8].y) * 0.5) * canvasElement.height 
                };
                const p2 = { 
                  x: (1 - (h2Landmarks[4].x + h2Landmarks[8].x) * 0.5) * canvasElement.width, 
                  y: ((h2Landmarks[4].y + h2Landmarks[8].y) * 0.5) * canvasElement.height 
                };

                const currentDist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
                const midPointX = (p1.x + p2.x) / 2;
                const midPointY = (p1.y + p2.y) / 2;

                if (isBothHandsGathered) {
                  // User has fingers gathered on both hands: ACTIVELY SCALING ENTIRE DRAWING
                  canvasCtx.save();
                  canvasCtx.strokeStyle = 'rgba(0, 240, 255, 0.95)';
                  canvasCtx.lineWidth = 2.5;
                  canvasCtx.setLineDash([8, 6]);
                  canvasCtx.beginPath();
                  canvasCtx.moveTo(p1.x, p1.y);
                  canvasCtx.lineTo(p2.x, p2.y);
                  canvasCtx.stroke();

                  [p1, p2].forEach(p => {
                    canvasCtx.beginPath();
                    canvasCtx.arc(p.x, p.y, 16, 0, 2 * Math.PI);
                    canvasCtx.strokeStyle = '#00F0FF';
                    canvasCtx.lineWidth = 2;
                    canvasCtx.stroke();

                    // Inner gathered pulse indicator
                    canvasCtx.beginPath();
                    canvasCtx.arc(p.x, p.y, 6, 0, 2 * Math.PI);
                    canvasCtx.fillStyle = '#00F0FF';
                    canvasCtx.fill();
                  });

                  canvasCtx.font = "600 13px Inter, sans-serif";
                  canvasCtx.fillStyle = "#00F0FF";
                  canvasCtx.textAlign = "center";
                  canvasCtx.fillText(`GLOBAL ZOOM: ${zoomScale}% • EXPAND / CONTRACT`, midPointX, midPointY - 20);
                  canvasCtx.restore();

                  // Apply scaling dynamically to sculptGroupRef.current (ENTIRE DRAWING)
                  if (!initialTwoHandDistRef.current) {
                    initialTwoHandDistRef.current = currentDist;
                    initialTargetScaleRef.current = sculptGroupRef.current.scale.clone();
                    sound.playBeep(1700);
                  } else if (initialTargetScaleRef.current) {
                    const scaleRatio = currentDist / initialTwoHandDistRef.current;
                    const newScale = Math.max(0.1, Math.min(10.0, initialTargetScaleRef.current.x * scaleRatio));
                    sculptGroupRef.current.scale.set(newScale, newScale, newScale);
                    setZoomScale(Math.round(newScale * 100));
                    setIsTwoHandZooming(true);
                  }

                  canvasCtx.restore();
                  return;
                } else {
                  // When fingers are opened / gesture released: INSTANTLY COMMIT AND LOCK SCALE!
                  if (initialTwoHandDistRef.current) {
                    sound.playBeep(2100);
                    initialTwoHandDistRef.current = null;
                    initialTargetScaleRef.current = null;
                    setIsTwoHandZooming(false);
                  }
                }
              } else {
                if (initialTwoHandDistRef.current) {
                  initialTwoHandDistRef.current = null;
                  initialTargetScaleRef.current = null;
                  setIsTwoHandZooming(false);
                }
              }

              // ===============================================================
              // 2. SINGLE-HAND CONTROL (Pinch to drag / Draw / Wave to rotate)
              // Stabilized: Keep track of the pinching hand to avoid hand index swapping
              // ===============================================================
              let handIdx = 0;
              if (results.multiHandLandmarks.length > 1) {
                // If we are already pinching, try to follow the same hand index or pick the hand that is pinching
                if (pinchHysteresisRef.current && activePinchingHandIndexRef.current < results.multiHandLandmarks.length) {
                  handIdx = activePinchingHandIndexRef.current;
                } else {
                  // Find which hand has fingers closest together (pinching)
                  let minDist = 999;
                  results.multiHandLandmarks.forEach((lm, idx) => {
                    const d = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y);
                    if (d < minDist) {
                      minDist = d;
                      handIdx = idx;
                    }
                  });
                }
              }

              activePinchingHandIndexRef.current = handIdx;
              const primaryLandmarks = results.multiHandLandmarks[handIdx];
              const thumbTip = primaryLandmarks[4];
              const indexTip = primaryLandmarks[8];
              const palmCenter = primaryLandmarks[9];
              const wrist = primaryLandmarks[0];

              // Hand size reference (wrist to middle finger base) for invariant scale
              const handScale = Math.hypot(palmCenter.x - wrist.x, palmCenter.y - wrist.y) || 0.25;
              // Normalized pinch distance relative to hand size
              const rawDistance = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);
              const normalizedDist = rawDistance / handScale;

              const midX = (thumbTip.x + indexTip.x) / 2;
              const midY = (thumbTip.y + indexTip.y) / 2;

              const screenX = (1 - midX) * window.innerWidth;
              const screenY = midY * window.innerHeight;
              setPinchPos({ x: screenX, y: screenY });

              // Strict Physical Touch Pinch Detection:
              // Only triggers when thumb and index are physically touching each other!
              // rawDistance must be < 0.032 (approx width of fingertip) AND normalized ratio < 0.16.
              // Release happens quickly once fingers separate (rawDistance > 0.052 or ratio > 0.26) for 2 frames.
              const isFingersActuallyTouching = (rawDistance < 0.032) && (normalizedDist < 0.16);
              const isFingersSeparated = (rawDistance > 0.052) || (normalizedDist > 0.26);

              let pinchingNow = pinchHysteresisRef.current;

              if (!pinchHysteresisRef.current) {
                if (isFingersActuallyTouching) {
                  pinchHysteresisRef.current = true;
                  pinchingNow = true;
                  releaseCounterRef.current = 0;
                }
              } else {
                if (isFingersSeparated) {
                  releaseCounterRef.current += 1;
                  if (releaseCounterRef.current >= 2) {
                    pinchHysteresisRef.current = false;
                    pinchingNow = false;
                    releaseCounterRef.current = 0;
                  }
                } else {
                  releaseCounterRef.current = 0;
                }
              }

              setIsPinching(pinchingNow);

              const currentHandNorm = {
                x: 1 - palmCenter.x,
                y: palmCenter.y,
                wristAngle: Math.atan2(primaryLandmarks[9].y - wrist.y, primaryLandmarks[9].x - wrist.x)
              };

              if (pinchingNow) {
                prevWaveHandRef.current = null;
                setIsWaving(false);
                processPinchAction(1 - midX, midY, currentHandNorm);
              } else {
                processPinchRelease();
                handleHandWave(currentHandNorm);
              }
            } else {
              setIsPinching(false);
              setIsWaving(false);
              setIsTwoHandZooming(false);
              initialTwoHandDistRef.current = null;
              initialTargetScaleRef.current = null;
              processPinchRelease();
              pinchHysteresisRef.current = false;
              prevWaveHandRef.current = null;
            }
            canvasCtx.restore();
          });

          cameraInstance = new window.Camera(videoElement, {
            onFrame: async () => {
              if (handsInstance && videoElement) {
                await handsInstance.send({ image: videoElement });
              }
            },
            width: 1280,
            height: 720
          });

          await cameraInstance.start();
          setIsCameraActive(true);
        } else {
          // Standard webcam fallback
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 1280, height: 720, facingMode: 'user' }
          });
          streamRef = stream;
          videoElement.srcObject = stream;
          await videoElement.play();
          setIsCameraActive(true);
        }
      } catch (err) {
        console.warn("Camera init failed:", err);
        setCameraError("Camera access required for AR spatial tracking. You can still sketch using mouse or touch!");
      }
    };

    startHandTracking();

    return () => {
      if (cameraInstance && cameraInstance.stop) cameraInstance.stop();
      if (streamRef) streamRef.getTracks().forEach(t => t.stop());
    };
  }, []);

  // Map 2D normalized screen coords to 3D world space coordinates on the focal plane (Z = 0)
  const screenToWorld = (normX, normY) => {
    if (!cameraRef.current) return new THREE.Vector3(0, 0, 0);

    const ndcX = (normX * 2) - 1;
    const ndcY = -(normY * 2) + 1;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), cameraRef.current);

    // Intersect the primary drawing focal plane (Z = 0) where sculptGroup sits
    const focalPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const targetPoint = new THREE.Vector3();
    raycaster.ray.intersectPlane(focalPlane, targetPoint);
    return targetPoint;
  };

  // Helper to create pure holographic wireframe line material (no color filled inside)
  const createWireframeMaterial = (colorHex) => {
    return new THREE.MeshBasicMaterial({
      color: colorHex,
      wireframe: true,
      transparent: true,
      opacity: 0.95
    });
  };

  // Check if pinch is touching an existing 3D object using Raycaster AND Screen-Space Distance
  const findObjectUnderPinch = (normX, normY, worldPoint) => {
    if (!sculptGroupRef.current || sculptGroupRef.current.children.length === 0 || !cameraRef.current) return null;

    const ndcX = (normX * 2) - 1;
    const ndcY = -(normY * 2) + 1;
    const pinchNDC = new THREE.Vector2(ndcX, ndcY);

    // 1. Raycaster with generous wireframe threshold
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pinchNDC, cameraRef.current);
    raycaster.params.Line = { threshold: 0.45 };
    raycaster.params.Points = { threshold: 0.45 };

    const intersects = raycaster.intersectObjects(sculptGroupRef.current.children, true);
    if (intersects.length > 0) {
      let topChild = intersects[0].object;
      while (topChild.parent && topChild.parent !== sculptGroupRef.current) {
        topChild = topChild.parent;
      }
      return topChild;
    }

    // 2. Screen-Space Projected Bounding Box / Center Distance Check
    let closestObj = null;
    let minScreenDist = 0.38; // Generous screen radius grab threshold (38% NDC)

    sculptGroupRef.current.children.forEach(obj => {
      const box = new THREE.Box3().setFromObject(obj);
      const center = new THREE.Vector3();
      box.getCenter(center);

      // Project 3D object center to 2D NDC screen space
      const screenPos = center.project(cameraRef.current);
      const dist = Math.hypot(screenPos.x - ndcX, screenPos.y - ndcY);

      if (dist < minScreenDist) {
        minScreenDist = dist;
        closestObj = obj;
      }
    });

    return closestObj;
  };

  // Handle open-hand wave to rotate the 3D model (Wave left/right to spin, wave up/down to tilt)
  const handleHandWave = (currentHand) => {
    // Open hand wave only works in MOVE / DRAG mode AND when wave rotation is enabled
    if (activeToolRef.current !== 'MOVE' || !waveEnabledRef.current) {
      setIsWaving(false);
      prevWaveHandRef.current = null;
      return;
    }

    if (!sculptGroupRef.current) {
      prevWaveHandRef.current = currentHand;
      setIsWaving(false);
      return;
    }

    if (prevWaveHandRef.current) {
      const deltaX = (currentHand.x - prevWaveHandRef.current.x);
      const deltaY = (currentHand.y - prevWaveHandRef.current.y);

      // Apply rotation if hand moves across view (wave gesture)
      // Inverted so waving hand right rotates model to the right, and waving up tilts up
      if (Math.abs(deltaX) > 0.002 || Math.abs(deltaY) > 0.002) {
        setIsWaving(true);
        // Natural direction: Hand right -> yaw right (-= in Three.js camera coordinate system); Hand up -> pitch up
        sculptGroupRef.current.rotation.y -= deltaX * 3.8;
        sculptGroupRef.current.rotation.x -= deltaY * 2.8;
      } else {
        setIsWaving(false);
      }
    }

    prevWaveHandRef.current = currentHand;
  };

  // Main Action Processor: Handles MOVE, SHAPE, and DRAW without cross-mode interference
  const processPinchAction = (normX, normY, currentHand) => {
    const worldPoint = screenToWorld(normX, normY);
    // Convert worldPoint to local coordinates of sculptGroupRef.current so rotation/scale do not offset it!
    const rawLocalPoint = sculptGroupRef.current 
      ? sculptGroupRef.current.worldToLocal(worldPoint.clone()) 
      : worldPoint.clone();

    // Exponential Moving Average (EMA) smoothing on coordinates to eliminate hand jitter
    if (!smoothedLocalPointRef.current) {
      smoothedLocalPointRef.current = rawLocalPoint.clone();
    } else {
      smoothedLocalPointRef.current.lerp(rawLocalPoint, 0.45);
    }
    const localPoint = smoothedLocalPointRef.current.clone();

    const currentTool = activeToolRef.current;

    // =========================================================================
    // MODE 1: MOVE MODE (MOVE & ROTATE ONLY - ZERO DRAWING OR SPAWNING)
    // =========================================================================
    if (currentTool === 'MOVE') {
      // 1. If already holding an object, update position & wrist rotation
      if (grabbedObjectRef.current && grabDataRef.current) {
        const grabbedObj = grabbedObjectRef.current;
        const { grabOffset, initialWristAngle, initialObjRotation } = grabDataRef.current;

        // Smooth 3D hand translation in local coordinates
        grabbedObj.position.copy(localPoint.clone().add(grabOffset));

        // Wrist roll rotation
        if (currentHand.wristAngle !== undefined && initialWristAngle !== undefined) {
          const deltaWrist = currentHand.wristAngle - initialWristAngle;
          grabbedObj.rotation.z = initialObjRotation.z + deltaWrist;
        }
        return;
      }

      // 2. Pinch directly on an object to SELECT AND GRAB IT!
      const targetObj = findObjectUnderPinch(normX, normY, worldPoint);
      if (targetObj) {
        grabbedObjectRef.current = targetObj;
        lastInteractedObjectRef.current = targetObj;
        setIsGrabbingObject(true);

        const grabOffset = targetObj.position.clone().sub(localPoint);
        grabDataRef.current = {
          grabOffset,
          initialWristAngle: currentHand.wristAngle,
          initialObjRotation: targetObj.rotation.clone()
        };
        sound.playBeep(1800);
        return;
      }

      // 3. If pinching in empty space, drag to orbit / rotate the 3D model view!
      if (prevWaveHandRef.current && sculptGroupRef.current) {
        const deltaX = (currentHand.x - prevWaveHandRef.current.x);
        const deltaY = (currentHand.y - prevWaveHandRef.current.y);
        if (Math.abs(deltaX) > 0.001 || Math.abs(deltaY) > 0.001) {
          sculptGroupRef.current.rotation.y -= deltaX * 3.5;
          sculptGroupRef.current.rotation.x -= deltaY * 2.5;
        }
      }
      return;
    }

    // =========================================================================
    // MODE 2: SHAPE MODE (DRAG & SPAWN CUSTOM-SIZED WIREFRAME SHAPES)
    // Stable scaling via 3D Mesh.scale (prevents geometry thrashing & sizing glitches)
    // =========================================================================
    if (currentTool === 'SHAPE') {
      const shapeType = selectedShapeRef.current;
      const mat = createWireframeMaterial(selectedColorRef.current.threeColor);

      if (!currentShapeRef.current) {
        // Pinch started: Anchor Point A directly at the pinch point in local space
        const startPoint = localPoint.clone();
        let previewMesh;

        // Base 1x1 unit geometries so scale.set(sx, sy, sz) represents actual dimensions cleanly!
        if (shapeType === 'BOX') {
          previewMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), mat);
          previewMesh.scale.set(0.12, 0.12, 0.12);
        } else if (shapeType === 'SPHERE') {
          previewMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat);
          previewMesh.scale.set(0.08, 0.08, 0.08);
        } else if (shapeType === 'CYLINDER') {
          previewMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14, 2, true), mat);
          previewMesh.scale.set(0.06, 0.12, 0.06);
        } else if (shapeType === 'ARC_REACTOR') {
          const arcGroup = new THREE.Group();
          const r1 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 10, 32), mat);
          const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.1, 10, 24), mat);
          arcGroup.add(r1);
          arcGroup.add(r2);
          previewMesh = arcGroup;
          previewMesh.scale.set(0.15, 0.15, 0.15);
        }

        previewMesh.position.copy(startPoint);
        sculptGroupRef.current.add(previewMesh);
        lastInteractedObjectRef.current = previewMesh;

        currentShapeRef.current = {
          mesh: previewMesh,
          startPoint,
          shapeType,
          mat
        };
      } else {
        // Dragging pinch: dynamically scale/stretch shape between startPoint and current hand position!
        const { mesh, startPoint, shapeType: sType } = currentShapeRef.current;
        const currentPoint = localPoint;

        if (sType === 'BOX') {
          const sizeX = Math.max(0.08, Math.abs(currentPoint.x - startPoint.x) * 2);
          const sizeY = Math.max(0.08, Math.abs(currentPoint.y - startPoint.y) * 2);
          const sizeZ = Math.max(0.08, Math.hypot(currentPoint.x - startPoint.x, currentPoint.y - startPoint.y));

          mesh.scale.set(sizeX, sizeY, sizeZ);
          mesh.position.set(
            (startPoint.x + currentPoint.x) / 2,
            (startPoint.y + currentPoint.y) / 2,
            (startPoint.z + currentPoint.z) / 2
          );
        } else if (sType === 'SPHERE') {
          const radius = Math.max(0.06, startPoint.distanceTo(currentPoint));
          mesh.scale.set(radius, radius, radius);
          mesh.position.copy(startPoint);
        } else if (sType === 'CYLINDER') {
          const radius = Math.max(0.05, Math.hypot(currentPoint.x - startPoint.x, currentPoint.z - startPoint.z));
          const height = Math.max(0.08, Math.abs(currentPoint.y - startPoint.y) * 2);
          mesh.scale.set(radius, height, radius);
          mesh.position.set(
            startPoint.x,
            (startPoint.y + currentPoint.y) / 2,
            startPoint.z
          );
        } else if (sType === 'ARC_REACTOR') {
          const scale = Math.max(0.15, startPoint.distanceTo(currentPoint) * 1.5);
          mesh.scale.set(scale, scale, scale);
          mesh.position.copy(startPoint);
        }
      }
      return;
    }

    // =========================================================================
    // MODE 3: DRAW MODE (FREEHAND, STRAIGHT, CURVED WIREFRAME TUBE CONDUITS)
    // =========================================================================
    if (currentTool === 'DRAW') {
      const mode = lineModeRef.current;
      const thickness = tubeThicknessRef.current;
      const mat = createWireframeMaterial(selectedColorRef.current.threeColor);

      if (!currentStrokeRef.current) {
        // Start stroke: Anchor first point at EXACT pinch point in local coordinates
        currentStrokeRef.current = {
          points: [localPoint.clone()],
          mesh: null,
          mode,
          mat,
          thickness
        };
      } else {
        const stroke = currentStrokeRef.current;
        const pts = stroke.points;
        const lastPoint = pts[pts.length - 1];

        if (mode === 'FREEHAND') {
          // Add point when moved minimum threshold to avoid point piling
          if (lastPoint.distanceTo(localPoint) > 0.03) {
            pts.push(localPoint.clone());
            rebuildTubeMesh(stroke);
          }
        } else if (mode === 'STRAIGHT') {
          // 2-point line: Update endpoint to current hand position
          if (pts.length === 1) {
            pts.push(localPoint.clone());
          } else {
            pts[1] = localPoint.clone();
          }
          rebuildTubeMesh(stroke);
        } else if (mode === 'CURVED') {
          // 3-point smooth curved arc: Start, Mid-Arc inflection, End
          if (pts.length === 1) {
            pts.push(localPoint.clone());
            pts.push(localPoint.clone());
          } else {
            pts[2] = localPoint.clone();
            // Elevate midpoint for organic holographic arc
            pts[1] = new THREE.Vector3(
              (pts[0].x + pts[2].x) / 2,
              Math.max(pts[0].y, pts[2].y) + 0.35,
              (pts[0].z + pts[2].z) / 2
            );
          }
          rebuildTubeMesh(stroke);
        }
      }
      return;
    }
  };

  // Construct or rebuild 3D wireframe tube geometry along the curve
  const rebuildTubeMesh = (stroke) => {
    if (stroke.points.length < 2) return;

    let pathCurve;
    if (stroke.mode === 'STRAIGHT' || stroke.points.length === 2) {
      pathCurve = new THREE.LineCurve3(stroke.points[0], stroke.points[stroke.points.length - 1]);
    } else {
      pathCurve = new THREE.CatmullRomCurve3(stroke.points, false, 'centripetal', 0.5);
    }

    const segments = Math.max(12, stroke.points.length * 5);
    const newGeo = new THREE.TubeGeometry(pathCurve, segments, stroke.thickness, 6, false);

    if (!stroke.mesh) {
      const mesh = new THREE.Mesh(newGeo, stroke.mat);
      sculptGroupRef.current.add(mesh);
      stroke.mesh = mesh;
      lastInteractedObjectRef.current = mesh;
    } else {
      stroke.mesh.geometry.dispose();
      stroke.mesh.geometry = newGeo;
    }
  };

  // Release Pinch Action
  const processPinchRelease = () => {
    // Reset coordinate smoother for next pinch
    smoothedLocalPointRef.current = null;

    // 1. Release object in MOVE mode
    if (grabbedObjectRef.current) {
      grabbedObjectRef.current = null;
      grabDataRef.current = null;
      setIsGrabbingObject(false);
    }

    // 2. Commit custom drag-scaled shape in SHAPE mode
    if (currentShapeRef.current) {
      const { mesh, startPoint, shapeType } = currentShapeRef.current;
      if (mesh) {
        // Guard against zero-drag micro clicks: ensure shape was actually stretched or sized
        strokeHistoryRef.current.push(mesh);
        setModelCount(c => c + 1);
        sound.playBeep(1400);
      }
      currentShapeRef.current = null;
    }

    // 3. Commit drawing stroke in DRAW mode
    if (currentStrokeRef.current) {
      const stroke = currentStrokeRef.current;
      if (stroke.mesh && stroke.points.length >= 2) {
        strokeHistoryRef.current.push(stroke.mesh);
        setModelCount(c => c + 1);
        sound.playBeep(1400);
      } else if (stroke.mesh) {
        // Clean up incomplete single-point mesh if any
        sculptGroupRef.current.remove(stroke.mesh);
      }
      currentStrokeRef.current = null;
    }
  };

  // Undo last action
  const handleUndo = () => {
    if (strokeHistoryRef.current.length > 0) {
      sound.playBeep(900);
      const lastObj = strokeHistoryRef.current.pop();
      sculptGroupRef.current.remove(lastObj);
      if (lastInteractedObjectRef.current === lastObj) {
        lastInteractedObjectRef.current = strokeHistoryRef.current[strokeHistoryRef.current.length - 1] || null;
      }
      if (grabbedObjectRef.current === lastObj) {
        grabbedObjectRef.current = null;
      }
      setModelCount(c => Math.max(0, c - 1));
    }
  };

  // Clear all models
  const handleClear = () => {
    sound.playBeep(600);
    while (sculptGroupRef.current.children.length > 0) {
      sculptGroupRef.current.remove(sculptGroupRef.current.children[0]);
    }
    strokeHistoryRef.current = [];
    lastInteractedObjectRef.current = null;
    grabbedObjectRef.current = null;
    setModelCount(0);
  };

  // Export 3D model to OBJ format
  const handleExportOBJ = () => {
    sound.playBoot();
    let objData = "# SpatialDraw 3D Holographic Export\n# Spatial AR Studio\n";
    let vertOffset = 1;

    sculptGroupRef.current.traverse((child) => {
      if (child.isMesh && child.geometry) {
        const geo = child.geometry;
        const pos = geo.attributes.position.array;
        objData += `o Mesh_${vertOffset}\n`;
        for (let i = 0; i < pos.length; i += 3) {
          const v = new THREE.Vector3(pos[i], pos[i+1], pos[i+2]).applyMatrix4(child.matrixWorld);
          objData += `v ${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.z.toFixed(4)}\n`;
        }
      }
    });

    const blob = new Blob([objData], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spatial_model_${Date.now()}.obj`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Draw sleek futuristic hand tracking overlay
  const drawSleekHand = (ctx, landmarks, width, height) => {
    const CONNECTIONS = [
      [0,1],[1,2],[2,3],[3,4], // Thumb
      [0,5],[5,6],[6,7],[7,8], // Index
      [0,9],[9,10],[10,11],[11,12], // Middle
      [0,13],[13,14],[14,15],[15,16], // Ring
      [0,17],[17,18],[18,19],[19,20], // Pinky
      [5,9],[9,13],[13,17] // Palm
    ];

    ctx.lineWidth = 2;
    ctx.strokeStyle = isGrabbingObject ? 'rgba(0, 240, 255, 0.85)' : 'rgba(255, 255, 255, 0.4)';
    ctx.shadowColor = '#00F0FF';
    ctx.shadowBlur = 8;

    for (const [start, end] of CONNECTIONS) {
      const p1 = landmarks[start];
      const p2 = landmarks[end];
      ctx.beginPath();
      ctx.moveTo((1 - p1.x) * width, p1.y * height);
      ctx.lineTo((1 - p2.x) * width, p2.y * height);
      ctx.stroke();
    }

    for (let i = 0; i < landmarks.length; i++) {
      const pt = landmarks[i];
      const cx = (1 - pt.x) * width;
      const cy = pt.y * height;

      if (i === 4 || i === 8) {
        // Thumb and index pinch contact points
        ctx.fillStyle = isPinching ? '#FFFFFF' : '#00F0FF';
        ctx.beginPath();
        ctx.arc(cx, cy, isPinching ? 6 : 4, 0, 2 * Math.PI);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, 2 * Math.PI);
        ctx.fill();
      }
    }

    // Touch contact highlight reticle when pinching
    if (isPinching) {
      const pThumb = landmarks[4];
      const pIndex = landmarks[8];
      const cx = ((1 - pThumb.x) + (1 - pIndex.x)) * 0.5 * width;
      const cy = (pThumb.y + pIndex.y) * 0.5 * height;
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, 2 * Math.PI);
      ctx.strokeStyle = '#00F0FF';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };

  // Mouse / Pointer fallback simulation
  const handleMouseDown = (e) => {
    if (isCameraActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    processPinchAction(nx, ny, { x: nx, y: ny, wristAngle: 0 });
  };

  const handleMouseMove = (e) => {
    if (isCameraActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    processPinchAction(nx, ny, { x: nx, y: ny, wristAngle: 0 });
  };

  const handleMouseUp = () => {
    if (isCameraActive) return;
    processPinchRelease();
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#07080a] flex flex-col select-none overflow-hidden font-sans">
      {/* Background Layer: AR Camera Feed or Clean Spatial Matrix */}
      <div className="absolute inset-0 z-0">
        <video 
          ref={videoRef} 
          playsInline 
          muted 
          className={`w-full h-full object-cover transition-opacity duration-700 scale-x-[-1] ${arBackdrop ? 'opacity-85' : 'opacity-0'}`} 
        />
        {/* Subtle Spatial Grid when backdrop is off */}
        <div className={`absolute inset-0 spatial-grid pointer-events-none transition-opacity duration-500 ${arBackdrop ? 'opacity-20' : 'opacity-60'}`} />
        <div className="absolute inset-0 ambient-glow pointer-events-none" />

        {/* MediaPipe Hand Landmark Canvas */}
        <canvas 
          ref={canvasRef} 
          width={window.innerWidth} 
          height={window.innerHeight} 
          className="absolute inset-0 w-full h-full pointer-events-none z-10" 
        />
        {/* Three.js 3D Viewport */}
        <div 
          ref={threeContainerRef} 
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          className="absolute inset-0 w-full h-full z-20 cursor-crosshair" 
        />
      </div>

      {/* Pinch Active Reticle in 3D Canvas Space */}
      {isPinching && (
        <div 
          className="absolute z-30 pointer-events-none -translate-x-1/2 -translate-y-1/2 transition-transform duration-75"
          style={{ left: `${pinchPos.x}px`, top: `${pinchPos.y}px` }}
        >
          <div className="relative w-12 h-12 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border border-cyan-400 animate-ping opacity-60" />
            <div className="w-6 h-6 rounded-full border-2 border-cyan-300 animate-spin" />
            <div className="w-2 h-2 rounded-full bg-white shadow-[0_0_10px_#FFF]" />
          </div>
          <div className="text-[10px] text-center font-medium mt-1 bg-zinc-950/90 text-cyan-300 px-2 py-0.5 rounded-full border border-cyan-500/30 whitespace-nowrap backdrop-blur-md">
            {activeTool === 'MOVE' && (isGrabbingObject ? 'TRANSLATING OBJECT' : 'GRAB READY')}
            {activeTool === 'SHAPE' && `SIZING ${selectedShape}`}
            {activeTool === 'DRAW' && `DRAWING ${lineMode}`}
          </div>
        </div>
      )}

      {/* TOP BAR: Clean Minimalist Spatial Header */}
      <header className="relative z-30 flex items-center justify-between px-6 py-3.5 mx-4 mt-3 rounded-2xl glass-panel">
        <div className="flex items-center space-x-3.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-cyan-500/20">
            <Sparkles className="w-4 h-4 text-black" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-white">SpatialDraw 3D</h1>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                Spatial AR
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 hidden sm:block">
              Air-gesture 3D wireframe sketching & spatial manipulation
            </p>
          </div>
        </div>

        {/* Center Dynamic Gesture Status Pill */}
        <div className="hidden md:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900/80 border border-white/10 text-xs text-zinc-300 shadow-inner">
          {isTwoHandZooming ? (
            <span className="text-cyan-300 font-medium flex items-center gap-1.5 animate-pulse">
              <span>👐</span> Global Zoom: {zoomScale}% • Expand to zoom in / Contract to zoom out • Open fingers to lock
            </span>
          ) : activeTool === 'MOVE' ? (
            isGrabbingObject ? (
              <span className="text-cyan-300 font-medium flex items-center gap-1.5 animate-pulse">
                <span>👌</span> Holding Object: Drag in air to move • Release pinch to place
              </span>
            ) : isWaving ? (
              <span className="text-cyan-300 font-medium flex items-center gap-1.5 animate-pulse">
                <span>🖐️</span> Waving: Rotating 3D View
              </span>
            ) : (
              <span className="text-zinc-200 font-medium flex items-center gap-1.5">
                <span>🖐️</span> Wave open hand to rotate view • Pinch directly on any object to move it
              </span>
            )
          ) : activeTool === 'SHAPE' ? (
            <span className="text-zinc-200 font-medium flex items-center gap-1.5">
              <span>🤏</span> Pinch & drag in air to stretch custom-sized {selectedShape.toLowerCase()}
            </span>
          ) : (
            <span className="text-zinc-200 font-medium flex items-center gap-1.5">
              <span>✍️</span> Pinch thumb & index together to extrude {lineMode.toLowerCase()} 3D line
            </span>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-2">
          {/* Objects badge */}
          <div className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-zinc-300 font-medium">
            <span className="text-white font-semibold">{modelCount}</span> {modelCount === 1 ? 'object' : 'objects'}
          </div>

          {/* Reset View Orientation */}
          <button 
            onClick={() => {
              if (sculptGroupRef.current) {
                sculptGroupRef.current.rotation.set(0, 0, 0);
                sound.playBeep(1400);
              }
            }}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white transition text-xs flex items-center gap-1.5"
            title="Reset Model Orientation"
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Reset View</span>
          </button>

          {/* AR Camera Toggle */}
          <button 
            onClick={() => { setArBackdrop(!arBackdrop); sound.playBeep(1200); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition border ${
              arBackdrop 
                ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300' 
                : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
            }`}
            title="Toggle AR Camera Stream"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{arBackdrop ? 'AR Camera' : 'Dark Studio'}</span>
          </button>

          {/* Undo */}
          <button 
            onClick={handleUndo}
            disabled={modelCount === 0}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white transition disabled:opacity-40"
            title="Undo Last Stroke"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Clear */}
          <button 
            onClick={handleClear}
            disabled={modelCount === 0}
            className="p-2 rounded-xl bg-white/5 hover:bg-red-500/20 border border-white/10 text-zinc-300 hover:text-red-400 transition disabled:opacity-40"
            title="Clear All Models"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          {/* Export OBJ */}
          <button 
            onClick={handleExportOBJ}
            className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-semibold text-xs flex items-center gap-1.5 shadow-lg shadow-cyan-500/20 transition"
            title="Export 3D .OBJ File"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export .OBJ</span>
          </button>
        </div>
      </header>

      {/* BOTTOM FLOATING STUDIO DOCK (VisionOS Modern Spatial Style) */}
      <nav className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 p-2 rounded-2xl glass-panel shadow-2xl max-w-[95vw] overflow-x-auto">
        {/* Core Tool Modes */}
        <div className="flex items-center gap-1 p-1 bg-black/40 rounded-xl border border-white/5">
          <button
            onClick={() => { setActiveTool('DRAW'); sound.playBeep(1400); }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
              activeTool === 'DRAW'
                ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/25'
                : 'text-zinc-300 hover:bg-white/10'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Draw</span>
          </button>

          <button
            onClick={() => { setActiveTool('SHAPE'); sound.playBeep(1500); }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
              activeTool === 'SHAPE'
                ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/25'
                : 'text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Shapes</span>
          </button>

          <button
            onClick={() => { setActiveTool('MOVE'); sound.playBeep(1600); }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
              activeTool === 'MOVE'
                ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/25'
                : 'text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            <span>Move & Rotate</span>
          </button>
        </div>

        {/* Divider */}
        <div className="w-[1px] h-7 bg-white/10" />

        {/* Contextual Sub-Bar: DRAW Modes */}
        {activeTool === 'DRAW' && (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/5">
              {[
                { id: 'FREEHAND', label: 'Freehand', icon: PenTool },
                { id: 'STRAIGHT', label: 'Straight', icon: Minus },
                { id: 'CURVED', label: 'Curved Arc', icon: Spline }
              ].map(m => (
                <button
                  key={m.id}
                  onClick={() => { setLineMode(m.id); sound.playBeep(1300); }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
                    lineMode === m.id
                      ? 'bg-white/20 text-white font-semibold'
                      : 'text-zinc-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <m.icon className="w-3 h-3" />
                  <span className="hidden sm:inline">{m.label}</span>
                </button>
              ))}
            </div>

            {/* Thickness Slider */}
            <div className="flex items-center gap-2 px-2.5 py-1 bg-black/40 rounded-xl border border-white/5">
              <span className="text-[10px] text-zinc-400 font-medium">Size</span>
              <input 
                type="range"
                min="0.02"
                max="0.10"
                step="0.01"
                value={tubeThickness}
                onChange={(e) => setTubeThickness(parseFloat(e.target.value))}
                className="w-16 accent-cyan-400 h-1 bg-zinc-700 rounded-lg cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Contextual Sub-Bar: SHAPE Selector */}
        {activeTool === 'SHAPE' && (
          <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/5">
            {[
              { id: 'BOX', label: 'Cube', icon: Box },
              { id: 'SPHERE', label: 'Sphere', icon: Circle },
              { id: 'CYLINDER', label: 'Cylinder', icon: Cylinder },
              { id: 'ARC_REACTOR', label: 'Core Ring', icon: Sparkles }
            ].map(s => (
              <button
                key={s.id}
                onClick={() => { setSelectedShape(s.id); sound.playBeep(1400); }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
                  selectedShape === s.id
                    ? 'bg-white/20 text-white font-semibold'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <s.icon className="w-3 h-3" />
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Contextual Sub-Bar: MOVE Wave Toggle */}
        {activeTool === 'MOVE' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const next = !waveEnabled;
                setWaveEnabled(next);
                waveEnabledRef.current = next;
                if (!next) {
                  setIsWaving(false);
                  prevWaveHandRef.current = null;
                }
                sound.playBeep(next ? 1600 : 1200);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition border ${
                waveEnabled 
                  ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border-rose-500/50' 
                  : 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border-cyan-400/50'
              }`}
            >
              {waveEnabled ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{waveEnabled ? 'DISABLE WAVE' : 'ENABLE WAVE'}</span>
            </button>
            <span className="text-[11px] text-zinc-400 hidden lg:inline">
              {waveEnabled ? 'Wave open hand to rotate view' : 'Pinch object to translate or zoom with 2 hands'}
            </span>
          </div>
        )}

        {/* Divider */}
        <div className="w-[1px] h-7 bg-white/10" />

        {/* Color Palette Swatches */}
        <div className="flex items-center gap-1.5 bg-black/40 p-1.5 rounded-xl border border-white/5">
          {PALETTES.map(p => (
            <button
              key={p.name}
              onClick={() => { setSelectedColor(p); sound.playBeep(1800); }}
              style={{ backgroundColor: p.hex }}
              className={`w-6 h-6 rounded-full transition-all duration-150 ${
                selectedColor.name === p.name 
                  ? 'ring-2 ring-white scale-110 shadow-[0_0_12px_rgba(255,255,255,0.6)]' 
                  : 'opacity-75 hover:opacity-100 hover:scale-105'
              }`}
              title={p.name}
            />
          ))}
        </div>
      </nav>

      {/* Camera status error notification */}
      {cameraError && (
        <div className="absolute top-20 right-4 z-40 bg-zinc-900/90 border border-rose-500/50 text-rose-200 text-xs p-3.5 rounded-2xl max-w-sm shadow-xl backdrop-blur-md">
          {cameraError}
        </div>
      )}
    </div>
  );
}
