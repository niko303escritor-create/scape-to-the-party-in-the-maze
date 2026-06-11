import { useState, useEffect } from 'react';
import { Play, Volume2, ShieldAlert, Sparkles, Navigation, CheckCircle2, Skull, RefreshCw, Key, Settings, Heart, Radio } from 'lucide-react';
import { GameState, GameSettings } from './types';
import RaycasterGame from './components/RaycasterGame';
import { Sound } from './audio';

export default function App() {
  const [gameState, setGameState] = useState<GameState>('menu');
  const [highScore, setHighScore] = useState<number>(0);
  const [gameStartTime, setGameStartTime] = useState<number>(0);
  const [gameEndTime, setGameEndTime] = useState<number>(0);
  const [keysEndCount, setKeysEndCount] = useState<number>(0);

  const [settings, setSettings] = useState<GameSettings>({
    difficulty: 'normal',
    modifier: 'classic',
    soundVolume: 0.5,
    mouseSensitivity: 1.5,
    enableCRT: true,
    multiplayer: false,
  });

  // Keep persistent state of highscores
  useEffect(() => {
    const saved = localStorage.getItem('clown_escape_highscore');
    if (saved) setHighScore(parseInt(saved, 10));
  }, []);

  const saveHighScore = (keysCount: number) => {
    if (keysCount > highScore) {
      setHighScore(keysCount);
      localStorage.setItem('clown_escape_highscore', keysCount.toString());
    }
  };

  const handleStartGame = () => {
    Sound.init();
    Sound.setVolume(settings.soundVolume);
    setGameStartTime(Date.now());
    setGameState('playing');
  };

  const handleBackToMenu = () => {
    Sound.stopAmbientDrone();
    Sound.stopHeartbeatLoop();
    setGameState('menu');
  };

  const handleDifficultySelect = (diff: 'easy' | 'normal' | 'nightmare') => {
    Sound.init();
    Sound.playFlashlightToggle();
    setSettings((prev) => ({ ...prev, difficulty: diff }));
  };

  const handleVolumeChange = (vol: number) => {
    Sound.setVolume(vol);
    setSettings((prev) => ({ ...prev, soundVolume: vol }));
  };

  // Keep track of clocks
  const getElapsedSeconds = () => {
    const end = gameEndTime || Date.now();
    return Math.floor((end - gameStartTime) / 1000);
  };

  return (
    <main className="min-h-screen bg-[#070509] text-gray-200 flex flex-col justify-between select-none relative overflow-x-hidden font-mono selection:bg-red-950 selection:text-red-200">
      
      {/* GLITCH DECORATION ELEMENTS */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(153,27,27,0.1)_0%,rgba(0,0,0,0)_70%)] pointer-events-none" />
      <div className="absolute top-0 left-0 right-0 h-1 bg-red-600/20 pointer-events-none animate-pulse" />

      {/* HEADER BAR */}
      <header className="border-b border-zinc-900/80 bg-black/40 backdrop-blur px-6 py-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center bg-red-950 border border-red-700 h-9 w-9 rounded-full select-none shadow-[0_0_15px_rgba(220,38,38,0.2)]">
            <span className="text-lg animate-bounce text-red-500">🎈</span>
          </div>
          <div>
            <h1 className="text-zinc-100 font-extrabold text-sm tracking-widest uppercase">ESCAPE DEL PAYASO 3D</h1>
            <p className="text-[10px] text-zinc-500">Un Laberinto de Terror en Primera Persona</p>
          </div>
        </div>

        {/* Global retro signal indicator */}
        <div className="flex items-center gap-2 text-zinc-600 bg-black/40 px-3 py-1.5 rounded border border-zinc-900/50 text-[10px] select-none">
          <Radio className="size-3 text-red-600 animate-pulse" />
          <span className="hidden sm:inline">ALIMENTACIÓN DE FILTRO ACTIVA</span>
        </div>
      </header>

      {/* MAIN LAYOUT CANVAS AND CONTENT VIEWS */}
      <div className="flex-1 max-w-5xl w-full mx-auto py-6 px-4 flex flex-col justify-center items-center gap-6 z-10">
        
        {/* VIEW 1: MAIN MENU TITLE SCREEN */}
        {gameState === 'menu' && (
          <div className="w-full max-w-2xl bg-black/85 border-2 border-red-950/70 rounded-xl p-6 sm:p-10 shadow-2xl backdrop-blur-md relative flex flex-col items-center gap-8 border-t-red-700/60 overflow-hidden">
            
            {/* Red balloon decoration */}
            <div className="absolute top-4 -right-6 select-none animate-pulse rotate-12 opacity-30 text-8xl">
              🎈
            </div>

            {/* Glowing creepy headers */}
            <div className="text-center relative">
              <div className="absolute -inset-1 bg-gradient-to-r from-red-600 to-amber-600 rounded blur opacity-25 animate-pulse" />
              <h2 className="relative font-black text-4xl sm:text-5xl text-transparent bg-clip-text bg-gradient-to-b from-red-500 via-orange-400 to-zinc-200 tracking-tighter leading-none select-all uppercase">
                ESCAPE DEL PAYASO
              </h2>
              <div className="mt-2 text-xs text-red-400/90 font-bold tracking-[0.2em] uppercase">
                Sobreviví al terror del laberinto oscuro
              </div>
            </div>

            {/* HIGH SCORE & CONTROLLER GUIDE */}
            <div className="flex gap-4 w-full justify-center">
              <div className="bg-zinc-950 border border-zinc-900 px-4 py-2 rounded text-center flex-1">
                <span className="block text-[10px] text-zinc-500">RÉCORD DE LLAVES</span>
                <span className="text-lg font-bold text-yellow-500">🔑 {highScore} / 5</span>
              </div>
              <div className="bg-zinc-950 border border-zinc-900 px-4 py-2 rounded text-center flex-1">
                <span className="block text-[10px] text-zinc-500">MODALIDAD DE JUEGO</span>
                <span className="text-lg font-bold text-sky-400">1a Persona PC</span>
              </div>
            </div>

            {/* CONFIGURATION AND ADJUSTMENTS FORM */}
            <div className="w-full bg-zinc-950/70 border border-zinc-900 p-5 rounded-lg flex flex-col gap-5">
              <h3 className="text-xs font-bold text-zinc-400 tracking-wider uppercase border-b border-zinc-900 pb-2 flex items-center gap-2">
                <Settings className="size-3.5 text-zinc-500" />
                DIFICULTAD Y CONFIGURACIÓN (CONSOLA)
              </h3>

              {/* DIFICULTAD ACCENTS */}
              <div className="flex flex-col gap-2">
                <span className="text-[10px] text-zinc-400">NIVEL DEL PAYASO:</span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'easy', label: 'TRANQUILO', desc: 'Payaso lento' },
                    { key: 'normal', label: 'NORMAL', desc: 'Sigue tus pasos' },
                    { key: 'nightmare', label: 'PESADILLA', desc: 'Predador agresivo' },
                  ].map((option) => (
                    <button
                      key={option.key}
                      onClick={() => handleDifficultySelect(option.key as any)}
                      className={`px-3 py-2.5 rounded border text-left transition-all cursor-pointer ${
                        settings.difficulty === option.key
                          ? 'bg-red-950/80 border-red-700 text-red-300 shadow-[0_0_10px_rgba(220,38,38,0.25)]'
                          : 'bg-black/50 border-zinc-900 text-zinc-500 hover:border-zinc-800 hover:text-zinc-400'
                      }`}
                    >
                      <span className="block text-[10px] font-black">{option.label}</span>
                      <span className="text-[9px] opacity-70 block">{option.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* MODO MULTIJUGADOR LOCAL */}
              <div className="flex flex-col gap-2">
                <span className="text-[10px] text-zinc-400">MODALIDAD DE INTEGRANTES:</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { key: false, label: 'SOLITARIO (1 JUGADOR)', desc: 'Explora y esconde en el silencio' },
                    { key: true, label: 'COOPERATIVO LOCAL (S. SCREEN)', desc: 'Comparte teclado y luchen juntos' },
                  ].map((option) => (
                    <button
                      key={String(option.key)}
                      onClick={() => {
                        Sound.init();
                        Sound.playFlashlightToggle();
                        setSettings((prev) => ({ ...prev, multiplayer: option.key }));
                      }}
                      className={`px-3 py-2.5 rounded border text-left transition-all cursor-pointer ${
                        settings.multiplayer === option.key
                          ? 'bg-rose-950/85 border-rose-600 text-rose-300 shadow-[0_0_10px_rgba(244,63,94,0.25)]'
                          : 'bg-black/50 border-zinc-900 text-zinc-500 hover:border-zinc-800 hover:text-zinc-400'
                      }`}
                    >
                      <span className="block text-[10px] font-extrabold">{option.label}</span>
                      <span className="text-[9px] opacity-70 block leading-tight">{option.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* MODOS DE JUEGO ACCENTS */}
              <div className="flex flex-col gap-2">
                <span className="text-[10px] text-zinc-400">MODALIDAD DEL LABERINTO:</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { key: 'classic', label: 'CLÁSICO', desc: '1 Payaso común' },
                    { key: 'two_clowns', label: 'DOBLE TERROR', desc: '2 Payasos cazadores' },
                    { key: 'invisible_clown', label: 'INVISIBLE', desc: 'Solo luz lo revela' },
                    { key: 'random', label: 'AL AZAR', desc: 'Efectos sorpresa' },
                  ].map((option) => (
                    <button
                      key={option.key}
                      onClick={() => {
                        Sound.init();
                        Sound.playFlashlightToggle();
                        setSettings((prev) => ({ ...prev, modifier: option.key as any }));
                      }}
                      className={`px-2 py-2 rounded border text-left transition-all cursor-pointer ${
                        settings.modifier === option.key
                          ? 'bg-amber-950/85 border-amber-600 text-amber-300 shadow-[0_0_10px_rgba(234,179,8,0.25)]'
                          : 'bg-black/50 border-zinc-900 text-zinc-500 hover:border-zinc-800 hover:text-zinc-400'
                      }`}
                    >
                      <span className="block text-[10px] font-extrabold">{option.label}</span>
                      <span className="text-[9px] opacity-70 block leading-tight">{option.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* SLIDERS AUDIO & SENSITIVITIES */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[10px] text-zinc-400">
                    <span>VOLUMEN ASUSTADOR:</span>
                    <span>{Math.round(settings.soundVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={settings.soundVolume}
                    onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                    className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-red-600"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[10px] text-zinc-400">
                    <span>SENSIBILIDAD MOUSE:</span>
                    <span>x{settings.mouseSensitivity.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="3"
                    step="0.2"
                    value={settings.mouseSensitivity}
                    onChange={(e) => setSettings((p) => ({ ...p, mouseSensitivity: parseFloat(e.target.value) }))}
                    className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-red-600"
                  />
                </div>
              </div>

              {/* CRT VISUAL FILTER CHECKBOX */}
              <label className="flex items-center gap-3 cursor-pointer select-none text-xs text-zinc-400">
                <input
                  type="checkbox"
                  checked={settings.enableCRT}
                  onChange={(e) => setSettings((p) => ({ ...p, enableCRT: e.target.checked }))}
                  className="rounded border-zinc-800 text-red-600 bg-black size-4 cursor-pointer accent-red-600"
                />
                <div className="flex flex-col">
                  <span>Simular Monitor Tubo CTR (Analógico retro)</span>
                  <span className="text-[9px] text-zinc-500">Agrega distorsiones, líneas de escaneo y aberración cromática</span>
                </div>
              </label>
            </div>

            {/* MANUAL DIRECTIVES & COMMANDS */}
            <div className="w-full bg-zinc-950/30 border border-zinc-900/60 p-4 rounded-lg text-xs flex flex-col gap-2">
              <span className="font-bold text-red-400 flex items-center gap-1">🎁 REGLAS Y CONTROLES DE SUPERVIVENCIA:</span>
              <ul className="list-disc list-inside space-y-1 text-zinc-400 text-[11px] leading-relaxed pl-1">
                <li>Buscá las <span className="text-yellow-400 font-bold">3 Cajas de Regalo (Colores)</span> que contienen las llaves para abrir las rejas.</li>
                <li>Una de las rejas es la <span className="text-emerald-400 font-bold">Salida Real</span>. Las otras dos conducen a habitaciones vacías.</li>
                <li>Conseguí la <span className="text-red-400 font-extrabold">Pistola de Aturdimiento</span> del centro para aturdir al payaso por 5.5s.</li>
                <li>
                  <span className="text-pink-400 font-bold">🕹️ CONTROLES JUGADOR 1 (Izquierda):</span> Mover con [<span className="text-zinc-200 font-bold">W, A, S, D</span>], Linterna con [<span className="text-zinc-200 font-bold">F</span>] y Disparar con [<span className="text-zinc-200 font-bold">ESPACIO</span>].
                </li>
                <li>
                  <span className="text-cyan-400 font-bold">🕹️ CONTROLES JUGADOR 2 (Derecha):</span> Mover con [<span className="text-zinc-200 font-bold">↑, ↓, ←, →</span>], Linterna con [<span className="text-zinc-200 font-bold">L</span>] y Disparar con [<span className="text-zinc-200 font-bold">ENTER</span>].
                </li>
                <li>En cooperativo, si cualquiera de los dos cae, ¡ambos pierden! Si cualquiera escapa, ¡ambos ganan!</li>
              </ul>
            </div>

            {/* START INTERACTION KEY TRIGGER */}
            <button
              onClick={handleStartGame}
              className="group relative cursor-pointer px-10 py-4 w-full bg-gradient-to-r from-red-700 via-red-600 to-amber-700 hover:from-red-600 hover:to-amber-600/90 text-white font-black rounded-lg shadow-xl shadow-red-950/40 text-sm md:text-base tracking-[0.2em] transform active:scale-95 transition-all text-center uppercase"
            >
              <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20" />
              <div className="flex items-center justify-center gap-2">
                <Play className="size-4 animate-pulse" />
                INICIAR PESADILLA
              </div>
            </button>
          </div>
        )}

        {/* VIEW 2: ACTIVE 3D GAMEPLAY VIEWPORT */}
        {gameState === 'playing' && (
          <div className="w-full flex flex-col gap-4">
            <RaycasterGame
              settings={settings}
              setSettings={setSettings}
              gameState={gameState}
              setGameState={(state) => {
                setGameEndTime(Date.now());
                setGameState(state);
              }}
              onGameEnd={(keys) => {
                setKeysEndCount(keys);
                saveHighScore(keys);
              }}
              onGoToMenu={handleBackToMenu}
            />
          </div>
        )}

        {/* VIEW 3: IN-GAME SUDDEN HORRIBLE JUMPSCARE SCREEN VIEW */}
        {gameState === 'jumpscare' && (
          <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center overflow-hidden animate-[shake_0.1s_infinite]">
            
            {/* Rapid Red Strobes */}
            <div className="absolute inset-0 bg-red-800/80 mix-blend-color-dodge animate-pulse" />

            {/* Massive zoomed clown face layout */}
            <div className="relative flex flex-col items-center max-w-lg w-full px-5 text-center">
              <div className="text-9xl mb-4 select-none animate-bounce">
                🤡
              </div>
              
              <div className="text-red-600 text-6xl md:text-8xl font-black bg-black px-4 py-2 border-2 border-red-600 animate-pulse tracking-tighter leading-none select-none">
                TE ENCONTRÓ
              </div>
            </div>
          </div>
        )}

        {/* VIEW 4: DEFEAT SCREEN (GAME OVER) */}
        {gameState === 'gameover' && (
          <div className="w-full max-w-lg bg-black/90 border-2 border-red-800 rounded-xl p-8 shadow-2xl backdrop-blur-md flex flex-col items-center gap-8 relative border-t-red-600/80 animate-fade-in-down text-center">
            
            <div className="flex items-center justify-center h-16 w-16 bg-red-950 border border-red-700 rounded-full shadow-[0_0_20px_rgba(239,68,68,0.35)]">
              <Skull className="size-8 text-red-500 animate-pulse" />
            </div>

            <div>
              <h2 className="text-3xl font-black text-red-500 uppercase tracking-wide">TE ATRAPÓ EL PAYASO</h2>
              <p className="text-xs text-zinc-500 mt-1">Tu cuerpo se perdió para siempre en los callejones del laberinto...</p>
            </div>

            {/* QUICK RETRY METRICS STATUS */}
            <div className="bg-zinc-950 border border-zinc-900 rounded-lg p-4 w-full flex flex-col gap-2 text-xs">
              <div className="flex justify-between border-b border-zinc-900 pb-1.5 text-zinc-400">
                <span>Tiempo de supervivencia:</span>
                <span className="text-zinc-200 font-bold">{getElapsedSeconds()} segundos</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Llaves encontradas:</span>
                <span className="text-yellow-400 font-bold">🔑 {keysEndCount} / 5</span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 w-full">
              <button
                onClick={handleStartGame}
                className="cursor-pointer px-6 py-3 w-full bg-red-700 hover:bg-red-600 text-white font-bold rounded transition-colors flex items-center justify-center gap-2 text-xs uppercase"
              >
                <RefreshCw className="size-4 animate-spin-slow" />
                INTENTAR DE NUEVO
              </button>
              
              <button
                onClick={handleBackToMenu}
                className="cursor-pointer px-6 py-2 w-full bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 rounded transition-colors text-xs uppercase"
              >
                VOLVER AL MENÚ
              </button>
            </div>
          </div>
        )}

        {/* VIEW 5: VICTORY SCREEN (ESCAPED SUCCESS) */}
        {gameState === 'victory' && (
          <div className="w-full max-w-lg bg-zinc-950/95 border-2 border-emerald-600/70 rounded-xl p-8 shadow-2xl backdrop-blur-md flex flex-col items-center gap-8 border-t-emerald-500 text-center animate-fade-in-up">
            
            <div className="flex items-center justify-center h-16 w-16 bg-emerald-950 border border-emerald-700 rounded-full shadow-[0_0_20px_rgba(16,185,129,0.35)]">
              <CheckCircle2 className="size-8 text-emerald-400 animate-bounce" />
            </div>

            <div>
              <h2 className="text-2xl font-black text-emerald-400 uppercase tracking-wide">¡ESCAPASTE A LA CARRETERA!</h2>
              <p className="text-xs text-zinc-400 mt-2 px-2 leading-relaxed">
                Has logrado cruzar los confines del laberinto del payaso psicópata y correr hacia la libertad. Los faros de los automóviles en la carretera nacional iluminan tu salvación. ¡Sobreviviste a la pesadilla!
              </p>
            </div>

            {/* ESCAPE METRICS CLOCK */}
            <div className="bg-black/90 border border-zinc-900 rounded-lg p-4 w-full flex flex-col gap-2 text-xs">
              <div className="flex justify-between border-b border-zinc-900 pb-1.5 text-zinc-400">
                <span>Tiempo total de escape:</span>
                <span className="text-emerald-400 font-extrabold">{getElapsedSeconds()} segundos!</span>
              </div>
              <div className="flex justify-between border-b border-zinc-900 pb-1.5 text-zinc-400">
                <span>Llaves recolectadas antes de salir:</span>
                <span className="text-yellow-400 font-bold">🔑 {keysEndCount} / 5</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Dificultad superada:</span>
                <span className="text-zinc-200 capitalize font-bold">{settings.difficulty}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 w-full">
              <button
                onClick={handleStartGame}
                className="cursor-pointer px-6 py-3 w-full bg-emerald-600 hover:bg-emerald-500 text-black font-extrabold rounded transition-all flex items-center justify-center gap-2 text-xs uppercase"
              >
                <RefreshCw className="size-4" />
                JUGAR OTRA VEZ
              </button>
              
              <button
                onClick={handleBackToMenu}
                className="cursor-pointer px-6 py-2 w-full bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 rounded transition-colors text-xs uppercase"
              >
                VOLVER AL MENÚ
              </button>
            </div>
          </div>
        )}

      </div>

      {/* FOOTER METRICS COPYRIGHT */}
      <footer className="border-t border-zinc-900/60 bg-black/40 text-center py-4 text-[10px] text-zinc-600 select-none z-10 flex flex-col sm:flex-row justify-between items-center px-6 gap-2">
        <span>© 2026 ESCAPE DEL PAYASO 3D - JUEGO DE TERROR INDIE</span>
        <div className="flex items-center gap-3">
          <span className="hover:text-zinc-500">Pautas: No correr en la oscuridad</span>
          <span className="text-zinc-800">|</span>
          <span className="hover:text-zinc-500 flex items-center gap-1">Con <Heart className="size-3 text-red-950 fill-red-900" /> para PC</span>
        </div>
      </footer>
    </main>
  );
}
