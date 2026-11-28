# SpatialDraw 3D — AR Air-Gesture 3D Sculptor & Spatial Studio

**SpatialDraw 3D** is a web-based Augmented Reality (AR) spatial creation suite that turns your webcam into a gesture-controlled 3D sculpting canvas. Powered by **MediaPipe Hands** and **Three.js**, it allows users to draw, extrude, size, and manipulate glowing 3D wireframe models in physical air space using natural hand gestures.

---

## 🌟 Features

- **👌 True Physical Pinch Air-Drawing**: Pinch your index finger and thumb together in front of your camera to extrude glowing 3D wireframe tubes directly into 3D space.
- **📐 Interactive 3D Primitive Spawner**: Pinch and stretch in the air to define custom dimensions for **Cubes**, **Spheres**, **Cylinders**, and multi-ring **Arc Reactor cores**.
- **🖐️ Open-Hand Wave Orbit**: Wave your open hand left/right or up/down to rotate and inspect your 3D creations from any angle.
- **👐 Two-Hand Global Zoom**: Gather fingertips on both hands and expand or contract the distance between your hands to scale the entire 3D scene smoothly.
- **✨ 3D Object Grab & Wrist Roll**: Pinch directly on any object to pick it up, translate it in 3D space, and rotate it using your wrist's roll angle.
- **💾 Wavefront .OBJ Export**: Download your spatial creations as standard `.obj` files ready for Blender, Maya, Unreal Engine, or 3D printing.
- **🎨 Sci-Fi HUD & Holographic Palettes**: Real-time synthesized Web Audio sound effects, customizable wireframe materials, and camera backdrop toggles.

---

## 🔬 How It Works (Under the Hood)

```
       [ Webcam Video Stream ]
                  │
                  ▼
   [ MediaPipe Hands ML Model ]
   (Tracks 21 3D finger landmarks)
                  │
                  ▼
    [ Gesture & Spatial Pipeline ]
    ├── Hand-scale normalized pinch detection (with hysteresis)
    ├── Exponential Moving Average (EMA) coordinate smoothing
    ├── Screen NDC to 3D World Space raycasting (Z = 0 focal plane)
    └── Two-hand distance tracking for global scale
                  │
                  ▼
      [ Three.js WebGL Engine ]
    ├── TubeGeometry & Catmull-Rom splines for strokes
    ├── Procedural parametric wireframe meshes
    ├── Raycaster & Screen-space threshold object selection
    └── Stationary world group with 60 FPS animation loop
```

### 1. Computer Vision & Landmark Tracking
- The browser accesses the user's webcam and feeds frames into **MediaPipe Hands** running via WebAssembly in real-time.
- For each hand, MediaPipe extracts 21 3D skeletal landmarks (XYZ normalized coordinates).

### 2. Physical Pinch & Hysteresis Filtering
- To prevent accidental triggers or trembling, the distance between **Landmark 4** (Thumb Tip) and **Landmark 8** (Index Tip) is calculated and normalized against the user's hand size (distance between wrist and middle finger base).
- A stateful **hysteresis loop** requires the fingers to make physical contact ($d < \text{threshold}$) to start an action, and requires separation across multiple consecutive frames to trigger release.
- Raw hand positions are smoothed using an **Exponential Moving Average (EMA)** filter to produce stable strokes.

### 3. Screen-to-World Coordinate Transformation
- 2D camera coordinates are mapped into Normalized Device Coordinates (NDC) ranging from `[-1, 1]`.
- A Three.js `Raycaster` intersects the primary focal plane ($Z = 0$).
- Points are translated into the local coordinate matrix of the master scene group (`sculptGroup`), allowing users to rotate or zoom the scene without distorting coordinates.

### 4. Real-time 3D Tube Extrusion
- Freehand lines sample smoothed 3D points above a minimum distance threshold.
- The sampled points form a `THREE.CatmullRomCurve3` centripetal spline.
- A `THREE.TubeGeometry` is generated dynamically and mapped with a translucent wireframe `MeshBasicMaterial`.

---

## 🎮 Hand Gestures & Controls

| Gesture | Action |
| :--- | :--- |
| **Pinch (Thumb + Index)** | Draw in **DRAW** mode, scale shape in **SHAPE** mode, or grab object in **MOVE** mode. |
| **Wave Open Hand** | Rotate / orbit the 3D model view in air (in **MOVE** mode). |
| **Pinch on Object + Rotate Wrist** | Translates the targeted object and rolls it matching your hand's angle. |
| **Two Hands Gathered (Apart / Together)** | Scales the global scene (**Global Zoom**). Open fingers to lock scale. |
| **Mouse / Touch Drag** | Desktop/mobile fallback if webcam is unavailable. |

---

## 🛠️ Tech Stack

- **Frontend**: [React 18](https://react.dev/) + [Vite](https://vitejs.dev/)
- **3D Graphics**: [Three.js](https://threejs.org/)
- **Vision AI**: [Google MediaPipe Hands](https://developers.google.com/mediapipe/solutions/vision/hand_landmarker)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Audio**: Web Audio API (procedural frequency synthesizers)

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher recommended)
- Modern web browser with WebGL and Webcam permissions (Chrome, Edge, Firefox, Brave)

### Installation
```bash
# Clone the repository
git clone https://github.com/Tejuswarrior/SpatialDraw.git

# Enter project directory
cd SpatialDraw

# Install dependencies
npm install

# Start local development server
npm run dev
```

Visit `http://localhost:3000` (or the port indicated in your terminal) and allow camera access.

### Production Build
```bash
npm run build
npm run preview
```

---

## 📄 License
MIT License. Feel free to use, modify, and build upon this project.
