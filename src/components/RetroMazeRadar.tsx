import React from 'react';
import { Player, Clown, ColoredKey, ColoredDoor, GameSettings } from '../types';
import { MAZE_GRID, MAZE_COLS, MAZE_ROWS } from '../maze';
import { Compass, Key, Shield, Skull, Zap, AlertTriangle } from 'lucide-react';

interface RetroMazeRadarProps {
  player: Player;
  player2?: Player;
  clowns: Clown[];
  keys: ColoredKey[];
  doors: ColoredDoor[];
  settings: GameSettings;
}

export default function RetroMazeRadar({
  player,
  player2,
  clowns,
  keys,
  doors,
  settings,
}: RetroMazeRadarProps) {
  const cellSize = 15; // 15px per cell, total map size = 240x240 px
  const width = MAZE_COLS * cellSize;
  const height = MAZE_ROWS * cellSize;

  // Color helper for map walls
  const getWallColor = (cellValue: number) => {
    if (cellValue === 1) return 'fill-emerald-950/70 stroke-emerald-900/40'; // Green hedge
    if (cellValue === 2) return 'fill-purple-950/60 stroke-purple-900/30';  // Thorny rosebush
    if (cellValue === 3) return 'fill-red-950/60 stroke-red-900/30';      // Poisonous red hedge
    return '';
  };

  // Get hex color for key / doors matching
  const getColorHex = (colorString: 'red' | 'blue' | 'yellow' | 'green' | 'purple') => {
    if (colorString === 'red') return '#ef4444';
    if (colorString === 'blue') return '#3b82f6';
    if (colorString === 'yellow') return '#eab308';
    if (colorString === 'green') return '#22c55e';
    if (colorString === 'purple') return '#a855f7';
    return '#a1a1aa';
  };

  return (
    <div className="flex flex-col gap-3 w-full h-full bg-zinc-950 border border-zinc-900 rounded-lg p-3.5 shadow-2xl backdrop-blur-md select-none">
      {/* HEADER RADAR */}
      <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
        <div className="flex items-center gap-1.5">
          <div className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600"></span>
          </div>
          <span className="text-xs font-black tracking-widest text-zinc-100 uppercase">
            SISTEMA HÉRCULA MAP
          </span>
        </div>
        <div className="text-[9px] font-mono text-zinc-500 bg-zinc-900/50 px-1.5 py-0.5 rounded border border-zinc-805">
          GRID 16x16
        </div>
      </div>

      {/* SVG MINI MAP RADAR */}
      <div className="relative flex items-center justify-center bg-black/80 rounded-lg border border-zinc-90 w-full aspect-square overflow-hidden p-1.5 group">
        {/* Radar grid scanning sweep visual effect */}
        <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(to_bottom,rgba(34,211,238,0.03)_1px,transparent_1px)] bg-[size:100%_8px] animate-[pulse_3s_infinite]" />
        
        <svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full text-zinc-800"
        >
          {/* 1. BACKGROUND GRID PATHS */}
          <rect width={width} height={height} fill="#050508" />

          {/* 2. MAZE WALLS */}
          {MAZE_GRID.map((row, y) =>
            row.map((cell, x) => {
              if (cell > 0 && cell <= 3) {
                return (
                  <rect
                    key={`wall-${x}-${y}`}
                    x={x * cellSize}
                    y={y * cellSize}
                    width={cellSize}
                    height={cellSize}
                    className={`${getWallColor(cell)} transition-all duration-300`}
                    rx={1.5}
                  />
                );
              }
              return null;
            })
          )}

          {/* 3. COLORED DOORS */}
          {doors.map((door, idx) => {
            const isClosed = !door.opened;
            const size = cellSize;
            const x = door.gridX * cellSize;
            const y = door.gridY * cellSize;
            const col = getColorHex(door.color);

            return (
              <g key={`door-radar-${idx}`}>
                {isClosed ? (
                  // Closed Lock Block
                  <rect
                    x={x + 1}
                    y={y + 1}
                    width={size - 2}
                    height={size - 2}
                    fill={col}
                    opacity={0.85}
                    rx={2}
                    stroke="#000"
                    strokeWidth={1}
                  />
                ) : (
                  // Opened door (faded outline pathway helper)
                  <rect
                    x={x + 1}
                    y={y + 1}
                    width={size - 2}
                    height={size - 2}
                    fill="none"
                    stroke={col}
                    strokeWidth={1.5}
                    strokeDasharray="2,2"
                    opacity={0.5}
                  />
                )}
              </g>
            );
          })}

          {/* 4. UNCOLLECTED KEY LOCATIONS (GIFT BOXES!) */}
          {keys.map((keyDef, idx) => {
            if (keyDef.collected) return null;

            const kx = keyDef.x * cellSize;
            const ky = keyDef.y * cellSize;
            const color = getColorHex(keyDef.color);

            return (
              <g key={`key-radar-${idx}`}>
                {/* Glowing ring pulsing from key position */}
                <circle
                  cx={kx}
                  cy={ky}
                  r={cellSize * 0.72}
                  stroke={color}
                  strokeWidth={1}
                  fill="none"
                  className="animate-ping"
                  style={{ transformOrigin: `${kx}px ${ky}px` }}
                  opacity={0.6}
                />
                
                {/* Beautiful cross node behind */}
                <path
                  d={`M ${kx - 5} ${ky} L ${kx + 5} ${ky} M ${kx} ${ky - 5} L ${kx} ${ky + 5}`}
                  stroke={color}
                  strokeWidth={0.75}
                  opacity={0.8}
                />

                {/* Main Key Dot */}
                <circle
                  cx={kx}
                  cy={ky}
                  r={3.8}
                  fill={color}
                  stroke="#000"
                  strokeWidth={0.5}
                  className="animate-pulse"
                />
              </g>
            );
          })}

          {/* 5. ACTIVE CLOWNS */}
          {clowns.map((clown) => {
            const cx = clown.x * cellSize;
            const cy = clown.y * cellSize;
            const isChasing = clown.state === 'chasing';
            const isStunned = clown.state === 'stunned';

            return (
              <g key={`clown-radar-${clown.id}`}>
                {/* Threat zone circle */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isChasing ? cellSize * 1.5 : cellSize * 0.9}
                  fill={isChasing ? 'rgba(239, 68, 68, 0.15)' : 'rgba(220, 38, 38, 0.08)'}
                  stroke={isChasing ? '#ef4444' : '#b91c1c'}
                  strokeWidth={0.5}
                  strokeDasharray={isChasing ? '2,2' : undefined}
                  className={isChasing ? 'animate-pulse' : ''}
                  style={{ transformOrigin: `${cx}px ${cy}px` }}
                />

                {/* Pulse wave for chases */}
                {isChasing && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={cellSize * 2.2}
                    stroke="#ef4444"
                    strokeWidth={0.75}
                    fill="none"
                    className="animate-ping"
                    style={{ transformOrigin: `${cx}px ${cy}px`, animationDuration: '1.2s' }}
                    opacity={0.5}
                  />
                )}

                {/* Stunned overlay indicator */}
                {isStunned && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={cellSize * 0.6}
                    stroke="#a855f7"
                    strokeWidth={1.5}
                    fill="none"
                    strokeDasharray="1,1"
                    className="animate-spin"
                    style={{ transformOrigin: `${cx}px ${cy}px`, animationDuration: '3s' }}
                  />
                )}

                {/* Inner Horror Red Radar Point */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={4.2}
                  fill={isStunned ? '#c084fc' : '#ef4444'}
                  stroke="#ffffff"
                  strokeWidth={0.75}
                  className={isChasing ? 'animate-bounce' : ''}
                />
              </g>
            );
          })}

          {/* 6. PLAYER 1 (CYAN GLOWING CONE & POINTER) */}
          {(() => {
            const p1x = player.x * cellSize;
            const p1y = player.y * cellSize;

            // Flashlight / view cone vectors
            const beamLength = cellSize * 2.2;
            const theta = Math.atan2(player.dirY, player.dirX);
            const leftAngle = theta - 0.38;
            const rightAngle = theta + 0.38;

            const lx = p1x + Math.cos(leftAngle) * beamLength;
            const ly = p1y + Math.sin(leftAngle) * beamLength;
            const rx = p1x + Math.cos(rightAngle) * beamLength;
            const ry = p1y + Math.sin(rightAngle) * beamLength;

            return (
              <g key="player1-radar">
                {/* Sight/Flashlight cone representation */}
                {player.flashlightActive && (
                  <polygon
                    points={`${p1x},${p1y} ${lx},${ly} ${rx},${ry}`}
                    fill="rgba(34, 211, 238, 0.18)"
                    stroke="none"
                  />
                )}

                {/* Sight beam central line */}
                <line
                  x1={p1x}
                  y1={p1y}
                  x2={p1x + player.dirX * (cellSize * 1.5)}
                  y2={p1y + player.dirY * (cellSize * 1.5)}
                  stroke="#22d3ee"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  opacity={0.85}
                />

                {/* Glow ring */}
                <circle
                  cx={p1x}
                  cy={p1y}
                  r={5}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth={1}
                  className="animate-pulse"
                  opacity={0.7}
                />

                {/* Base Player Circle */}
                <circle
                  cx={p1x}
                  cy={p1y}
                  r={3.8}
                  fill="#22d3ee"
                  stroke="#020617"
                  strokeWidth={1.25}
                />
              </g>
            );
          })()}

          {/* 7. PLAYER 2 (YELLOW GLOWING CONE & POINTER - IF MULTIPLAYER ACTIVATED) */}
          {settings.multiplayer && player2 && (() => {
            const p2x = player2.x * cellSize;
            const p2y = player2.y * cellSize;

            const beamLength = cellSize * 2.2;
            const theta = Math.atan2(player2.dirY, player2.dirX);
            const leftAngle = theta - 0.38;
            const rightAngle = theta + 0.38;

            const lx = p2x + Math.cos(leftAngle) * beamLength;
            const ly = p2y + Math.sin(leftAngle) * beamLength;
            const rx = p2x + Math.cos(rightAngle) * beamLength;
            const ry = p2y + Math.sin(rightAngle) * beamLength;

            return (
              <g key="player2-radar">
                {/* Sight/Flashlight cone representation */}
                {player2.flashlightActive && (
                  <polygon
                    points={`${p2x},${p2y} ${lx},${ly} ${rx},${ry}`}
                    fill="rgba(234, 179, 8, 0.18)"
                    stroke="none"
                  />
                )}

                {/* Sight beam line */}
                <line
                  x1={p2x}
                  y1={p2y}
                  x2={p2x + player2.dirX * (cellSize * 1.5)}
                  y2={p2y + player2.dirY * (cellSize * 1.5)}
                  stroke="#facc15"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  opacity={0.85}
                />

                {/* Glow ring */}
                <circle
                  cx={p2x}
                  cy={p2y}
                  r={5}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth={1}
                  className="animate-pulse"
                  opacity={0.7}
                />

                {/* Base Player Circle */}
                <circle
                  cx={p2x}
                  cy={p2y}
                  r={3.8}
                  fill="#facc15"
                  stroke="#020617"
                  strokeWidth={1.25}
                />
              </g>
            );
          })()}
        </svg>
      </div>

      {/* DETAILED LEGENDS & DIAGNOSTICS */}
      <div className="flex flex-col gap-1.5 text-[10px] bg-zinc-900/40 border border-zinc-900/60 rounded p-2 text-zinc-400">
        <div className="border-b border-zinc-900/80 pb-1 flex justify-between font-bold text-zinc-300">
          <span>REFERENCIA DE MAPA</span>
          <span className="text-[8.5px] cursor-help tracking-widest text-[#22d3ee]">ONLINE</span>
        </div>
        
        {/* Interactive Legends Grid */}
        <div className="grid grid-cols-2 gap-x-2 gap-y-1 mt-0.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#22d3ee] shadow" />
            <span>P1 (Tú)</span>
          </div>
          {settings.multiplayer ? (
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#facc15] shadow" />
              <span>P2 (Aliado)</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-1.5 bg-emerald-850 border border-emerald-700/60 rounded-sm" />
              <span>Hécula Verde</span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="font-bold text-red-400">Payaso (¡Evitar!)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-sm bg-yellow-400 animate-ping" />
            <span className="font-semibold text-yellow-300">Caja Regalo (Llave)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-sm border border-red-500 bg-red-600/35" />
            <span>Rejas de Colores</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-sm bg-purple-950 border border-purple-900/50" />
            <span>Espinas Espesas</span>
          </div>
        </div>

        {/* Status text */}
        <div className="mt-1 pt-1.5 border-t border-zinc-900/80 text-[9px] text-zinc-500 flex justify-between items-center bg-black/20 px-1 rounded">
          <div className="flex items-center gap-1">
            <AlertTriangle className="size-2.5 text-amber-500" />
            <span>Regalos pendientes de abrir:</span>
          </div>
          <span className="font-mono font-bold text-yellow-400">
            {keys.filter(k => !k.collected).length} / 5
          </span>
        </div>
      </div>
    </div>
  );
}
