import React, { useState, useEffect, useRef } from 'react';
import { 
  Mic, 
  MicOff, 
  Send, 
  Box, 
  Volume2, 
  VolumeX, 
  Power, 
  Activity, 
  Cpu, 
  Key, 
  Radio, 
  Sparkles,
  Zap,
  HelpCircle,
  Clock
} from 'lucide-react';
import { sound } from '../services/soundFx';

export default function JarvisHUD({
  state,
  onWake,
  onStandby,
  onOpen3D,
  audioLevel,
  clapThreshold,
  onClapSensitivityChange,
  isListeningMic,
  onToggleMic,
  onSimulateClap,
  onAskAI,
  chatHistory,
  isSpeaking,
  geminiKey,
  onSaveGeminiKey,
}) {
  const [inputText, setInputText] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [tempApiKey, setTempApiKey] = useState(geminiKey || '');
  const [clockTime, setClockTime] = useState(new Date().toLocaleTimeString());
  const chatScrollRef = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setClockTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatHistory]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onAskAI(inputText.trim());
    setInputText('');
  };

  const isStandby = state === 'STANDBY';

  return (
    <div className="absolute inset-0 z-30 pointer-events-none flex flex-col justify-between p-4 md:p-6 font-mono text-white select-none">
      
      {/* ================= TOP HEADER HUD ================= */}
      <div className="flex items-start justify-between w-full pointer-events-auto">
        {/* Left Telemetry: Stark OS & Arc Power */}
        <div className="hud-panel p-3.5 rounded-xl flex items-center space-x-4 border border-jarvis-gold/40">
          <div className="relative flex items-center justify-center">
            <div className={`w-8 h-8 rounded-full border-2 border-jarvis-gold flex items-center justify-center ${isStandby ? 'opacity-40' : 'animate-spin-slow'}`}>
              <div className="w-4 h-4 rounded-full bg-jarvis-amber" />
            </div>
            {!isStandby && (
              <div className="absolute w-10 h-10 rounded-full border border-jarvis-cyan/60 animate-ping opacity-60" />
            )}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-['Orbitron'] font-bold text-sm tracking-wider text-jarvis-gold gold-glow">
                J.A.R.V.I.S.
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-jarvis-amber/20 text-jarvis-amber border border-jarvis-amber/40">
                MARK VII // OS 4.9
              </span>
            </div>
            <div className="text-[10px] text-gray-400 flex items-center space-x-2 mt-0.5">
              <span>POWER: <strong className="text-jarvis-gold">99.4% ARC</strong></span>
              <span>•</span>
              <span className={isStandby ? 'text-amber-500' : 'text-emerald-400'}>
                STATUS: {state}
              </span>
            </div>
          </div>
        </div>

        {/* Center Mode Banner (Standby vs Online) */}
        {isStandby ? (
          <div className="hud-panel px-6 py-2.5 rounded-full border-2 border-jarvis-amber/60 bg-black/80 flex items-center space-x-3 animate-pulse">
            <div className="w-2.5 h-2.5 rounded-full bg-jarvis-amber" />
            <span className="text-xs text-jarvis-amber font-['Orbitron'] tracking-widest font-bold">
              STANDBY MODE // SAY "WAKE UP JARVIS"
            </span>
          </div>
        ) : (
          <div className="hidden md:flex hud-panel px-5 py-2 rounded-full border border-jarvis-gold/30 bg-black/60 items-center space-x-4 text-xs text-jarvis-gold/80">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-jarvis-gold" />
              {clockTime}
            </span>
            <span className="text-gray-600">|</span>
            <span className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              NEURAL MATRIX: 100%
            </span>
            <span className="text-gray-600">|</span>
            <button 
              onClick={onOpen3D}
              className="text-jarvis-cyan hover:underline flex items-center gap-1 font-bold"
            >
              <Box className="w-3.5 h-3.5" />
              BUILD 3D MODEL
            </button>
          </div>
        )}

        {/* Right Action Tools: API Key, Standby Toggle, Sound */}
        <div className="flex items-center space-x-2">
          {/* Quick 3D Launcher */}
          {!isStandby && (
            <button
              onClick={() => { sound.playBoot(); onOpen3D(); }}
              className="hud-panel px-3.5 py-2 rounded-lg text-xs font-['Orbitron'] tracking-wider text-jarvis-gold border border-jarvis-gold/60 hover:bg-jarvis-gold/20 flex items-center gap-2 transition"
              title="Launch AR 3D Sculptor"
            >
              <Box className="w-4 h-4 text-jarvis-cyan" />
              <span className="hidden sm:inline">3D BUILDER</span>
            </button>
          )}

          {/* Standby / Wake Toggle */}
          <button
            onClick={() => {
              if (isStandby) {
                onWake();
              } else {
                onStandby();
              }
            }}
            className={`hud-panel p-2.5 rounded-lg border transition ${
              isStandby 
                ? 'border-jarvis-amber text-jarvis-amber hover:bg-jarvis-amber/20' 
                : 'border-jarvis-gold/40 text-gray-300 hover:text-jarvis-gold hover:border-jarvis-gold'
            }`}
            title={isStandby ? 'Wake Up Jarvis' : 'Enter Standby'}
          >
            <Power className="w-4 h-4" />
          </button>

          {/* Settings / API Key */}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="hud-panel p-2.5 rounded-lg border border-jarvis-gold/40 text-gray-300 hover:text-jarvis-gold hover:border-jarvis-gold transition"
            title="Configure Gemini API & Diagnostics"
          >
            <Key className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Settings Modal (Gemini API Key & Clap Calibration) */}
      {showSettings && (
        <div className="self-center my-auto hud-panel p-6 rounded-2xl border-2 border-jarvis-gold/60 bg-black/90 w-full max-w-md z-50 pointer-events-auto shadow-2xl">
          <div className="flex justify-between items-center mb-4 pb-2 border-b border-jarvis-gold/30">
            <h3 className="font-['Orbitron'] text-sm font-bold text-jarvis-gold flex items-center gap-2">
              <Cpu className="w-4 h-4 text-jarvis-cyan" />
              JARVIS CONFIGURATION MATRIX
            </h3>
            <button onClick={() => setShowSettings(false)} className="text-gray-400 hover:text-white">✕</button>
          </div>

          {/* Gemini API Key */}
          <div className="space-y-2 mb-4">
            <label className="text-xs text-gray-300 block">
              Google Gemini API Key (Optional - for unrestricted live AI):
            </label>
            <input
              type="password"
              value={tempApiKey}
              onChange={(e) => setTempApiKey(e.target.value)}
              placeholder="Paste your Gemini API Key here..."
              className="w-full px-3 py-2 bg-black/70 border border-jarvis-gold/40 rounded text-xs text-jarvis-gold focus:outline-none focus:border-jarvis-gold"
            />
            <p className="text-[10px] text-gray-400">
              Without an API key, JARVIS uses built-in smart computational intelligence and lore responses!
            </p>
          </div>

          {/* Voice Wake-up Telemetry */}
          <div className="space-y-2 mb-6 bg-black/50 p-3 rounded-lg border border-jarvis-amber/30">
            <div className="flex justify-between text-xs">
              <span className="text-gray-300">Voice Wake Detection:</span>
              <span className="text-jarvis-gold font-bold">ACTIVE (ONLINE)</span>
            </div>
            <p className="text-[10px] text-gray-400">
              J.A.R.V.I.S. recognizes: "Wake up Jarvis", "Hey Jarvis", "Wake up", and "Jarvis".
            </p>
          </div>

          <div className="flex justify-end space-x-2">
            <button
              onClick={() => {
                onSaveGeminiKey(tempApiKey);
                setShowSettings(false);
                sound.playBeep();
              }}
              className="px-4 py-1.5 bg-jarvis-gold text-black font-bold text-xs rounded hover:bg-yellow-400 transition"
            >
              SAVE CONFIGURATION
            </button>
          </div>
        </div>
      )}

      {/* ================= CENTER STANDBY CALLOUT OVERLAY ================= */}
      {isStandby && (
        <div className="self-center my-auto flex flex-col items-center justify-center pointer-events-auto space-y-4 max-w-md text-center">
          <div className="relative w-28 h-28 flex items-center justify-center cursor-pointer" onClick={onWake}>
            <div className="absolute inset-0 rounded-full border-2 border-jarvis-amber/40 animate-ping opacity-40" />
            <div className="w-20 h-20 rounded-full border border-jarvis-gold/60 flex items-center justify-center bg-black/40 backdrop-blur-sm shadow-[0_0_30px_rgba(245,158,11,0.3)] hover:scale-105 transition">
              <Mic className="w-8 h-8 text-jarvis-amber animate-pulse" />
            </div>
          </div>

          <div>
            <h2 className="text-xl md:text-2xl font-bold font-['Orbitron'] text-jarvis-gold tracking-widest gold-glow">
              J.A.R.V.I.S. IS ON STANDBY
            </h2>
            <p className="text-xs text-gray-300 mt-1 max-w-sm">
              Listening for voice command: Speak <strong className="text-jarvis-cyan font-bold">"Wake up Jarvis"</strong> or <strong className="text-jarvis-gold font-bold">"Hey Jarvis"</strong> into your microphone, or click below.
            </p>
          </div>

          {/* Active Listening Indicator */}
          <div className="w-72 bg-black/80 px-4 py-3 rounded-xl border border-jarvis-amber/50 space-y-2 shadow-xl">
            <div className="flex items-center justify-between text-[11px] text-gray-300">
              <span className="flex items-center gap-1.5 text-jarvis-amber">
                <span className="w-2 h-2 rounded-full bg-jarvis-amber animate-ping" />
                VOICE LISTENER ACTIVE
              </span>
              <span className="text-jarvis-gold font-bold">ONLINE</span>
            </div>
            <div className="text-[10px] text-gray-400 bg-black/50 p-1.5 rounded border border-gray-800 font-mono">
              [ WAKE PHRASE: "WAKE UP JARVIS" ]
            </div>
          </div>

          {/* Wake Up Button */}
          <button
            onClick={() => {
              sound.playWake();
              onWake();
            }}
            className="hud-panel px-6 py-2.5 rounded-full border-2 border-jarvis-gold text-xs text-jarvis-gold hover:bg-jarvis-gold hover:text-black font-bold tracking-widest transition flex items-center gap-2 shadow-2xl"
          >
            <Sparkles className="w-4 h-4 text-jarvis-cyan" />
            WAKE UP J.A.R.V.I.S.
          </button>
        </div>
      )}

      {/* ================= ACTIVE STATE: CHAT & VOICE TERMINAL ================= */}
      {!isStandby && (
        <div className="flex flex-col md:flex-row items-end justify-between w-full gap-4 mt-auto">
          {/* Left HUD: Audio Spectrum & Quick Voice Hints */}
          <div className="hidden md:flex flex-col space-y-2 pointer-events-auto">
            <div className="hud-panel p-3 rounded-xl border border-jarvis-gold/30 bg-black/70 max-w-xs">
              <span className="text-[10px] text-jarvis-gold uppercase tracking-wider font-bold block mb-1.5">
                VOICE DIRECTIVES
              </span>
              <div className="space-y-1 text-[11px] text-gray-300">
                <p className="cursor-pointer hover:text-jarvis-cyan transition" onClick={() => onAskAI("Let's build a 3D model")}>
                  💬 <span className="text-jarvis-cyan">"Let's build a 3D model"</span>
                </p>
                <p className="cursor-pointer hover:text-jarvis-cyan transition" onClick={() => onAskAI("System diagnostics")}>
                  💬 <span className="text-jarvis-gold">"System diagnostics"</span>
                </p>
                <p className="cursor-pointer hover:text-jarvis-cyan transition" onClick={() => onAskAI("Explain quantum computing")}>
                  💬 <span>"Explain quantum computing"</span>
                </p>
                <p className="cursor-pointer hover:text-jarvis-cyan transition" onClick={() => onAskAI("Go to standby")}>
                  💬 <span>"Go to standby"</span>
                </p>
              </div>
            </div>

            {/* Audio Waveform Equalizer */}
            <div className="hud-panel p-2.5 rounded-lg border border-jarvis-gold/20 flex items-center gap-1.5 w-48">
              {[...Array(12)].map((_, i) => (
                <div
                  key={i}
                  className="flex-1 bg-jarvis-gold rounded-t transition-all duration-75"
                  style={{
                    height: `${Math.max(4, Math.random() * (isSpeaking ? 30 : audioLevel * 45) + 4)}px`,
                    opacity: isSpeaking || audioLevel > 0.05 ? 0.9 : 0.25
                  }}
                />
              ))}
              <span className="text-[9px] text-jarvis-gold ml-1">AUDIO</span>
            </div>
          </div>

          {/* Right Holographic Chat & AI Response Console */}
          <div className="w-full md:max-w-lg flex flex-col space-y-2 pointer-events-auto">
            {/* Scrollable Conversation Terminal */}
            {chatHistory.length > 0 && (
              <div 
                ref={chatScrollRef}
                className="hud-panel p-3.5 rounded-xl border border-jarvis-gold/40 bg-black/85 max-h-48 md:max-h-60 overflow-y-auto space-y-2.5 text-xs"
              >
                {chatHistory.map((msg, idx) => (
                  <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <span className="text-[9px] text-gray-500 font-mono mb-0.5">
                      {msg.role === 'user' ? 'STARK // YOU' : 'J.A.R.V.I.S.'}
                    </span>
                    <div 
                      className={`p-2.5 rounded-lg max-w-[85%] leading-relaxed ${
                        msg.role === 'user' 
                          ? 'bg-jarvis-amber/20 border border-jarvis-amber/40 text-amber-100' 
                          : 'bg-black/60 border border-jarvis-gold/50 text-jarvis-glow shadow-[0_0_15px_rgba(255,184,0,0.1)]'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Futuristic Input Bar */}
            <form onSubmit={handleSubmit} className="hud-panel p-2 rounded-xl border border-jarvis-gold/50 bg-black/80 flex items-center gap-2 shadow-lg">
              {/* Voice Listening Toggle */}
              <button
                type="button"
                onClick={onToggleMic}
                className={`p-2.5 rounded-lg border transition ${
                  isListeningMic 
                    ? 'bg-red-500/20 border-red-500 text-red-400 animate-pulse' 
                    : 'border-jarvis-gold/30 text-jarvis-gold hover:bg-jarvis-gold/10'
                }`}
                title={isListeningMic ? 'Microphone Active (Listening...)' : 'Activate Speech Recognition'}
              >
                {isListeningMic ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask J.A.R.V.I.S. or say 'Let's build a 3D model'..."
                className="flex-1 bg-transparent border-none text-xs text-white focus:outline-none placeholder-gray-500 font-mono"
              />

              <button
                type="submit"
                disabled={!inputText.trim()}
                className="p-2 rounded-lg bg-jarvis-gold text-black hover:bg-yellow-400 disabled:opacity-30 disabled:hover:bg-jarvis-gold transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
