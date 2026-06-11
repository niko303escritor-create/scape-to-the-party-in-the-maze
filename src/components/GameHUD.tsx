import { useEffect, useState } from 'react';
import { Shield, Zap, Volume2, VolumeX, Eye, Battery, EyeOff, Navigation, RefreshCw, Key, Target } from 'lucide-react';
import { Player, Clown, GameSettings } from '../types';

interface GameHUDProps {
  player: Player;
  player2?: Player;
  clowns: Clown[];
  settings: GameSettings;
  setSettings: (s: GameSettings | ((prev: GameSettings) => GameSettings)) => void;
  onToggleFlashlight: () => void;
  onResetFlashlight: () => void;
  onGoToMenu: () => void;
  onShootWeapon: () => void;
  alertMessage: string;
  isMobile: boolean;
  virtualTouchControls: {
    moveForward: boolean;
    moveBackward: boolean;
    turnLeft: boolean;
    turnRight: boolean;
    sprint: boolean;
  };
  setVirtualTouchControls: any;
}

export default function GameHUD({
  player,
  player2,
  clowns,
  settings,
  setSettings,
  onToggleFlashlight,
  onGoToMenu,
  onShootWeapon,
  alertMessage,
  virtualTouchControls,
  setVirtualTouchControls,
}: GameHUDProps) {
  const [panicLevel, setPanicLevel] = useState(0);

  // Smooth out panic level display using highest panic of whichever player is in danger
  useEffect(() => {
    const targetPanic = player2 && settings.multiplayer ? Math.max(player.panic, player2.panic) : player.panic;
    const interval = setInterval(() => {
      setPanicLevel((prev) => {
        const diff = targetPanic - prev;
        if (Math.abs(diff) < 1) return targetPanic;
        return prev + diff * 0.15;
      });
    }, 50);
    return () => clearInterval(interval);
  }, [player.panic, player2?.panic, settings.multiplayer]);

  const toggleSound = () => {
    setSettings((prev) => ({
      ...prev,
      soundVolume: prev.soundVolume > 0 ? 0 : 0.6,
    }));
  };

  const getPanicIntensityColor = () => {
    if (panicLevel > 75) return 'text-red-500 font-black animate-pulse';
    if (panicLevel > 40) return 'text-orange-500 font-bold';
    return 'text-gray-400';
  };

  const getPanicOverlayOpacity = () => {
    return Math.min(0.65, (panicLevel / 100) * 0.7);
  };

  const activeModifierNames = {
    classic: 'Modo Clásico (1 Payaso)',
    two_clowns: '¡Doble Terror! (2 Payasos)',
    invisible_clown: 'Pesadilla Invisible',
    random: 'Modo Aleatorio',
  };

  return (
    <div className="absolute inset-0 pointer-events-none select-none flex flex-col justify-between p-4 font-mono">
      {/* Panic vignetting overlay */}
      <div
        className="absolute inset-0 transition-opacity duration-300 pointer-events-none"
        style={{
          opacity: getPanicOverlayOpacity(),
          boxShadow: 'inset 0 0 100px rgba(185, 28, 28, 0.8), inset 0 0 200px rgba(0, 0, 0, 0.9)',
          background: `rgba(220, 38, 38, ${Math.min(0.08, (panicLevel / 100) * 0.1)})`,
        }}
      />

      {/* TOP HEADER STATUS */}
      <div className="flex flex-row justify-between items-start w-full z-10 pointer-events-auto">
        {/* PLAYER 1 STATUS ON TOP LEFT */}
        <div className="flex flex-col gap-1 text-xs">
          <div className="text-[9px] font-bold text-cyan-400 bg-black/75 px-1.5 py-0.5 rounded border border-cyan-900/40 w-max leading-none">
            JUGADOR 1 (P1)
          </div>
          {/* Health Bar */}
          <div className="bg-black/90 border border-cyan-950 px-2.5 py-1 rounded shadow-2xl backdrop-blur-md flex items-center gap-2 w-44">
            <Shield className={`size-3.5 ${player.health < 40 ? 'text-red-500 animate-bounce' : 'text-cyan-400'}`} />
            <div className="flex-1">
              <div className="flex justify-between mb-0.5 text-[8.5px] text-zinc-400 font-medium">
                <span>ESTADO</span>
                <span className={player.health < 40 ? 'text-red-400 font-bold animate-pulse' : 'text-cyan-200'}>
                  {Math.round(player.health)}%
                </span>
              </div>
              <div className="w-full bg-zinc-900 rounded h-1 overflow-hidden border border-zinc-800">
                <div
                  className={`h-full transition-all duration-150 ${
                    player.health < 40 ? 'bg-red-600' : 'bg-cyan-500'
                  }`}
                  style={{ width: `${player.health}%` }}
                />
              </div>
            </div>
          </div>

          {/* Flashlight Battery */}
          <div className="bg-black/90 border border-cyan-950 px-2.5 py-1 rounded shadow-2xl backdrop-blur-md flex items-center gap-2 w-44">
            <Battery className={`size-3.5 ${player.flashlightBattery < 20 ? 'text-orange-500 animate-pulse' : 'text-zinc-500'}`} />
            <div className="flex-1">
              <div className="flex justify-between mb-0.5 text-[8.5px] text-zinc-400">
                <span>LINTERNA [F]</span>
                <span className={player.flashlightBattery < 20 ? 'text-orange-400 font-bold' : 'text-cyan-200'}>
                  {player.flashlightActive ? `${Math.round(player.flashlightBattery)}%` : 'APAGADA'}
                </span>
              </div>
              <div className="w-full bg-zinc-900 rounded h-1 overflow-hidden border border-zinc-800">
                <div
                  className={`h-full transition-all duration-100 ${
                    !player.flashlightActive ? 'bg-zinc-700' : player.flashlightBattery < 20 ? 'bg-orange-500' : 'bg-cyan-450'
                  }`}
                  style={{ width: `${player.flashlightBattery}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ALERTS AND PANIC SENSOR IN CENTER */}
        <div className="flex flex-col items-center gap-1.5 max-w-sm">
          {alertMessage && (
            <div className="bg-red-955/95 border border-red-700 text-red-100 font-bold px-3 py-1 text-center text-[10.5px] animate-bounce rounded shadow-2xl backdrop-blur-lg">
              ⚠️ {alertMessage}
            </div>
          )}

          <div className="bg-black/95 border border-neutral-800 p-1.5 rounded flex items-center gap-2 shadow-2xl backdrop-blur-md">
            <div className="relative flex h-2 w-2 items-center justify-center">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  panicLevel > 75 ? 'bg-red-400' : panicLevel > 30 ? 'bg-orange-400' : 'bg-green-400'
                }`}
              />
              <span
                className={`relative inline-flex rounded-full h-1.5 w-1.5 ${
                  panicLevel > 75 ? 'bg-red-600' : panicLevel > 30 ? 'bg-orange-500' : 'bg-green-500'
                }`}
              />
            </div>
            <span className="text-[8.5px] text-zinc-400">PÁNICO:</span>
            <span className={`text-[9.5px] ${getPanicIntensityColor()}`}>
              {panicLevel > 75 ? 'CRÍTICO' : panicLevel > 30 ? 'ALERTA' : 'ESTABLE'} ({Math.round(panicLevel)}%)
            </span>
          </div>

          <div className="flex gap-1.5 bg-black/80 px-2 py-0.5 rounded border border-neutral-800 shadow items-center pointer-events-auto">
            <button
              onClick={toggleSound}
              className="bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 p-1 rounded cursor-pointer transition-colors"
              title="Alternar Sonido"
            >
              {settings.soundVolume > 0 ? <Volume2 className="size-3 text-emerald-400" /> : <VolumeX className="size-3 text-red-400" />}
            </button>
            <button
              onClick={onGoToMenu}
              className="bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 px-1.5 py-0.5 rounded cursor-pointer transition-colors text-[9px] flex items-center gap-1"
            >
              <RefreshCw className="size-2.5" />
              <span>AL MENÚ</span>
            </button>
          </div>
        </div>

        {/* PLAYER 2 STATUS ON TOP RIGHT (OR GAME MODES INFORMATION DISPLAY IF SINGLE-PLAYER) */}
        {settings.multiplayer && player2 ? (
          <div className="flex flex-col gap-1 text-xs items-end">
            <div className="text-[9px] font-bold text-yellow-400 bg-black/75 px-1.5 py-0.5 rounded border border-yellow-905/40 w-max text-right leading-none">
              JUGADOR 2 (P2)
            </div>
            {/* Health Bar */}
            <div className="bg-black/90 border border-yellow-950 px-2.5 py-1 rounded shadow-2xl backdrop-blur-md flex items-center gap-2 w-44">
              <div className="flex-1 text-right">
                <div className="flex justify-between mb-0.5 text-[8.5px] text-zinc-400 font-medium">
                  <span className={player2.health < 40 ? 'text-red-400 font-bold animate-pulse' : 'text-yellow-250'}>
                    {Math.round(player2.health)}%
                  </span>
                  <span>ESTADO</span>
                </div>
                <div className="w-full bg-zinc-900 rounded h-1 overflow-hidden border border-zinc-800">
                  <div
                    className={`h-full transition-all duration-150 ${
                      player2.health < 40 ? 'bg-red-600' : 'bg-yellow-500'
                    }`}
                    style={{ width: `${player2.health}%` }}
                  />
                </div>
              </div>
              <Shield className={`size-3.5 ${player2.health < 40 ? 'text-red-500 animate-bounce' : 'text-yellow-400'}`} />
            </div>

            {/* Flashlight Battery */}
            <div className="bg-black/90 border border-yellow-950 px-2.5 py-1 rounded shadow-2xl backdrop-blur-md flex items-center gap-2 w-44">
              <div className="flex-1 text-right">
                <div className="flex justify-between mb-0.5 text-[8.5px] text-zinc-400">
                  <span className={player2.flashlightBattery < 20 ? 'text-orange-400 font-bold animate-pulse' : 'text-yellow-250'}>
                    {player2.flashlightActive ? `${Math.round(player2.flashlightBattery)}%` : 'APAGADA'}
                  </span>
                  <span>LINTERNA [L]</span>
                </div>
                <div className="w-full bg-zinc-900 rounded h-1 overflow-hidden border border-zinc-800">
                  <div
                    className={`h-full transition-all duration-100 ${
                      !player2.flashlightActive ? 'bg-zinc-700' : player2.flashlightBattery < 20 ? 'bg-orange-500' : 'bg-yellow-400'
                    }`}
                    style={{ width: `${player2.flashlightBattery}%` }}
                  />
                </div>
              </div>
              <Battery className={`size-3.5 ${player2.flashlightBattery < 20 ? 'text-orange-500 animate-pulse' : 'text-zinc-500'}`} />
            </div>
          </div>
        ) : (
          /* STANDARD CLASSIC GAME MODIFIER AND DIFFICULTY */
          <div className="flex flex-col items-end gap-1 text-xs">
            <button
              onClick={onToggleFlashlight}
              className={`p-1 rounded border border-zinc-700 cursor-pointer text-zinc-300 transition-colors ${
                player.flashlightActive ? 'bg-yellow-400/25 border-yellow-500 text-yellow-300 animate-pulse' : 'bg-black/85 hover:bg-zinc-800'
              }`}
              title="Encender Linterna (F)"
            >
              {player.flashlightActive ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
            </button>
            <div className="text-[9px] text-zinc-400 bg-black/85 px-2 py-1 rounded border border-zinc-800 text-right leading-relaxed shadow flex flex-col items-end gap-0.5">
              <div>Modo: <span className="text-amber-400 font-bold">{activeModifierNames[settings.modifier]}</span></div>
              <div>Riesgo: <span className="text-red-400 font-bold capitalize">{settings.difficulty}</span></div>
            </div>
          </div>
        )}
      </div>

      {/* MIDDLE GAME Reticle / Compass */}
      <div className="flex justify-between items-center px-4 w-full">
        {/* Symmetrical simple compass */}
        <div className="bg-black/60 border border-zinc-800 p-1 rounded backdrop-blur-sm text-[8.5px] text-zinc-400 flex items-center gap-1.5 select-none z-10">
          <Navigation className="size-3 text-red-500" style={{ transform: `rotate(${Math.round(Math.atan2(player.dirY, player.dirX) * (180 / Math.PI)) + 90}deg)` }} />
          <span>BRÚJULA HÉRCULA</span>
        </div>

        {/* Reticle for single-player shooter */}
        {!settings.multiplayer && player.hasPistol && (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center opacity-45 pointer-events-none">
            <div className="relative flex items-center justify-center">
              <div className="h-0.5 w-4 bg-red-500 absolute" />
              <div className="h-4 w-0.5 bg-red-500 absolute" />
              <div className="border border-red-500 rounded-full h-8 w-8 animate-pulse" />
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM ACTION AREA */}
      <div className="flex flex-col gap-2 w-full z-10 pointer-events-auto">

        {/* HUD STATS ROW */}
        <div className="flex flex-col md:flex-row justify-between items-end gap-2 w-full">
          {settings.multiplayer && player2 ? (
            <div className="flex gap-2.5 w-full">
              {/* PLAYER 1 PANEL (LEFT COLUMN) */}
              <div className="bg-black/90 border border-cyan-950 px-3 py-1.5 rounded shadow-2xl backdrop-blur-sm flex-1 flex flex-col gap-1 select-none">
                <div className="flex justify-between items-center border-b border-cyan-950 pb-0.5">
                  <span className="text-[10px] font-bold text-cyan-400">P1 (ARRIBA/IZQ)</span>
                  <span className="text-[8px] text-zinc-500">[WASD + F + ESPACIO]</span>
                </div>
                {/* Keys gathered by P1 */}
                <div className="flex items-center gap-1.5 text-[9px]">
                  <span className="text-zinc-400">LLAVES:</span>
                  <div className="flex gap-1">
                    {['red', 'blue', 'yellow'].map((col) => {
                      const hasIt = player.keysCollected.includes(col);
                      return (
                        <div
                          key={`p1-k-${col}`}
                          className={`px-1 rounded text-[8px] border leading-none py-0.5 font-bold ${
                            hasIt
                              ? 'bg-cyan-500 border-cyan-400 text-black animate-pulse'
                              : 'bg-zinc-950 border-neutral-850 text-neutral-600'
                          }`}
                        >
                          🔑 {col === 'red' ? 'Roj' : col === 'blue' ? 'Azu' : 'Ama'}
                        </div>
                      );
                    })}
                  </div>
                </div>
                {/* Weapon Equipped P1 */}
                <div className="flex items-center justify-between text-[9px] mt-0.5 text-zinc-300">
                  <span>ARMAMENTO:</span>
                  <span className="font-bold">
                    {player.hasPistol ? (
                      <span className="text-cyan-300 animate-pulse">CARGANDO ({player.ammo}⚡)</span>
                    ) : (
                      <span className="text-zinc-600 font-normal">NADA</span>
                    )}
                  </span>
                </div>
                {/* Physical Stamina bar P1 */}
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Zap className="size-3 text-cyan-450" />
                  <div className="flex-1 bg-zinc-900 rounded h-1 overflow-hidden border border-zinc-800">
                    <div
                      className={`h-full transition-all duration-75 ${
                        player.isSprinting ? 'bg-amber-500 animate-pulse' : 'bg-cyan-400'
                      }`}
                      style={{ width: `${player.stamina}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* PLAYER 2 PANEL (RIGHT COLUMN) */}
              <div className="bg-black/90 border border-yellow-950 px-3 py-1.5 rounded shadow-2xl backdrop-blur-sm flex-1 flex flex-col gap-1 select-none">
                <div className="flex justify-between items-center border-b border-yellow-950 pb-0.5">
                  <span className="text-[10px] font-bold text-yellow-400">P2 (ABAJO/DER)</span>
                  <span className="text-[8px] text-zinc-500">[FLECHAS + L + ENTER]</span>
                </div>
                {/* Keys gathered by P2 */}
                <div className="flex items-center gap-1.5 text-[9px]">
                  <span className="text-zinc-400">LLAVES:</span>
                  <div className="flex gap-1">
                    {['red', 'blue', 'yellow'].map((col) => {
                      const hasIt = player2.keysCollected.includes(col);
                      return (
                        <div
                          key={`p2-k-${col}`}
                          className={`px-1 rounded text-[8px] border leading-none py-0.5 font-bold ${
                            hasIt
                              ? 'bg-yellow-400 border-yellow-350 text-black animate-pulse'
                              : 'bg-zinc-950 border-neutral-850 text-neutral-600'
                          }`}
                        >
                          🔑 {col === 'red' ? 'Roj' : col === 'blue' ? 'Azu' : 'Ama'}
                        </div>
                      );
                    })}
                  </div>
                </div>
                {/* Weapon Equipped P2 */}
                <div className="flex items-center justify-between text-[9px] mt-0.5 text-zinc-300">
                  <span>ARMAMENTO:</span>
                  <span className="font-bold">
                    {player2.hasPistol ? (
                      <span className="text-yellow-300 animate-pulse">CARGANDO ({player2.ammo}⚡)</span>
                    ) : (
                      <span className="text-zinc-600 font-normal">NADA</span>
                    )}
                  </span>
                </div>
                {/* Physical Stamina bar P2 */}
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Zap className="size-3 text-yellow-450" />
                  <div className="flex-1 bg-zinc-900 rounded h-1 overflow-hidden border border-zinc-800">
                    <div
                      className={`h-full transition-all duration-75 ${
                        player2.isSprinting ? 'bg-amber-500 animate-pulse' : 'bg-yellow-400'
                      }`}
                      style={{ width: `${player2.stamina}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* BOTTOM LEFT: KEYS AND WEAPON SLOTS */}
              <div className="bg-black/95 border border-neutral-800 px-3.5 py-2.5 rounded shadow-2xl backdrop-blur-md max-w-sm w-full flex flex-col gap-2">
                <div>
                  <div className="text-[9.5px] text-zinc-400 mb-0.5 flex items-center gap-1.5 font-bold tracking-wider">
                    <Key className="size-3.5 text-yellow-400 animate-pulse" />
                    <span>OBJETIVO: BUSCAR LAS 3 LLAVES EN CAJAS DE REGALO</span>
                  </div>
                  <p className="text-[10px] text-zinc-400 leading-tight">
                    Busca los regalos en los rincones. <span className="text-emerald-400 font-semibold">¡Solo 1 reja tiene la salida real!</span> Las otras tienen habitaciones vacías.
                  </p>
                </div>

                {/* Keys gathered status */}
                <div className="flex items-center gap-2">
                  <span className="text-[9.5px] text-gray-500 font-bold mr-1">TUS LLAVES:</span>
                  <div className="flex gap-2">
                    {['red', 'blue', 'yellow'].map((col) => {
                      const hasIt = player.keysCollected.includes(col);
                      return (
                        <div
                          key={`single-key-bag-${col}`}
                          className={`flex items-center gap-1.5 justify-center rounded px-2 py-0.5 text-[9px] border transition-all ${
                            hasIt
                              ? 'bg-yellow-400 border-yellow-300 text-zinc-950 font-black animate-pulse'
                              : 'bg-zinc-950 border-neutral-800 text-zinc-600'
                          }`}
                        >
                          🔑 {col === 'red' ? 'Rojo' : col === 'blue' ? 'Azul' : 'Am'}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Weapon and Stun Guns */}
                <div className="border-t border-neutral-800 pt-1.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Target className={`size-3.5 ${player.hasPistol ? 'text-red-500' : 'text-zinc-650'}`} />
                    <div className="flex flex-col">
                      <span className="text-[8.5px] text-zinc-400 font-bold leading-none">PISTOLA ATURDIDORA:</span>
                      <span className="text-[10px] font-bold">
                        {player.hasPistol ? (
                          <span className="text-emerald-400 leading-normal animate-pulse">¡EQUIPADA! (ESPACIO / CLICK)</span>
                        ) : (
                          <span className="text-zinc-600">SIN ARMA. BUSCA AL CENTRO</span>
                        )}
                      </span>
                    </div>
                  </div>
                  {player.hasPistol && (
                    <div className="bg-red-950/70 border border-red-900 px-2 py-0.5 rounded text-[10px] font-black text-red-200 animate-pulse">
                      {player.ammo} ⚡
                    </div>
                  )}
                </div>
              </div>

              {/* BOTTOM RIGHT: MOVE FEEDBACK AND STAMINA */}
              <div className="flex flex-col gap-1 text-xs w-full md:w-56">
                {/* PHYSICAL STAMINA BAR */}
                <div className="bg-black/95 border border-neutral-800 px-3 py-1.5 rounded shadow flex items-center gap-2">
                  <Zap className={`size-3.5 ${player.stamina < 30 ? 'text-red-500 animate-pulse' : 'text-zinc-400'}`} />
                  <div className="flex-1">
                    <div className="flex justify-between text-[8px] text-zinc-400 mb-0.5 font-bold tracking-wider">
                      <span>ENERGÍA</span>
                      <span>{Math.round(player.stamina)}%</span>
                    </div>
                    <div className="w-full bg-zinc-900 rounded h-1 overflow-hidden border border-zinc-800">
                      <div
                        className={`h-full transition-all duration-75 ${
                          player.isSprinting ? 'bg-amber-500 animate-pulse' : 'bg-sky-400'
                        }`}
                        style={{ width: `${player.stamina}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Keyboard Quick tips */}
                <div className="bg-black/75 text-[8.5px] text-zinc-500 px-2.5 py-1 rounded border border-zinc-850 flex flex-col gap-0.5 text-center leading-relaxed font-bold">
                  <div className="flex justify-between gap-0.5">
                    <span>[WASD] Caminar</span>
                    <span>[SHIFT] Correr</span>
                  </div>
                  <div className="text-red-500/85">
                    [ESPACIO / CLIC] Disparar Pistola
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* CONTROLS BAR: WITH FIABLE DIRECT MOVEMENT / KEYBOARD FALLBACK / DISPARAR BUTTON */}
        <div className="flex flex-wrap justify-center gap-4 w-full py-1">
          {/* Movement Panel */}
          <div className="flex flex-col gap-1">
            <span className="text-[8px] text-zinc-500 font-bold pl-1">🎮 PANEL MOVIMIENTO</span>
            <div className="flex h-12 w-28 bg-zinc-950/95 border border-zinc-800 rounded overflow-hidden">
              <button
                onMouseDown={() => setVirtualTouchControls((p: any) => ({ ...p, moveForward: true }))}
                onMouseUp={() => setVirtualTouchControls((p: any) => ({ ...p, moveForward: false }))}
                onMouseLeave={() => setVirtualTouchControls((p: any) => ({ ...p, moveForward: false }))}
                onTouchStart={(e) => { e.preventDefault(); setVirtualTouchControls((p: any) => ({ ...p, moveForward: true })); }}
                onTouchEnd={() => setVirtualTouchControls((p: any) => ({ ...p, moveForward: false }))}
                className={`flex-1 flex items-center justify-center font-bold text-[10px] select-none border-r border-zinc-900 transition-all ${
                  virtualTouchControls.moveForward ? 'bg-emerald-500 text-black font-black' : 'hover:bg-zinc-900 text-zinc-300'
                }`}
              >
                ▲ ADELANTE
              </button>
              <button
                onMouseDown={() => setVirtualTouchControls((p: any) => ({ ...p, moveBackward: true }))}
                onMouseUp={() => setVirtualTouchControls((p: any) => ({ ...p, moveBackward: false }))}
                onMouseLeave={() => setVirtualTouchControls((p: any) => ({ ...p, moveBackward: false }))}
                onTouchStart={(e) => { e.preventDefault(); setVirtualTouchControls((p: any) => ({ ...p, moveBackward: true })); }}
                onTouchEnd={() => setVirtualTouchControls((p: any) => ({ ...p, moveBackward: false }))}
                className={`flex-1 flex items-center justify-center font-bold text-[10px] select-none transition-all ${
                  virtualTouchControls.moveBackward ? 'bg-emerald-500 text-black font-black' : 'hover:bg-zinc-900 text-zinc-300'
                }`}
              >
                ▼ ATRÁS
              </button>
            </div>
          </div>

          {/* Shooting Button (Crucial for mobile and iframes that block pointerLock/clicks!) */}
          {player.hasPistol && (
            <div className="flex flex-col gap-1">
              <span className="text-[8px] text-red-500 font-extrabold pl-1">⚡ ARMA DE CHOC</span>
              <button
                onClick={onShootWeapon}
                className="h-12 w-28 bg-red-600 hover:bg-red-700 active:scale-95 text-white font-black rounded border border-red-500 flex items-center justify-center gap-1 text-[11px] shadow-lg shadow-red-950/50"
              >
                ⚡ DISPARAR
              </button>
            </div>
          )}

          {/* Camera Rotation and Sprint Lock */}
          <div className="flex flex-col gap-1">
            <span className="text-[8px] text-zinc-500 font-bold pl-1">🔄 PANEL GIRO</span>
            <div className="flex h-12 w-36 bg-zinc-950/95 border border-zinc-800 rounded overflow-hidden">
              <button
                onMouseDown={() => setVirtualTouchControls((p: any) => ({ ...p, turnLeft: true }))}
                onMouseUp={() => setVirtualTouchControls((p: any) => ({ ...p, turnLeft: false }))}
                onMouseLeave={() => setVirtualTouchControls((p: any) => ({ ...p, turnLeft: false }))}
                onTouchStart={(e) => { e.preventDefault(); setVirtualTouchControls((p: any) => ({ ...p, turnLeft: true })); }}
                onTouchEnd={() => setVirtualTouchControls((p: any) => ({ ...p, turnLeft: false }))}
                className={`flex-1 flex items-center justify-center font-bold text-[10px] select-none border-r border-zinc-900 transition-all ${
                  virtualTouchControls.turnLeft ? 'bg-sky-500 text-black font-black' : 'hover:bg-zinc-900 text-zinc-300'
                }`}
              >
                ◀ GIRO IZQ
              </button>
              <button
                onClick={() => setVirtualTouchControls((p: any) => ({ ...p, sprint: !p.sprint }))}
                className={`w-10 flex flex-col items-center justify-center font-bold font-mono border-r border-zinc-900 transition-all ${
                  virtualTouchControls.sprint ? 'bg-yellow-500 text-black' : 'hover:bg-zinc-900 text-zinc-400'
                }`}
                title="Sprint Lock"
              >
                <span className="text-xs">🏃‍♂️</span>
                <span className="text-[7px]">LOCK</span>
              </button>
              <button
                onMouseDown={() => setVirtualTouchControls((p: any) => ({ ...p, turnRight: true }))}
                onMouseUp={() => setVirtualTouchControls((p: any) => ({ ...p, turnRight: false }))}
                onMouseLeave={() => setVirtualTouchControls((p: any) => ({ ...p, turnRight: false }))}
                onTouchStart={(e) => { e.preventDefault(); setVirtualTouchControls((p: any) => ({ ...p, turnRight: true })); }}
                onTouchEnd={() => setVirtualTouchControls((p: any) => ({ ...p, turnRight: false }))}
                className={`flex-1 flex items-center justify-center font-bold text-[10px] select-none transition-all ${
                  virtualTouchControls.turnRight ? 'bg-sky-500 text-black font-black' : 'hover:bg-zinc-900 text-zinc-300'
                }`}
              >
                GIRO DER ▶
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

