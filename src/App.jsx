import React from 'react';
import HoloSculptor from './components/HoloSculptor';

export default function App() {
  return (
    <main className="relative w-screen h-screen bg-[#07080a] overflow-hidden select-none">
      {/* Primary Spatial AR 3D Drawing Studio */}
      <HoloSculptor />
    </main>
  );
}
