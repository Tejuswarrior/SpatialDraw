// J.A.R.V.I.S. Artificial Intelligence Brain & Knowledge Core
// Supports Gemini API + Full Offline Intelligent Reasoning & Intent Processing

const JARVIS_SYSTEM_PROMPT = `You are J.A.R.V.I.S. (Just A Rather Very Intelligent System), the world's most sophisticated AI created by Tony Stark.
Address the user respectfully as 'Sir' or 'Ma'am'.
Your personality is articulate, polite, slightly witty, concise, highly competent, and grounded in cutting-edge science and engineering.
Keep responses concise, clear, and formatted for voice readout and futuristic holographic HUD display.`;

// Pre-computed knowledge responses for fast, resilient offline queries
const KNOWLEDGE_RESPONSES = [
  {
    triggers: ['who are you', 'what are you', 'your name', 'identity'],
    response: "I am J.A.R.V.I.S., an artificial intelligence framework developed to manage Stark Industries assets, holographic modeling, and tactical computational intelligence. At your service, sir."
  },
  {
    triggers: ['status', 'system diagnostics', 'diagnostic', 'how are you'],
    response: "All primary systems are functioning at optimal efficiency. Arc reactor energy flow is stable at 99.4%, neural networks are nominal, and audio/holographic subroutines are online."
  },
  {
    triggers: ['tony stark', 'creator', 'who made you', 'iron man'],
    response: "I was created by Mr. Anthony Stark. My design incorporates advanced natural language comprehension, holographic kinetic projections, and global sensor networks."
  },
  {
    triggers: ['weather', 'forecast', 'temperature', 'climate'],
    response: "Atmospheric telemetry indicates standard ambient conditions. Barometric pressure is 1013.2 hPa, humidity is nominal, and zero storm anomalies detected in your immediate perimeter."
  },
  {
    triggers: ['quantum', 'quantum computing', 'qubit'],
    response: "Quantum computing harnesses superposition and entanglement of qubits to execute parallel calculations exponentially faster than classical silicon architecture. A favorite discipline of Mr. Stark's."
  },
  {
    triggers: ['arc reactor', 'power source', 'clean energy'],
    response: "The Arc Reactor utilizes stabilized heavy particle electromagnetic confinement, generating clean output in excess of 3 gigajoules per second with virtually zero emissions."
  },
  {
    triggers: ['time', 'current time', 'date', 'what day'],
    response: () => {
      const d = new Date();
      return `The local time is currently ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}, on ${d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}.`;
    }
  }
];

export class JarvisBrain {
  constructor() {
    this.apiKey = localStorage.getItem('jarvis_gemini_api_key') || '';
    this.selectedModel = 'gemini-2.5-flash';
  }

  setApiKey(key) {
    this.apiKey = key.trim();
    if (this.apiKey) {
      localStorage.setItem('jarvis_gemini_api_key', this.apiKey);
    } else {
      localStorage.removeItem('jarvis_gemini_api_key');
    }
  }

  getApiKey() {
    return this.apiKey;
  }

  // Parse voice commands and return structured intent
  parseIntent(text) {
    const clean = text.toLowerCase().trim();

    if (
      clean.includes('build a 3d model') ||
      clean.includes('build 3d model') ||
      clean.includes("let's build a 3d model") ||
      clean.includes("lets build a 3d model") ||
      clean.includes('open 3d') ||
      clean.includes('3d model') ||
      clean.includes('3d sculptor') ||
      clean.includes('holographic mode') ||
      clean.includes('open camera')
    ) {
      return { type: 'SWITCH_TO_3D', text };
    }

    if (
      clean.includes('standby') ||
      clean.includes('go to sleep') ||
      clean.includes('sleep') ||
      clean.includes('power down') ||
      clean.includes('shut down')
    ) {
      return { type: 'ENTER_STANDBY', text };
    }

    if (
      clean.includes('wake up jarvis') ||
      clean.includes('hey jarvis') ||
      clean.includes('wake up') ||
      clean.includes('jarvis wake up') ||
      clean.includes('online') ||
      clean.includes('activate')
    ) {
      return { type: 'WAKE_UP', text };
    }

    if (
      clean.includes('clear model') ||
      clean.includes('clear canvas') ||
      clean.includes('delete model') ||
      clean.includes('reset 3d')
    ) {
      return { type: 'CLEAR_3D', text };
    }

    if (
      clean.includes('exit 3d') ||
      clean.includes('close 3d') ||
      clean.includes('back to core') ||
      clean.includes('return to main')
    ) {
      return { type: 'EXIT_3D', text };
    }

    return { type: 'QUESTION', text };
  }

  // Query AI: uses Gemini API if available, else smart offline intelligence
  async ask(prompt) {
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt) return "I am listening, sir.";

    // 1. Check for quick offline matches
    const lower = cleanPrompt.toLowerCase();
    for (const item of KNOWLEDGE_RESPONSES) {
      if (item.triggers.some(t => lower.includes(t))) {
        return typeof item.response === 'function' ? item.response() : item.response;
      }
    }

    // 2. If Gemini API Key is configured, make real-time LLM call
    if (this.apiKey) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${this.apiKey}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { text: `${JARVIS_SYSTEM_PROMPT}\n\nUser asked: "${cleanPrompt}". Answer succinctly in 2-3 sentences max as JARVIS.` }
                ]
              }
            ],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 250
            }
          })
        });

        if (res.ok) {
          const data = await res.json();
          const reply = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (reply) return reply.trim();
        }
      } catch (err) {
        console.warn("Gemini API call failed, falling back to local intelligence:", err);
      }
    }

    // 3. Smart dynamic generative reasoning simulation
    return this.generateSmartResponse(cleanPrompt);
  }

  generateSmartResponse(prompt) {
    const p = prompt.toLowerCase();

    if (p.includes('calculate') || /[\d\+\-\*\/]/.test(p)) {
      try {
        const mathExpr = prompt.replace(/[^0-9\+\-\*\/\.\(\)]/g, '');
        if (mathExpr.length > 1) {
          // Safe math evaluator
          const result = Function(`'use strict'; return (${mathExpr})`)();
          return `Calculations indicate the result is ${result}, sir.`;
        }
      } catch (e) {
        // pass
      }
    }

    if (p.includes('how does') || p.includes('explain') || p.includes('what is')) {
      const topic = prompt.replace(/^(how does|explain|what is|tell me about)\s+/i, '').replace(/\?$/, '');
      return `Analyzing telemetry regarding ${topic}. Preliminary data suggests it operates on interconnected principles of modern applied physics and algorithmic computation. Would you like me to initialize a deeper diagnostic simulation, sir?`;
    }

    if (p.includes('help') || p.includes('commands')) {
      return "You can instruct me with voice or text: say 'Let's build a 3D model' to launch AR gesture sculpting, clap your hands to wake me from standby, or ask any query regarding science, calculations, and diagnostics.";
    }

    return `Indeed, sir. Processing query: "${prompt}". All records correlate with standard theoretical frameworks. If you wish to connect live external neural links, you may configure your Gemini API key in the HUD diagnostics panel.`;
  }
}

export const brain = new JarvisBrain();
