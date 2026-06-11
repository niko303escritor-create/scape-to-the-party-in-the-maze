import React, { useEffect, useRef, useState } from 'react';
import { GameState, Player, Clown, Battery, ColoredKey, ColoredDoor, StunGunPickup, AmmoPickup, BulletNode, GameSettings } from '../types';
import {
  MAZE_GRID,
  MAZE_COLS,
  MAZE_ROWS,
  PLAYER_START_X,
  PLAYER_START_Y,
  CLOWN_START_X,
  CLOWN_START_Y,
  CLOWN_START_X_2,
  CLOWN_START_Y_2,
  getInitialDoors,
  checkWallCollision,
  findShortestPath,
  getInitialKeys,
  getInitialBatteries,
  getInitialStunGuns,
  getInitialAmmoPickups,
} from '../maze';
import { Sound } from '../audio';
import GameHUD from './GameHUD';
import RetroMazeRadar from './RetroMazeRadar';

interface RaycasterGameProps {
  settings: GameSettings;
  setSettings: (s: GameSettings | ((prev: GameSettings) => GameSettings)) => void;
  gameState: GameState;
  setGameState: (state: GameState) => void;
  onGoToMenu: () => void;
  onGameEnd?: (keysCount: number) => void;
}

export default function RaycasterGame({
  settings,
  setSettings,
  gameState,
  setGameState,
  onGoToMenu,
  onGameEnd,
}: RaycasterGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Active game mode dynamically resolved
  const [activeMode, setActiveMode] = useState<'classic' | 'two_clowns' | 'invisible_clown'>('classic');

  // States
  const [player, setPlayer] = useState<Player>({
    x: PLAYER_START_X,
    y: PLAYER_START_Y,
    dirX: 1, // Facing East initially
    dirY: 0,
    planeX: 0,
    planeY: 0.66, // standard 66-degree field of view
    health: 100,
    stamina: 100,
    isSprinting: false,
    flashlightActive: true,
    flashlightBattery: 100,
    panic: 0,
    keysCollected: [],
    hasPistol: false,
    ammo: 0,
    lastShotTime: 0,
  });

  const [player2, setPlayer2] = useState<Player>({
    x: PLAYER_START_X,
    y: PLAYER_START_Y,
    dirX: 1, // Facing East initially
    dirY: 0,
    planeX: 0,
    planeY: 0.66,
    health: 100,
    stamina: 100,
    isSprinting: false,
    flashlightActive: true,
    flashlightBattery: 100,
    panic: 0,
    keysCollected: [],
    hasPistol: false,
    ammo: 0,
    lastShotTime: 0,
  });

  const [clowns, setClowns] = useState<Clown[]>([]);
  const [doors, setDoors] = useState<ColoredDoor[]>([]);
  const [keys, setKeys] = useState<ColoredKey[]>([]);
  const [batteries, setBatteries] = useState<Battery[]>([]);
  const [stunGuns, setStunGuns] = useState<StunGunPickup[]>([]);
  const [ammoPickups, setAmmoPickups] = useState<AmmoPickup[]>([]);

  const [alertMessage, setAlertMessage] = useState<string>('');
  const [jumpscareTimer, setJumpscareTimer] = useState<number>(0);
  const [flashScreenTime, setFlashScreenTime] = useState<number>(0); // for weapon shooting effect

  // Virtual touch control fallback
  const [virtualTouchControls, setVirtualTouchControls] = useState({
    moveForward: false,
    moveBackward: false,
    turnLeft: false,
    turnRight: false,
    sprint: false,
  });

  // Refs for loops to avoid state delays
  const playerRef = useRef<Player>(player);
  const player2Ref = useRef<Player>(player2);
  const clownsRef = useRef<Clown[]>(clowns);
  const keysRef = useRef<ColoredKey[]>(keys);
  const batteriesRef = useRef<Battery[]>(batteries);
  const stunGunsRef = useRef<StunGunPickup[]>(stunGuns);
  const ammoPickupsRef = useRef<AmmoPickup[]>(ammoPickups);
  const doorsRef = useRef<ColoredDoor[]>(doors);

  // Synchronize state changes to refs
  useEffect(() => { playerRef.current = player; }, [player]);
  useEffect(() => { player2Ref.current = player2; }, [player2]);
  useEffect(() => { clownsRef.current = clowns; }, [clowns]);
  useEffect(() => { keysRef.current = keys; }, [keys]);
  useEffect(() => { batteriesRef.current = batteries; }, [batteries]);
  useEffect(() => { stunGunsRef.current = stunGuns; }, [stunGuns]);
  useEffect(() => { ammoPickupsRef.current = ammoPickups; }, [ammoPickups]);
  useEffect(() => { doorsRef.current = doors; }, [doors]);

  // Master key color for final escape gate
  const masterExitKey = useRef<'red' | 'blue' | 'yellow' | 'green' | 'purple'>('red');

  // Keys pressed
  const keysPressed = useRef<{ [key: string]: boolean }>({});

  // Mouse look
  const isDragging = useRef<boolean>(false);
  const lastMouseX = useRef<number>(0);

  // Offscreen canvas textures registry
  const textureRegistry = useRef<{
    clownFace: HTMLCanvasElement | null;
    clownGlowEye: HTMLCanvasElement | null;
    keyRed: HTMLCanvasElement | null;
    keyBlue: HTMLCanvasElement | null;
    keyYellow: HTMLCanvasElement | null;
    keyGreen: HTMLCanvasElement | null;
    keyPurple: HTMLCanvasElement | null;
    batteryPack: HTMLCanvasElement | null;
    stunGunSprite: HTMLCanvasElement | null;
    ammoPackSprite: HTMLCanvasElement | null;
    exitGate: HTMLCanvasElement | null;
    hedge1: HTMLCanvasElement | null;
    hedge2: HTMLCanvasElement | null;
    hedge3: HTMLCanvasElement | null;
    kidP1: HTMLCanvasElement | null;
    kidP2: HTMLCanvasElement | null;
  }>({
    clownFace: null,
    clownGlowEye: null,
    keyRed: null,
    keyBlue: null,
    keyYellow: null,
    keyGreen: null,
    keyPurple: null,
    batteryPack: null,
    stunGunSprite: null,
    ammoPackSprite: null,
    exitGate: null,
    hedge1: null,
    hedge2: null,
    hedge3: null,
    kidP1: null,
    kidP2: null,
  });

  // Timers
  const lastTimeRef = useRef<number>(0);
  const stepSoundTimer = useRef<number>(0);
  const clownGiggleTimer = useRef<number>(0);

  // INITIALIZE GAME WORLD ONCE AT STARTUP
  useEffect(() => {
    // 1. Resolve Game modifier mode
    let targetMode: 'classic' | 'two_clowns' | 'invisible_clown' = 'classic';
    if (settings.modifier === 'random') {
      const rolls: ('classic' | 'two_clowns' | 'invisible_clown')[] = ['classic', 'two_clowns', 'invisible_clown'];
      targetMode = rolls[Math.floor(Math.random() * rolls.length)];
    } else {
      targetMode = settings.modifier as any;
    }
    setActiveMode(targetMode);

    // 2. Select a random door color to contain the real exit gate
    const exitColors: ('red' | 'blue' | 'yellow')[] = ['red', 'blue', 'yellow'];
    const selectedRealExitColor = exitColors[Math.floor(Math.random() * exitColors.length)];

    // Select the ONE master key color needed to escape (out of the 5 colors)
    const allKeyColors: ('red' | 'blue' | 'yellow' | 'green' | 'purple')[] = ['red', 'blue', 'yellow', 'green', 'purple'];
    masterExitKey.current = allKeyColors[Math.floor(Math.random() * allKeyColors.length)];

    // 3. Populate entities
    setDoors(getInitialDoors(selectedRealExitColor));
    setKeys(getInitialKeys());
    setBatteries(getInitialBatteries());
    setStunGuns(getInitialStunGuns());
    setAmmoPickups(getInitialAmmoPickups());

    const initPlayer1 = {
      x: settings.multiplayer ? 1.3 : PLAYER_START_X,
      y: PLAYER_START_Y,
      dirX: 1,
      dirY: 0,
      planeX: 0,
      planeY: 0.66,
      health: 100,
      stamina: 100,
      isSprinting: false,
      flashlightActive: true,
      flashlightBattery: 100,
      panic: 0,
      keysCollected: [],
      hasPistol: false,
      ammo: 0,
      lastShotTime: 0,
    };

    const initPlayer2 = {
      x: settings.multiplayer ? 1.7 : PLAYER_START_X,
      y: PLAYER_START_Y,
      dirX: 1,
      dirY: 0,
      planeX: 0,
      planeY: 0.66,
      health: 100,
      stamina: 100,
      isSprinting: false,
      flashlightActive: true,
      flashlightBattery: 100,
      panic: 0,
      keysCollected: [],
      hasPistol: false,
      ammo: 0,
      lastShotTime: 0,
    };

    playerRef.current = initPlayer1;
    player2Ref.current = initPlayer2;
    setPlayer(initPlayer1);
    setPlayer2(initPlayer2);

    let defaultClownSpeed = 0.024;
    if (settings.difficulty === 'easy') defaultClownSpeed = 0.018;
    if (settings.difficulty === 'nightmare') defaultClownSpeed = 0.035;

    // Load Spook Clowns list
    const initialClowns: Clown[] = [];
    if (targetMode === 'two_clowns') {
      initialClowns.push({
        id: 1,
        x: CLOWN_START_X,
        y: CLOWN_START_Y,
        speed: defaultClownSpeed,
        state: 'wandering',
        stunTimer: 0,
        angle: 0,
        lastGridX: Math.floor(CLOWN_START_X),
        lastGridY: Math.floor(CLOWN_START_Y),
      });
      initialClowns.push({
        id: 2,
        x: CLOWN_START_X_2,
        y: CLOWN_START_Y_2,
        speed: defaultClownSpeed * 0.9,
        state: 'wandering',
        stunTimer: 0,
        angle: 0,
        lastGridX: Math.floor(CLOWN_START_X_2),
        lastGridY: Math.floor(CLOWN_START_Y_2),
      });
    } else {
      initialClowns.push({
        id: 1,
        x: CLOWN_START_X,
        y: CLOWN_START_Y,
        speed: defaultClownSpeed,
        state: 'wandering',
        stunTimer: 0,
        angle: 0,
        lastGridX: Math.floor(CLOWN_START_X),
        lastGridY: Math.floor(CLOWN_START_Y),
      });
    }
    setClowns(initialClowns);

    // Sound start
    generateOffscreenTextures();
    Sound.init();
    Sound.startHeartbeatLoop(() => playerRef.current.panic);

    // Warm instructions alert
    setAlertMessage(`MODO INICIADO: ${targetMode === 'two_clowns' ? '¡Doble Payaso!' : targetMode === 'invisible_clown' ? 'Payaso Invisible (Usa linterna)' : 'Clásico horror'}`);
    setTimeout(() => setAlertMessage(''), 5000);

    return () => {
      Sound.stopHeartbeatLoop();
    };
  }, [gameState, settings.difficulty, settings.modifier]);

  // Procedural canvas textures creation to ensure extremely crisp retro renders
  const generateOffscreenTextures = () => {
    const pixelateCanvas = (canvas: HTMLCanvasElement, pixelSize: number) => {
      const ctx = canvas.getContext('2d')!;
      const w = canvas.width;
      const h = canvas.height;
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = Math.max(8, Math.round(w / pixelSize));
      tempCanvas.height = Math.max(8, Math.round(h / pixelSize));
      const tempCtx = tempCanvas.getContext('2d')!;
      tempCtx.imageSmoothingEnabled = false;
      ctx.imageSmoothingEnabled = false;
      tempCtx.drawImage(canvas, 0, 0, w, h, 0, 0, tempCanvas.width, tempCanvas.height);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(tempCanvas, 0, 0, tempCanvas.width, tempCanvas.height, 0, 0, w, h);
    };

    // 1. CLOWN FACE TEXTURE
    const canvasClown = document.createElement('canvas');
    canvasClown.width = 256;
    canvasClown.height = 256;
    const ctxC = canvasClown.getContext('2d')!;
    
    // Draw hair back
    ctxC.fillStyle = '#ff7a00'; // curly bright orange clown hair
    ctxC.beginPath();
    ctxC.arc(60, 110, 48, 0, Math.PI * 2);
    ctxC.arc(196, 110, 48, 0, Math.PI * 2);
    ctxC.arc(50, 150, 40, 0, Math.PI * 2);
    ctxC.arc(206, 150, 40, 0, Math.PI * 2);
    ctxC.fill();

    // Draw pale white face circle
    ctxC.fillStyle = '#fbf0f0';
    ctxC.beginPath();
    ctxC.arc(128, 128, 70, 0, Math.PI * 2);
    ctxC.fill();
    ctxC.lineWidth = 4;
    ctxC.strokeStyle = '#222222';
    ctxC.stroke();

    // Star makeup eyes
    ctxC.fillStyle = '#2563eb';
    ctxC.beginPath();
    ctxC.moveTo(90, 75);
    ctxC.lineTo(110, 115);
    ctxC.lineTo(80, 110);
    ctxC.closePath();
    ctxC.fill();
    
    ctxC.beginPath();
    ctxC.moveTo(166, 75);
    ctxC.lineTo(176, 110);
    ctxC.lineTo(146, 115);
    ctxC.closePath();
    ctxC.fill();

    // Sockets with red glowing eyes
    ctxC.fillStyle = '#080511';
    ctxC.beginPath();
    ctxC.arc(95, 100, 15, 0, Math.PI * 2);
    ctxC.arc(161, 100, 15, 0, Math.PI * 2);
    ctxC.fill();

    ctxC.fillStyle = '#ea580c';
    ctxC.beginPath();
    ctxC.arc(95, 100, 5, 0, Math.PI * 2);
    ctxC.arc(161, 100, 5, 0, Math.PI * 2);
    ctxC.fill();

    // Large blue nose
    ctxC.fillStyle = '#1d4ed8';
    ctxC.beginPath();
    ctxC.arc(128, 118, 18, 0, Math.PI * 2);
    ctxC.fill();

    // Sinister grinning mouth with yellow teeth
    ctxC.strokeStyle = '#dc2626';
    ctxC.lineWidth = 6;
    ctxC.beginPath();
    ctxC.arc(128, 142, 42, 0.1, Math.PI - 0.1, false);
    ctxC.stroke();

    ctxC.fillStyle = '#fef08a';
    ctxC.beginPath();
    ctxC.moveTo(100, 155);
    ctxC.lineTo(105, 170);
    ctxC.lineTo(110, 157);
    ctxC.lineTo(118, 168);
    ctxC.lineTo(124, 158);
    ctxC.lineTo(132, 168);
    ctxC.lineTo(138, 158);
    ctxC.lineTo(146, 170);
    ctxC.lineTo(152, 155);
    ctxC.closePath();
    ctxC.fill();

    pixelateCanvas(canvasClown, 5); // 16-bit style pixelation
    textureRegistry.current.clownFace = canvasClown;

    // 1B. INVISIBLE MODE CHRONIC EYE GLOW
    const canvasGlowEye = document.createElement('canvas');
    canvasGlowEye.width = 64;
    canvasGlowEye.height = 64;
    const ctxGE = canvasGlowEye.getContext('2d')!;
    ctxGE.fillStyle = 'rgba(0,0,0,0)';
    ctxGE.fillRect(0, 0, 64, 64);
    // Glowing red slits
    const gradE = ctxGE.createRadialGradient(32, 32, 1, 32, 32, 16);
    gradE.addColorStop(0, '#ff1a1a');
    gradE.addColorStop(0.3, 'rgba(239, 68, 68, 0.7)');
    gradE.addColorStop(1, 'rgba(0,0,0,0)');
    ctxGE.fillStyle = gradE;
    ctxGE.beginPath();
    ctxGE.arc(32, 32, 16, 0, Math.PI * 2);
    ctxGE.fill();
    pixelateCanvas(canvasGlowEye, 4); // 16-bit style pixelation
    textureRegistry.current.clownGlowEye = canvasGlowEye;

    // Helper key maker (Gift Box containing keys)
    const makeKeyTexture = (color: string) => {
      const canv = document.createElement('canvas');
      canv.width = 128;
      canv.height = 128;
      const ctx = canv.getContext('2d')!;

      // Background transparent
      ctx.clearRect(0, 0, 128, 128);

      // Draw box body (bottom part)
      ctx.fillStyle = color;
      ctx.fillRect(34, 52, 60, 56);

      // Lid of the gift box (slightly wider, on top of body)
      ctx.fillStyle = color;
      ctx.fillRect(28, 38, 72, 16);

      // Draw dark borders to make the box pop inside dark 3D maze
      ctx.strokeStyle = '#050510';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(34, 52, 60, 56);
      ctx.strokeRect(28, 38, 72, 16);

      // Ribbon wrap (vertical & horizontal bands) for contrast
      // Choose contrasting ribbon colors based on box color
      let ribbonColor = '#facc15'; // default gold
      if (color === '#fc1d1d') ribbonColor = '#ffffff'; // red box -> white ribbon
      if (color === '#1d79fc') ribbonColor = '#facc15'; // blue box -> gold ribbon
      if (color === '#facc15') ribbonColor = '#e0f2fe'; // yellow box -> metallic teal ribbon

      ctx.fillStyle = ribbonColor;
      
      // Vertical band on body and lid
      ctx.fillRect(57, 52, 14, 56);
      ctx.fillRect(57, 38, 14, 16);
      
      // Horizontal band on lid
      ctx.fillRect(28, 43, 72, 6);

      // Stroke details for ribbon
      ctx.strokeStyle = '#050510';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(57, 52, 14, 56);
      ctx.strokeRect(57, 38, 14, 16);

      // Draw the bow loops on top (x: 64, y: 38)
      ctx.fillStyle = ribbonColor;
      ctx.beginPath();
      // left loop
      ctx.ellipse(48, 26, 15, 9, -Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      // right loop
      ctx.ellipse(80, 26, 15, 9, Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Draw center knot of bow
      ctx.beginPath();
      ctx.arc(64, 32, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Gold outline key drawing peeking on the box
      ctx.strokeStyle = '#facc15';
      ctx.fillStyle = '#eab308';
      ctx.lineWidth = 2.0;

      // Key head ring
      ctx.beginPath();
      ctx.arc(64, 76, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fill();

      // Key shaft and bits
      ctx.beginPath();
      ctx.moveTo(64, 83);
      ctx.lineTo(64, 100);
      ctx.moveTo(64, 90);
      ctx.lineTo(69, 90);
      ctx.moveTo(64, 96);
      ctx.lineTo(69, 96);
      ctx.stroke();

      return canv;
    };

    textureRegistry.current.keyRed = makeKeyTexture('#fc1d1d');
    textureRegistry.current.keyBlue = makeKeyTexture('#1d79fc');
    textureRegistry.current.keyYellow = makeKeyTexture('#facc15');
    textureRegistry.current.keyGreen = makeKeyTexture('#22c55e');
    textureRegistry.current.keyPurple = makeKeyTexture('#a855f7');

    // KID P1 TEXTURE
    const canvasKid1 = document.createElement('canvas');
    canvasKid1.width = 120;
    canvasKid1.height = 120;
    const ctxK1 = canvasKid1.getContext('2d')!;
    ctxK1.clearRect(0, 0, 120, 120);
    // Body/t-shirt
    ctxK1.fillStyle = '#ef4444'; // Red shirt
    ctxK1.beginPath();
    ctxK1.moveTo(35, 120);
    ctxK1.lineTo(85, 120);
    ctxK1.lineTo(76, 80);
    ctxK1.lineTo(44, 80);
    ctxK1.closePath();
    ctxK1.fill();
    ctxK1.strokeStyle = '#020617';
    ctxK1.lineWidth = 2.5;
    ctxK1.stroke();
    // Stripes
    ctxK1.fillStyle = '#ffffff';
    ctxK1.fillRect(45, 92, 30, 8);
    ctxK1.fillRect(42, 106, 36, 8);
    // Head
    ctxK1.fillStyle = '#ffedd5';
    ctxK1.beginPath();
    ctxK1.arc(60, 56, 22, 0, Math.PI * 2);
    ctxK1.fill();
    ctxK1.stroke();
    // Adventure glasses
    ctxK1.strokeStyle = '#0284c7';
    ctxK1.lineWidth = 3;
    ctxK1.beginPath();
    ctxK1.arc(50, 54, 7, 0, Math.PI * 2);
    ctxK1.arc(70, 54, 7, 0, Math.PI * 2);
    ctxK1.stroke();
    ctxK1.strokeStyle = '#020617';
    ctxK1.lineWidth = 1.5;
    ctxK1.beginPath();
    ctxK1.moveTo(57, 54);
    ctxK1.lineTo(63, 54);
    ctxK1.stroke();
    // Red hat
    ctxK1.fillStyle = '#ef4444';
    ctxK1.beginPath();
    ctxK1.arc(60, 42, 18, Math.PI, Math.PI * 2);
    ctxK1.fill();
    ctxK1.fillRect(60, 36, 25, 6);
    // Eyes
    ctxK1.fillStyle = '#020617';
    ctxK1.beginPath();
    ctxK1.arc(50, 54, 2, 0, Math.PI * 2);
    ctxK1.arc(70, 54, 2, 0, Math.PI * 2);
    ctxK1.fill();
    // Smile
    ctxK1.strokeStyle = '#ef4444';
    ctxK1.lineWidth = 2;
    ctxK1.beginPath();
    ctxK1.arc(60, 62, 5, 0.1, Math.PI - 0.1);
    ctxK1.stroke();
    pixelateCanvas(canvasKid1, 4); // 16-bit style pixelation
    textureRegistry.current.kidP1 = canvasKid1;

    // KID P2 TEXTURE
    const canvasKid2 = document.createElement('canvas');
    canvasKid2.width = 120;
    canvasKid2.height = 120;
    const ctxK2 = canvasKid2.getContext('2d')!;
    ctxK2.clearRect(0, 0, 120, 120);
    // Body/hoodie
    ctxK2.fillStyle = '#22c55e'; // Green hoodie
    ctxK2.beginPath();
    ctxK2.moveTo(35, 120);
    ctxK2.lineTo(85, 120);
    ctxK2.lineTo(76, 80);
    ctxK2.lineTo(44, 80);
    ctxK2.closePath();
    ctxK2.fill();
    ctxK2.strokeStyle = '#020617';
    ctxK2.lineWidth = 2.5;
    ctxK2.stroke();
    // Pocket
    ctxK2.fillStyle = '#15803d';
    ctxK2.fillRect(48, 100, 24, 15);
    // Head
    ctxK2.fillStyle = '#fae8ff';
    ctxK2.beginPath();
    ctxK2.arc(60, 56, 22, 0, Math.PI * 2);
    ctxK2.fill();
    ctxK2.stroke();
    // Wild curly hair
    ctxK2.fillStyle = '#facc15';
    ctxK2.beginPath();
    ctxK2.arc(44, 42, 9, 0, Math.PI * 2);
    ctxK2.arc(55, 36, 11, 0, Math.PI * 2);
    ctxK2.arc(68, 36, 11, 0, Math.PI * 2);
    ctxK2.arc(78, 42, 9, 0, Math.PI * 2);
    ctxK2.arc(42, 52, 7, 0, Math.PI * 2);
    ctxK2.arc(78, 52, 7, 0, Math.PI * 2);
    ctxK2.fill();
    // Anime eyes
    ctxK2.fillStyle = '#ffffff';
    ctxK2.beginPath();
    ctxK2.arc(50, 54, 5, 0, Math.PI * 2);
    ctxK2.arc(70, 54, 5, 0, Math.PI * 2);
    ctxK2.fill();
    ctxK2.strokeStyle = '#020617';
    ctxK2.lineWidth = 1.2;
    ctxK2.strokeRect(45, 49, 10, 10);
    ctxK2.strokeRect(65, 49, 10, 10);
    ctxK2.fillStyle = '#1d4ed8'; // Blue pup
    ctxK2.beginPath();
    ctxK2.arc(50, 54, 2.5, 0, Math.PI * 2);
    ctxK2.arc(70, 54, 2.5, 0, Math.PI * 2);
    ctxK2.fill();
    // Smile
    ctxK2.strokeStyle = '#b91c1c';
    ctxK2.lineWidth = 2;
    ctxK2.beginPath();
    ctxK2.arc(60, 62, 6, 0, Math.PI);
    ctxK2.stroke();
    pixelateCanvas(canvasKid2, 4); // 16-bit style pixelation
    textureRegistry.current.kidP2 = canvasKid2;

    // BATTERY PACK TEXTURE
    const canvasBat = document.createElement('canvas');
    canvasBat.width = 64;
    canvasBat.height = 128;
    const ctxB = canvasBat.getContext('2d')!;
    ctxB.fillStyle = '#111827';
    ctxB.fillRect(12, 20, 40, 90);
    ctxB.fillStyle = '#fbbf24';
    ctxB.fillRect(24, 10, 16, 10);
    ctxB.fillStyle = '#22c55e'; // Green neon charge bolts
    ctxB.beginPath();
    ctxB.moveTo(32, 40); ctxB.lineTo(22, 65); ctxB.lineTo(34, 65);
    ctxB.lineTo(32, 90); ctxB.lineTo(42, 65); ctxB.lineTo(30, 65);
    ctxB.fill();
    textureRegistry.current.batteryPack = canvasBat;

    // STUN GUN SPRITE TEXTURE
    const canvasST = document.createElement('canvas');
    canvasST.width = 120;
    canvasST.height = 120;
    const ctxST = canvasST.getContext('2d')!;
    // Sci fi core barrel
    ctxST.fillStyle = '#374151';
    ctxST.fillRect(20, 50, 70, 24);
    ctxST.fillStyle = '#1f2937';
    ctxST.fillRect(30, 74, 16, 30); // handle
    // Cyan electric plasma sphere
    ctxST.fillStyle = '#22d3ee';
    ctxST.beginPath();
    ctxST.arc(92, 62, 10, 0, Math.PI * 2);
    ctxST.fill();
    // High tech sparks
    ctxST.strokeStyle = '#22d3ee';
    ctxST.lineWidth = 2;
    ctxST.beginPath();
    ctxST.moveTo(85, 45); ctxST.lineTo(95, 35);
    ctxST.moveTo(100, 62); ctxST.lineTo(112, 65);
    ctxST.moveTo(85, 75); ctxST.lineTo(95, 80);
    ctxST.stroke();
    textureRegistry.current.stunGunSprite = canvasST;

    // AMMO CLIP SPRITE TEXTURE
    const canvasAM = document.createElement('canvas');
    canvasAM.width = 64;
    canvasAM.height = 64;
    const ctxAM = canvasAM.getContext('2d')!;
    ctxAM.fillStyle = '#7f1d1d';
    ctxAM.fillRect(10, 15, 44, 40);
    // Draw 3 yellow copper batteries
    ctxAM.fillStyle = '#facc15';
    ctxAM.fillRect(16, 8, 8, 8);
    ctxAM.fillRect(28, 8, 8, 8);
    ctxAM.fillRect(40, 8, 8, 8);
    textureRegistry.current.ammoPackSprite = canvasAM;

    // EXIT REJA / SIGN TEXTURE
    const canvasExit = document.createElement('canvas');
    canvasExit.width = 128;
    canvasExit.height = 128;
    const ctxE = canvasExit.getContext('2d')!;
    ctxE.fillStyle = '#111827';
    ctxE.fillRect(0, 0, 128, 128);
    // Iron cages
    ctxE.strokeStyle = '#4b5563';
    ctxE.lineWidth = 6;
    for (let c = 16; c < 128; c += 24) {
      ctxE.strokeRect(c, 0, 2, 128);
    }
    // EXIT SIGN glowing neon
    ctxE.fillStyle = '#065f46';
    ctxE.fillRect(20, 48, 88, 36);
    ctxE.strokeStyle = '#10b981';
    ctxE.strokeRect(20, 48, 88, 36);
    ctxE.font = 'bold 15px sans-serif';
    ctxE.fillStyle = '#10b981';
    ctxE.textAlign = 'center';
    ctxE.fillText('SALIDA', 64, 71);
    textureRegistry.current.exitGate = canvasExit;

    // HEDGE WALL TERS & ABANDONED HOUSE ROOM WALLS WITH BLOOD WRITING
    const makeRealisticPlantWall = (type: 'green_hedge' | 'thorny_creeper' | 'mossy_stone_ivy') => {
      const canv = document.createElement('canvas');
      canv.width = 128;
      canv.height = 128;
      const ctx = canv.getContext('2d')!;

      if (type === 'green_hedge') {
        // Deep background shading
        const grad = ctx.createLinearGradient(0, 0, 0, 128);
        grad.addColorStop(0, '#0d321c'); // top is slightly lighter
        grad.addColorStop(1, '#05180c'); // bottom is deeper shadow
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);

        // Draw organic gnarled vine branches behind the leaves
        ctx.strokeStyle = '#2d1e10'; // brown woody stems
        ctx.lineWidth = 2.5;
        for (let j = 0; j < 5; j++) {
          ctx.beginPath();
          ctx.moveTo(Math.random() * 128, 0);
          ctx.bezierCurveTo(Math.random() * 128, 40, Math.random() * 128, 80, Math.random() * 128, 128);
          ctx.stroke();
        }

        // Draw overlapping shaded 3D leaves (about 400 leaves!)
        for (let i = 0; i < 400; i++) {
          const lx = Math.random() * 128;
          const ly = Math.random() * 128;
          // Leaf shape
          const w = Math.random() * 12 + 4;
          const h = Math.random() * 8 + 3;
          const angle = Math.random() * Math.PI * 2;
          
          // Realistic shading with 3D gradients
          const leafGrad = ctx.createRadialGradient(lx, ly, 1, lx, ly, w);
          // Pick a variety of lush greens
          const r = Math.random();
          let baseGreen = '#22c55e';
          let highlightGreen = '#86efac';
          let shadowGreen = '#14532d';
          if (r < 0.3) {
            baseGreen = '#15803d'; highlightGreen = '#4ade80'; shadowGreen = '#062f17';
          } else if (r < 0.6) {
            baseGreen = '#1e3a1e'; highlightGreen = '#85b885'; shadowGreen = '#071807';
          } else if (r < 0.8) {
            baseGreen = '#10b981'; highlightGreen = '#a7f3d0'; shadowGreen = '#022c22';
          } else {
            baseGreen = '#eab308'; highlightGreen = '#fef08a'; shadowGreen = '#713f12'; // dry highlight leaves
          }
          leafGrad.addColorStop(0, highlightGreen);
          leafGrad.addColorStop(0.3, baseGreen);
          leafGrad.addColorStop(1, shadowGreen);

          // Draw leaves
          ctx.fillStyle = leafGrad;
          ctx.beginPath();
          ctx.ellipse(lx, ly, w, h, angle, 0, Math.PI * 2);
          ctx.fill();

          // Underlay leaf shadow
          ctx.fillStyle = 'rgba(2, 10, 4, 0.42)';
          ctx.fillRect(lx + 2, ly + w / 2, 2.2, 2.2);
        }

        // Add glowing yellow neon wild blooms
        ctx.fillStyle = '#fef08a';
        ctx.shadowColor = '#eab308';
        for (let b = 0; b < 10; b++) {
          ctx.shadowBlur = 4;
          ctx.beginPath();
          ctx.arc(Math.random() * 128, Math.random() * 128, Math.random() * 3 + 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.shadowBlur = 0; // reset

      } else if (type === 'thorny_creeper') {
        // Red poisonous biohazard plant wall
        const grad = ctx.createLinearGradient(0, 0, 0, 128);
        grad.addColorStop(0, '#110303');
        grad.addColorStop(1, '#1b0202');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);

        // Sinister thorns snaking branches
        ctx.strokeStyle = '#4c0505'; // thick dark red branches
        ctx.lineWidth = 4;
        for (let j = 0; j < 8; j++) {
          const sx = Math.random() * 128;
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.bezierCurveTo(Math.random() * 128, 30, Math.random() * 128, 90, Math.random() * 128, 128);
          ctx.stroke();

          // Add sharp spikes along the stem
          ctx.fillStyle = '#b91c1c'; // Blood red spikes
          for (let s = 10; s < 128; s += 22) {
            ctx.beginPath();
            ctx.moveTo(sx, s);
            ctx.lineTo(sx - 8, s - 6);
            ctx.lineTo(sx - 3, s + 3);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(sx, s + 10);
            ctx.lineTo(sx + 8, s + 4);
            ctx.lineTo(sx + 3, s + 14);
            ctx.closePath();
            ctx.fill();
          }
        }

        // Draw deep teal, dried brown, and red leaves of the evil hedge.
        for (let i = 0; i < 350; i++) {
          const lx = Math.random() * 128;
          const ly = Math.random() * 128;
          const w = Math.random() * 10 + 3;
          const h = Math.random() * 6 + 2;
          const angle = Math.random() * Math.PI * 2;

          const lGrad = ctx.createRadialGradient(lx, ly, 1, lx, ly, w);
          const rand = Math.random();
          let baseC = '#7f1d1d'; // blood leaf
          let highC = '#f87171';
          let shadowC = '#450a0a';
          if (rand < 0.4) {
            baseC = '#065f46'; highC = '#34d399'; shadowC = '#022c22'; // sick teal green
          } else if (rand < 0.75) {
            baseC = '#111827'; highC = '#4b5563'; shadowC = '#030712'; // decaying black
          }
          lGrad.addColorStop(0, highC);
          lGrad.addColorStop(0.3, baseC);
          lGrad.addColorStop(1, shadowC);

          ctx.fillStyle = lGrad;
          ctx.beginPath();
          ctx.ellipse(lx, ly, w, h, angle, 0, Math.PI * 2);
          ctx.fill();
        }

        // Blood splattered dripping warnings on the thorny wall
        const scaryTexts = ['CORRE', 'MORIRÁS', 'NO ESPERANZA'];
        const word = scaryTexts[Math.floor(Math.random() * scaryTexts.length)];
        ctx.fillStyle = '#b91c1c';
        ctx.font = 'bold 15px monospace';
        ctx.textAlign = 'center';
        ctx.shadowColor = '#450a0a';
        ctx.shadowBlur = 4;
        ctx.fillText(word, 64, 68);
        ctx.shadowBlur = 0;

        // Dripping trails
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(45, 73, 2.5, 15);
        ctx.fillRect(72, 73, 2.0, 25);

      } else {
        // mossy_stone_ivy: ancient granite brick masonry covered in crawling ivy leaves
        ctx.fillStyle = '#242426'; // dark grey slate
        ctx.fillRect(0, 0, 128, 128);

        // Brick masonry joint lines
        ctx.strokeStyle = '#111112';
        ctx.lineWidth = 3;
        for (let y = 16; y < 128; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(128, y);
          ctx.stroke();

          const offset = (y % 64 === 0) ? 32 : 0;
          for (let x = offset; x < 128; x += 64) {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x, y + 32);
            ctx.stroke();
          }
        }

        // Draw green moss cushions blooming in joint cracks and corners
        ctx.fillStyle = '#064e3b';
        ctx.globalAlpha = 0.5;
        ctx.fillRect(10, 12, 38, 18);
        ctx.fillRect(52, 58, 48, 22);
        ctx.fillRect(12, 100, 32, 24);
        ctx.globalAlpha = 1.0;

        // Overlay creeping ivy thick vine stems
        ctx.strokeStyle = '#1e293b'; // dark vine cords
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(35, 0); ctx.lineTo(44, 40); ctx.lineTo(25, 80); ctx.lineTo(38, 128);
        ctx.moveTo(90, 0); ctx.lineTo(82, 50); ctx.lineTo(105, 95); ctx.lineTo(95, 128);
        ctx.stroke();

        // Overlay creeping ivy leaves wrapping structures (around 180 leaves)
        for (let i = 0; i < 185; i++) {
          const lx = Math.random() * 128;
          const ly = Math.random() * 128;
          // ivy clusters along the vine pathways
          const distToVine1 = Math.abs(lx - (35 + ly * 0.02));
          const distToVine2 = Math.abs(lx - (90 - ly * 0.05));
          if (distToVine1 > 30 && distToVine2 > 30 && Math.random() > 0.35) continue;

          const w = Math.random() * 9 + 3;
          const h = Math.random() * 7 + 2;
          const angle = Math.random() * Math.PI * 2;

          const leafGrad = ctx.createRadialGradient(lx, ly, 1, lx, ly, w);
          const r = Math.random();
          let baseGreen = '#065f46';
          let highlightGreen = '#34d399';
          let shadowGreen = '#022c22';
          if (r < 0.3) {
            baseGreen = '#0ffe7a'; highlightGreen = '#a7ffd5'; shadowGreen = '#055428'; // glowing neon biomoss
          } else if (r < 0.6) {
            baseGreen = '#4d7c0f'; highlightGreen = '#bef264'; shadowGreen = '#1e1b4b';
          }
          leafGrad.addColorStop(0, highlightGreen);
          leafGrad.addColorStop(0.3, baseGreen);
          leafGrad.addColorStop(1, shadowGreen);

          ctx.fillStyle = leafGrad;
          ctx.beginPath();
          ctx.ellipse(lx, ly, w, h, angle, 0, Math.PI * 2);
          ctx.fill();
        }

        // Blood warnings engraved on the ancient stone columns
        ctx.fillStyle = '#7f1d1d';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('NO ESCAPE', 64, 68);
      }

      return canv;
    };

    textureRegistry.current.hedge1 = makeRealisticPlantWall('green_hedge'); // outer vibrant green hedge
    textureRegistry.current.hedge2 = makeRealisticPlantWall('thorny_creeper');  // inner thorny red briar garden
    textureRegistry.current.hedge3 = makeRealisticPlantWall('mossy_stone_ivy'); // inner mossy stone brick with green ivy vines
  };

  // Sound triggering helper
  const triggerFootstepSound = (isSprinting: boolean) => {
    Sound.init();
    Sound.playFootstep(isSprinting);
  };

  const handleFlashlightToggle = (playerIdx: 1 | 2 = 1) => {
    Sound.init();
    Sound.playFlashlightToggle();
    if (playerIdx === 1) {
      setPlayer((prev) => ({
        ...prev,
        flashlightActive: !prev.flashlightActive && prev.flashlightBattery > 0,
      }));
    } else {
      setPlayer2((prev) => ({
        ...prev,
        flashlightActive: !prev.flashlightActive && prev.flashlightBattery > 0,
      }));
    }
  };

  // Keyboard controls key bindings
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      Sound.init();
      const code = e.key.toLowerCase();
      
      // Player 1 Flashlight (F)
      if (code === 'f') {
        handleFlashlightToggle(1);
      }
      // Player 2 Flashlight (L)
      if (code === 'l') {
        handleFlashlightToggle(2);
      }
      // Player 1 Shot (Space)
      if (e.key === ' ') {
        e.preventDefault();
        handlePlayerShot(1);
      }
      // Player 2 Shot (Enter)
      if (e.key === 'Enter') {
        e.preventDefault();
        handlePlayerShot(2);
      }
      
      if (e.key === 'Escape') {
        onGoToMenu();
      }
      keysPressed.current[e.key] = true;
      keysPressed.current[e.key.toLowerCase()] = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.key] = false;
      keysPressed.current[e.key.toLowerCase()] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [settings.multiplayer]);

  const handlePlayerShot = (playerIdx: 1 | 2 = 1) => {
    const curPlayer = playerIdx === 1 ? { ...playerRef.current } : { ...player2Ref.current };
    if (!curPlayer.hasPistol) return;
    if (curPlayer.ammo <= 0) {
      setAlertMessage(`⚡ J${playerIdx} SIN ENERGÍA: Buscá munición en los bordes`);
      Sound.playDoorLocked();
      setTimeout(() => setAlertMessage(''), 3000);
      return;
    }

    const nowTime = Date.now();
    if (nowTime - curPlayer.lastShotTime < 800) return; // rate limit

    // Deduct ammo and shoot!
    curPlayer.ammo -= 1;
    curPlayer.lastShotTime = nowTime;
    if (playerIdx === 1) {
      setPlayer(curPlayer);
    } else {
      setPlayer2(curPlayer);
    }

    Sound.playStunShoot();
    setFlashScreenTime(nowTime); // triggering bright cyan 3D flash render overlay

    // Check hit segment line of sight: shoot vector
    let closestClownHit: Clown | null = null;
    let closestClownDist = 999;

    clownsRef.current.forEach((cl) => {
      if (cl.state === 'stunned') return;

      const dist = Math.hypot(cl.x - curPlayer.x, cl.y - curPlayer.y);
      if (dist < 6.5) {
        // Compute alignment angle difference
        const angleToClown = Math.atan2(cl.y - curPlayer.y, cl.x - curPlayer.x);
        let playerFaceAngle = Math.atan2(curPlayer.dirY, curPlayer.dirX);
        let angleDiff = Math.abs(angleToClown - playerFaceAngle);
        if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;

        // Narrow angle crosshair intersection threshold
        if (angleDiff < 0.28) {
          if (dist < closestClownDist) {
            closestClownDist = dist;
            closestClownHit = cl;
          }
        }
      }
    });

    if (closestClownHit) {
      // Stun the clown!
      const targetClown = closestClownHit as Clown;
      const index = clownsRef.current.findIndex((cl) => cl.id === targetClown.id);
      if (index !== -1) {
        const updatedClowns = [...clownsRef.current];
        updatedClowns[index] = {
          ...targetClown,
          state: 'stunned',
          stunTimer: 5.5, // 5.5s stun!
        };
        setClowns(updatedClowns);
        Sound.playClownStunned();
        setAlertMessage(`⚡ ¡IMPACTO DE J${playerIdx}! Payaso aturdido por 5.5 segundos`);
        setTimeout(() => setAlertMessage(''), 4000);
      }
    } else {
      setAlertMessage(`⚡ J${playerIdx} FALLÓ: Descarga fallida (Vuelve a apuntar)`);
      setTimeout(() => setAlertMessage(''), 2500);
    }
  };

  // MOUSE DRAG LOOK SENSITIVITY INTERACTION (IFRAME SAFE)
  const handleMouseDown = (e: React.MouseEvent) => {
    isDragging.current = true;
    lastMouseX.current = e.clientX;
    Sound.init();
    
    // Clicking canvas directly fires weapon if owned
    if (player.hasPistol) {
      handlePlayerShot(1);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current) return;
    const deltaX = e.clientX - lastMouseX.current;
    lastMouseX.current = e.clientX;

    const sens = settings.mouseSensitivity * 0.007;
    rotatePlayer(deltaX * sens);
  };

  const handleMouseUpOrLeave = () => {
    isDragging.current = false;
  };

  const rotatePlayer = (angle: number) => {
    setPlayer((prev) => {
      const oldDirX = prev.dirX;
      const newDirX = prev.dirX * Math.cos(angle) - prev.dirY * Math.sin(angle);
      const newDirY = oldDirX * Math.sin(angle) + prev.dirY * Math.cos(angle);

      const oldPlaneX = prev.planeX;
      const newPlaneX = prev.planeX * Math.cos(angle) - prev.planeY * Math.sin(angle);
      const newPlaneY = oldPlaneX * Math.sin(angle) + prev.planeY * Math.cos(angle);

      return {
        ...prev,
        dirX: newDirX,
        dirY: newDirY,
        planeX: newPlaneX,
        planeY: newPlaneY,
      };
    });
  };

  // MAIN RUN ENGINE cycle
  useEffect(() => {
    if (gameState !== 'playing') return;

    let animFrameId: number;
    lastTimeRef.current = performance.now();

    const gameTick = (time: number) => {
      const deltaMs = time - lastTimeRef.current;
      lastTimeRef.current = time;
      const dt = Math.min(0.1, deltaMs / 1000); // capped

      tickPlayerAndAI(dt);
      renderFrame();

      animFrameId = requestAnimationFrame(gameTick);
    };

    animFrameId = requestAnimationFrame(gameTick);
    return () => cancelAnimationFrame(animFrameId);
  }, [gameState, keys, batteries, stunGuns, ammoPickups, doors, activeMode, virtualTouchControls]);

  // PHYSICS LOOP AND MECHANICAL TRIGGERS
  const tickPlayerAndAI = (dt: number) => {
    const curPlayer = { ...playerRef.current };
    const curPlayer2 = { ...player2Ref.current };
    const curClowns = [...clownsRef.current];
    const curDoors = [...doorsRef.current];

    // --- PLAYER 1 (WASD Controls) ---
    let speedMultiplier1 = 1.0;
    const isMoving1 =
      keysPressed.current['w'] ||
      keysPressed.current['s'] ||
      virtualTouchControls.moveForward || virtualTouchControls.moveBackward;

    const wantsToSprint1 = (keysPressed.current['Shift'] || virtualTouchControls.sprint) && isMoving1;

    if (wantsToSprint1 && curPlayer.stamina > 5) {
      curPlayer.isSprinting = true;
      speedMultiplier1 = 2.1;
      curPlayer.stamina = Math.max(0, curPlayer.stamina - dt * 25);
    } else {
      curPlayer.isSprinting = false;
      curPlayer.stamina = Math.min(100, curPlayer.stamina + dt * 17);
    }

    // P1 Flashlight discharge
    if (curPlayer.flashlightActive) {
      curPlayer.flashlightBattery = Math.max(0, curPlayer.flashlightBattery - dt * 2.5);
      if (curPlayer.flashlightBattery === 0) {
        curPlayer.flashlightActive = false;
      }
    }

    // P1 Movement Check
    let moveSpeed1 = 2.5 * dt * speedMultiplier1;
    let rotSpeed = 1.8 * dt;

    let dx1 = 0;
    let dy1 = 0;

    // Single Player allows both WASD and Arrows, Multiplayer locks P1 to WASD
    if (settings.multiplayer) {
      if (keysPressed.current['w']) {
        dx1 += curPlayer.dirX * moveSpeed1;
        dy1 += curPlayer.dirY * moveSpeed1;
      }
      if (keysPressed.current['s']) {
        dx1 -= curPlayer.dirX * moveSpeed1;
        dy1 -= curPlayer.dirY * moveSpeed1;
      }
      if (keysPressed.current['a']) {
        const angle = -rotSpeed;
        const oldDirX = curPlayer.dirX;
        curPlayer.dirX = curPlayer.dirX * Math.cos(angle) - curPlayer.dirY * Math.sin(angle);
        curPlayer.dirY = oldDirX * Math.sin(angle) + curPlayer.dirY * Math.cos(angle);
        const oldPlaneX = curPlayer.planeX;
        curPlayer.planeX = curPlayer.planeX * Math.cos(angle) - curPlayer.planeY * Math.sin(angle);
        curPlayer.planeY = oldPlaneX * Math.sin(angle) + curPlayer.planeY * Math.cos(angle);
      }
      if (keysPressed.current['d']) {
        const angle = rotSpeed;
        const oldDirX = curPlayer.dirX;
        curPlayer.dirX = curPlayer.dirX * Math.cos(angle) - curPlayer.dirY * Math.sin(angle);
        curPlayer.dirY = oldDirX * Math.sin(angle) + curPlayer.dirY * Math.cos(angle);
        const oldPlaneX = curPlayer.planeX;
        curPlayer.planeX = curPlayer.planeX * Math.cos(angle) - curPlayer.planeY * Math.sin(angle);
        curPlayer.planeY = oldPlaneX * Math.sin(angle) + curPlayer.planeY * Math.cos(angle);
      }
    } else {
      // Classic controls (WASD or Arrows for single player)
      if (keysPressed.current['w'] || keysPressed.current['ArrowUp'] || virtualTouchControls.moveForward) {
        dx1 += curPlayer.dirX * moveSpeed1;
        dy1 += curPlayer.dirY * moveSpeed1;
      }
      if (keysPressed.current['s'] || keysPressed.current['ArrowDown'] || virtualTouchControls.moveBackward) {
        dx1 -= curPlayer.dirX * moveSpeed1;
        dy1 -= curPlayer.dirY * moveSpeed1;
      }
      if (keysPressed.current['a'] || keysPressed.current['ArrowLeft'] || virtualTouchControls.turnLeft) {
        const angle = -rotSpeed;
        const oldDirX = curPlayer.dirX;
        curPlayer.dirX = curPlayer.dirX * Math.cos(angle) - curPlayer.dirY * Math.sin(angle);
        curPlayer.dirY = oldDirX * Math.sin(angle) + curPlayer.dirY * Math.cos(angle);
        const oldPlaneX = curPlayer.planeX;
        curPlayer.planeX = curPlayer.planeX * Math.cos(angle) - curPlayer.planeY * Math.sin(angle);
        curPlayer.planeY = oldPlaneX * Math.sin(angle) + curPlayer.planeY * Math.cos(angle);
      }
      if (keysPressed.current['d'] || keysPressed.current['ArrowRight'] || virtualTouchControls.turnRight) {
        const angle = rotSpeed;
        const oldDirX = curPlayer.dirX;
        curPlayer.dirX = curPlayer.dirX * Math.cos(angle) - curPlayer.dirY * Math.sin(angle);
        curPlayer.dirY = oldDirX * Math.sin(angle) + curPlayer.dirY * Math.cos(angle);
        const oldPlaneX = curPlayer.planeX;
        curPlayer.planeX = curPlayer.planeX * Math.cos(angle) - curPlayer.planeY * Math.sin(angle);
        curPlayer.planeY = oldPlaneX * Math.sin(angle) + curPlayer.planeY * Math.cos(angle);
      }
    }

    if (dx1 !== 0 || dy1 !== 0) {
      const targetPos = checkWallCollision(curPlayer.x + dx1, curPlayer.y + dy1, curDoors, 0.28);
      curPlayer.x = targetPos.x;
      curPlayer.y = targetPos.y;
    }


    // --- JUGADOR 2 (Arrow Keys Controls, only if multiplayer mode is active) ---
    let speedMultiplier2 = 1.0;
    let dx2 = 0;
    let dy2 = 0;

    if (settings.multiplayer) {
      const isMoving2 =
        keysPressed.current['ArrowUp'] ||
        keysPressed.current['ArrowDown'];

      const wantsToSprint2 = (keysPressed.current['Shift'] || keysPressed.current['Control']) && isMoving2;

      if (wantsToSprint2 && curPlayer2.stamina > 5) {
        curPlayer2.isSprinting = true;
        speedMultiplier2 = 2.1;
        curPlayer2.stamina = Math.max(0, curPlayer2.stamina - dt * 25);
      } else {
        curPlayer2.isSprinting = false;
        curPlayer2.stamina = Math.min(100, curPlayer2.stamina + dt * 17);
      }

      // P2 Flashlight discharge
      if (curPlayer2.flashlightActive) {
        curPlayer2.flashlightBattery = Math.max(0, curPlayer2.flashlightBattery - dt * 2.5);
        if (curPlayer2.flashlightBattery === 0) {
          curPlayer2.flashlightActive = false;
        }
      }

      let moveSpeed2 = 2.5 * dt * speedMultiplier2;

      if (keysPressed.current['ArrowUp']) {
        dx2 += curPlayer2.dirX * moveSpeed2;
        dy2 += curPlayer2.dirY * moveSpeed2;
      }
      if (keysPressed.current['ArrowDown']) {
        dx2 -= curPlayer2.dirX * moveSpeed2;
        dy2 -= curPlayer2.dirY * moveSpeed2;
      }
      if (keysPressed.current['ArrowLeft']) {
        const angle = -rotSpeed;
        const oldDirX = curPlayer2.dirX;
        curPlayer2.dirX = curPlayer2.dirX * Math.cos(angle) - curPlayer2.dirY * Math.sin(angle);
        curPlayer2.dirY = oldDirX * Math.sin(angle) + curPlayer2.dirY * Math.cos(angle);
        const oldPlaneX = curPlayer2.planeX;
        curPlayer2.planeX = curPlayer2.planeX * Math.cos(angle) - curPlayer2.planeY * Math.sin(angle);
        curPlayer2.planeY = oldPlaneX * Math.sin(angle) + curPlayer2.planeY * Math.cos(angle);
      }
      if (keysPressed.current['ArrowRight']) {
        const angle = rotSpeed;
        const oldDirX = curPlayer2.dirX;
        curPlayer2.dirX = curPlayer2.dirX * Math.cos(angle) - curPlayer2.dirY * Math.sin(angle);
        curPlayer2.dirY = oldDirX * Math.sin(angle) + curPlayer2.dirY * Math.cos(angle);
        const oldPlaneX = curPlayer2.planeX;
        curPlayer2.planeX = curPlayer2.planeX * Math.cos(angle) - curPlayer2.planeY * Math.sin(angle);
        curPlayer2.planeY = oldPlaneX * Math.sin(angle) + curPlayer2.planeY * Math.cos(angle);
      }

      if (dx2 !== 0 || dy2 !== 0) {
        const targetPos2 = checkWallCollision(curPlayer2.x + dx2, curPlayer2.y + dy2, curDoors, 0.28);
        curPlayer2.x = targetPos2.x;
        curPlayer2.y = targetPos2.y;
      }
    }


    // --- SOUND ENGINE TRIGGERS FOR FOOTSTEPS ---
    if (dx1 !== 0 || dy1 !== 0 || (settings.multiplayer && (dx2 !== 0 || dy2 !== 0))) {
      stepSoundTimer.current += dt * (curPlayer.isSprinting || curPlayer2.isSprinting ? 1.88 : 1.0);
      if (stepSoundTimer.current > 0.45) {
        triggerFootstepSound(curPlayer.isSprinting || curPlayer2.isSprinting);
        stepSoundTimer.current = 0;
      }
    }


    // --- ENTRANCE GATE / KEY DOORS LOGIC ---
    curDoors.forEach((door) => {
      if (!door.opened) {
        const distToP1 = Math.hypot(door.gridX + 0.5 - curPlayer.x, door.gridY + 0.5 - curPlayer.y);
        const distToP2 = settings.multiplayer ? Math.hypot(door.gridX + 0.5 - curPlayer2.x, door.gridY + 0.5 - curPlayer2.y) : 999;
        const closestDoorDist = Math.min(distToP1, distToP2);

        if (closestDoorDist < 0.85) {
          // If either player has the key, we open it
          const p1HasKey = curPlayer.keysCollected.includes(door.color);
          const p2HasKey = settings.multiplayer && curPlayer2.keysCollected.includes(door.color);

          if (p1HasKey || p2HasKey) {
            door.opened = true;
            Sound.playDoorOpened();
            if (door.isRealExit) {
              setAlertMessage(`🔑 ¡LOGRADO! Abrieron la puerta ${door.color.toUpperCase()}. ¡Busquen la reja de SALIDA REAL!`);
            } else {
              setAlertMessage(`🔑 Puerta ${door.color.toUpperCase()} abierta... Pero la habitación está VACÍA. Falsa alarma.`);
            }
            setTimeout(() => setAlertMessage(''), 6000);
          } else {
            // Door locked indicator rattling
            if (keysPressed.current['w'] || keysPressed.current['s'] || keysPressed.current['ArrowUp'] || keysPressed.current['ArrowDown']) {
              Sound.playDoorLocked();
              setAlertMessage(`⚠️ Necesitan la llave ${door.color.toUpperCase()} para abrir esta reja.`);
              setTimeout(() => setAlertMessage(''), 3000);
            }
          }
        }
      } else {
        // If door is active, and leads to exit, and either player touches the victory check item
        if (door.isRealExit) {
          let targetWinX = 2.5; let targetWinY = 4.5;
          if (door.color === 'blue') { targetWinX = 13.5; targetWinY = 4.5; }
          if (door.color === 'yellow') { targetWinX = 8.5; targetWinY = 13.5; }

          const distP1Win = Math.hypot(targetWinX - curPlayer.x, targetWinY - curPlayer.y);
          const distP2Win = settings.multiplayer ? Math.hypot(targetWinX - curPlayer2.x, targetWinY - curPlayer2.y) : 999;

          if (distP1Win < 0.65 || distP2Win < 0.65) {
            const player1HasMaster = curPlayer.keysCollected.includes(masterExitKey.current);
            const player2HasMaster = settings.multiplayer && curPlayer2.keysCollected.includes(masterExitKey.current);

            if (player1HasMaster || player2HasMaster) {
              const collectedKeysCount = keysRef.current.filter((k) => k.collected).length;
              if (onGameEnd) onGameEnd(collectedKeysCount);
              setGameState('victory');
              Sound.playBatteryPickup();
              return;
            } else {
              const nowCheck = Date.now();
              const lastAlert = (window as any).lastMasterAlert || 0;
              if (nowCheck - lastAlert > 3500) {
                (window as any).lastMasterAlert = nowCheck;
                setAlertMessage(`🔑 ¡Esta llave no abre la puerta de salida a la carretera! Busca el color ${masterExitKey.current.toUpperCase()} en los cuartos.`);
                setTimeout(() => setAlertMessage(''), 3000);
              }
            }
          }
        }
      }
    });


    // --- ITEMS PICKUP CHECKS ---
    // Keys (found in Gift Boxes!)
    const keysCopy = [...keysRef.current];
    keysCopy.forEach((k) => {
      if (!k.collected) {
        // P1 check
        let dist = Math.hypot(k.x - curPlayer.x, k.y - curPlayer.y);
        if (dist < 0.45) {
          k.collected = true;
          curPlayer.keysCollected = [...curPlayer.keysCollected, k.color];
          Sound.playBalloonKeyCollected();
          setAlertMessage(`🎁 ¡J1 abrió la caja de regalo! Llave ${k.color.toUpperCase()} obtenida.`);
          setTimeout(() => setAlertMessage(''), 4500);
        } else if (settings.multiplayer) {
          // P2 check
          dist = Math.hypot(k.x - curPlayer2.x, k.y - curPlayer2.y);
          if (dist < 0.45) {
            k.collected = true;
            curPlayer2.keysCollected = [...curPlayer2.keysCollected, k.color];
            Sound.playBalloonKeyCollected();
            setAlertMessage(`🎁 ¡J2 abrió la caja de regalo! Llave ${k.color.toUpperCase()} obtenida.`);
            setTimeout(() => setAlertMessage(''), 4500);
          }
        }
      }
    });
    setKeys(keysCopy);

    // Batteries
    const batsCopy = [...batteriesRef.current];
    batsCopy.forEach((bat) => {
      if (!bat.collected) {
        let dist = Math.hypot(bat.x - curPlayer.x, bat.y - curPlayer.y);
        if (dist < 0.4) {
          bat.collected = true;
          curPlayer.flashlightBattery = Math.min(100, curPlayer.flashlightBattery + 45);
          Sound.playBatteryPickup();
          setAlertMessage('⚡ J1 recogió una Batería (+45% energía)');
          setTimeout(() => setAlertMessage(''), 3000);
        } else if (settings.multiplayer) {
          dist = Math.hypot(bat.x - curPlayer2.x, bat.y - curPlayer2.y);
          if (dist < 0.4) {
            bat.collected = true;
            curPlayer2.flashlightBattery = Math.min(100, curPlayer2.flashlightBattery + 45);
            Sound.playBatteryPickup();
            setAlertMessage('⚡ J2 recogió una Batería (+45% energía)');
            setTimeout(() => setAlertMessage(''), 3000);
          }
        }
      }
    });
    setBatteries(batsCopy);

    // Weapons (Stun guns)
    const gunsCopy = [...stunGunsRef.current];
    gunsCopy.forEach((gun) => {
      if (!gun.collected) {
        let dist = Math.hypot(gun.x - curPlayer.x, gun.y - curPlayer.y);
        if (dist < 0.45) {
          gun.collected = true;
          curPlayer.hasPistol = true;
          curPlayer.ammo = 4;
          Sound.playWeaponPickup();
          setAlertMessage('🚨 J1 RECOGIÓ LA PISTOLA DE ATURDIMIENTO! [ESPACIO] para disparar');
          setTimeout(() => setAlertMessage(''), 6500);
        } else if (settings.multiplayer) {
          dist = Math.hypot(gun.x - curPlayer2.x, gun.y - curPlayer2.y);
          if (dist < 0.45) {
            gun.collected = true;
            curPlayer2.hasPistol = true;
            curPlayer2.ammo = 4;
            Sound.playWeaponPickup();
            setAlertMessage('🚨 J2 RECOGIÓ LA PISTOLA DE ATURDIMIENTO! [ENTER] para disparar');
            setTimeout(() => setAlertMessage(''), 6500);
          }
        }
      }
    });
    setStunGuns(gunsCopy);

    // Ammo Clips
    const ammoCopy = [...ammoPickupsRef.current];
    ammoCopy.forEach((clip) => {
      if (!clip.collected) {
        let dist = Math.hypot(clip.x - curPlayer.x, clip.y - curPlayer.y);
        if (dist < 0.4) {
          clip.collected = true;
          curPlayer.ammo += 3;
          Sound.playWeaponPickup();
          setAlertMessage('🔌 J1 recargó municiones (+3 cargas)');
          setTimeout(() => setAlertMessage(''), 3000);
        } else if (settings.multiplayer) {
          dist = Math.hypot(clip.x - curPlayer2.x, clip.y - curPlayer2.y);
          if (dist < 0.4) {
            clip.collected = true;
            curPlayer2.ammo += 3;
            Sound.playWeaponPickup();
            setAlertMessage('🔌 J2 recargó municiones (+3 cargas)');
            setTimeout(() => setAlertMessage(''), 3000);
          }
        }
      }
    });
    setAmmoPickups(ammoCopy);

    setDoors(curDoors);


    // --- AI SEEK DIRECTIVES & THREATS PATHOUTS ---
    let maximumChasePanic = 0;

    const nextClowns = curClowns.map((cl) => {
      const updatedClown = { ...cl };

      // Distance to both players
      const distToP1 = Math.hypot(updatedClown.x - curPlayer.x, updatedClown.y - curPlayer.y);
      const distToP2 = settings.multiplayer ? Math.hypot(updatedClown.x - curPlayer2.x, updatedClown.y - curPlayer2.y) : 999;

      const closestPlayer = (settings.multiplayer && distToP2 < distToP1) ? curPlayer2 : curPlayer;
      const targetDist = Math.min(distToP1, distToP2);

      // Decaps stun state if appropriate
      if (updatedClown.state === 'stunned') {
        updatedClown.stunTimer -= dt;
        if (updatedClown.stunTimer <= 0) {
          updatedClown.state = 'wandering';
          setAlertMessage('🔴 ¡ALERTA! Un payaso se ha recuperado!');
          setTimeout(() => setAlertMessage(''), 3000);
        }
        return updatedClown; // stays still
      }

      // Flashlight shining stun check from BOTH players
      const lookThreshold = 0.35;
      
      const checkBlind = (p: Player) => {
        if (!p.flashlightActive) return false;
        const dist = Math.hypot(updatedClown.x - p.x, updatedClown.y - p.y);
        if (dist >= 3.2) return false;
        let angleToCl = Math.atan2(updatedClown.y - p.y, updatedClown.x - p.x);
        let pAngle = Math.atan2(p.dirY, p.dirX);
        let angleDiff = Math.abs(angleToCl - pAngle);
        if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;
        return angleDiff < lookThreshold;
      };

      const blindedByP1 = checkBlind(curPlayer);
      const blindedByP2 = settings.multiplayer && checkBlind(curPlayer2);

      if ((blindedByP1 || blindedByP2) && updatedClown.state === 'chasing') {
        updatedClown.state = 'stunned';
        updatedClown.stunTimer = 2.0;
        Sound.playClownStunned();
        setAlertMessage(blindedByP1 ? '🔦 ¡J1 CEGÓ AL PAYASO! Frenado por 2s' : '🔦 ¡J2 CEGÓ AL PAYASO! Frenado por 2s');
        setTimeout(() => setAlertMessage(''), 2500);
        return updatedClown;
      }

      // Giggle triggers panic
      if (updatedClown.state === 'chasing' && targetDist < 6.5) {
        maximumChasePanic = Math.max(maximumChasePanic, Math.max(0, 100 - (targetDist / 6.5) * 100));
      }

      // Wake/Chase state transitions
      if (updatedClown.state === 'wandering' && targetDist < 5.0) {
        updatedClown.state = 'chasing';
        Sound.playChaseWarning();
        if (settings.multiplayer) {
          const chaseName = (closestPlayer === curPlayer) ? 'JUGADOR 1' : 'JUGADOR 2';
          setAlertMessage(`🔴 ¡UN PAYASO PERSIGUE A ${chaseName}!`);
        } else {
          setAlertMessage('🔴 ¡UN PAYASO TE HA VISTO!');
        }
        setTimeout(() => setAlertMessage(''), 2000);
      } else if (updatedClown.state === 'chasing' && targetDist > 11.5) {
        updatedClown.state = 'wandering';
      }

      // BFS short path to the closest victim
      const nextStep = findShortestPath(
        updatedClown.x,
        updatedClown.y,
        closestPlayer.x,
        closestPlayer.y,
        curDoors
      );

      if (nextStep) {
        const actualSpeed = updatedClown.state === 'chasing'
          ? updatedClown.speed * 1.55
          : updatedClown.speed;

        const dirStepX = nextStep.x - updatedClown.x;
        const dirStepY = nextStep.y - updatedClown.y;
        const len = Math.hypot(dirStepX, dirStepY);

        if (len > 0.05) {
          updatedClown.x += (dirStepX / len) * actualSpeed * dt * 50;
          updatedClown.y += (dirStepY / len) * actualSpeed * dt * 50;
        }
      }

      // Check fatal scary bite
      if (targetDist < 0.58 && updatedClown.state !== 'stunned') {
        curPlayer.health = 0;
        curPlayer2.health = 0;
        setGameState('jumpscare');
        Sound.playJumpscareScream();
        setJumpscareTimer(Date.now());
      }

      return updatedClown;
    });

    setClowns(nextClowns);

    // Dynamic Circus Music according to the distance of the nearest active clown (ignoring stunned clowns)
    let minClownDist = 999;
    nextClowns.forEach((cl) => {
      if (cl.state === 'stunned') return;
      const d1 = Math.hypot(cl.x - curPlayer.x, cl.y - curPlayer.y);
      const d2 = settings.multiplayer ? Math.hypot(cl.x - curPlayer2.x, cl.y - curPlayer2.y) : 999;
      minClownDist = Math.min(minClownDist, d1, d2);
    });
    Sound.updateCircusMusic(minClownDist);

    // Giggles clock - faster laughter cycle if the clown is close!
    clownGiggleTimer.current += dt;
    const giggleThreshold = minClownDist < 4.5 ? 4.0 : 10.5;
    if (clownGiggleTimer.current > giggleThreshold) {
      Sound.playClownLaughter();
      clownGiggleTimer.current = 0;
    }

    // Panic & effects
    if (!curPlayer.flashlightActive || (settings.multiplayer && !curPlayer2.flashlightActive)) {
      maximumChasePanic = Math.max(maximumChasePanic, 38);
    }
    curPlayer.panic = curPlayer.panic + (maximumChasePanic - curPlayer.panic) * 0.15;
    curPlayer2.panic = curPlayer2.panic + (maximumChasePanic - curPlayer2.panic) * 0.15;

    // Apply player states
    setPlayer(curPlayer);
    if (settings.multiplayer) {
      setPlayer2(curPlayer2);
    }
  };

  // CHECK JUMPSCARE END TO OVERLAY RETRIES
  useEffect(() => {
    if (gameState !== 'jumpscare') return;
    const checkTimer = setInterval(() => {
      if (Date.now() - jumpscareTimer > 1800) {
        const collectedKeysCount = keysRef.current.filter((k) => k.collected).length;
        if (onGameEnd) onGameEnd(collectedKeysCount);
        setGameState('gameover');
        clearInterval(checkTimer);
      }
    }, 100);
    return () => clearInterval(checkTimer);
  }, [gameState, jumpscareTimer]);

  // CORE RAYCASTER ENGINE DRAWER
  const renderFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    const width = canvas.width;
    const height = canvas.height;

    // Viewport-based rendering helper
    const renderViewport = (p: Player, leftCol: number, rightCol: number) => {
      const vWidth = rightCol - leftCol;

      // Draw starry night sky with twinkling sky gradient
      const skyGrad = ctx.createLinearGradient(leftCol, 0, leftCol, height / 2);
      skyGrad.addColorStop(0, '#020105');
      skyGrad.addColorStop(0.7, '#07050f');
      skyGrad.addColorStop(1, '#0e0b1c');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(leftCol, 0, vWidth, height / 2);

      // Render realistic twinkling stars
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let s = 1; s <= 28; s++) {
        // Deterministic but random-looking star placement
        const starX = leftCol + ((s * 153) % vWidth);
        const starY = (s * 37) % (height / 2 - 10);
        const twinkle = 0.4 + 0.6 * Math.sin(Date.now() * 0.002 + s * 12);
        ctx.fillStyle = `rgba(224, 242, 254, ${twinkle})`;
        ctx.fillRect(starX, starY, s % 3 === 0 ? 2 : 1, s % 3 === 0 ? 2 : 1);
      }

      // Draw a moon in the sky!
      ctx.fillStyle = '#fef08a';
      ctx.shadowColor = '#eab308';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(leftCol + vWidth * 0.75, 45, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0; // reset shadow

      // Draw misty clouds over moon
      ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
      ctx.fillRect(leftCol + vWidth * 0.6, 40, 52, 10);
      ctx.fillRect(leftCol + vWidth * 0.71, 48, 40, 6);

      // Draw Lush Garden Grass & Soil ground gradient
      const floorGrad = ctx.createLinearGradient(leftCol, height / 2, leftCol, height);
      floorGrad.addColorStop(0, '#040b05'); // dark midnight shadow near horizon
      floorGrad.addColorStop(0.4, '#0a1d0f');
      floorGrad.addColorStop(1, '#112214'); // richer grass-green near bottom
      ctx.fillStyle = floorGrad;
      ctx.fillRect(leftCol, height / 2, vWidth, height / 2);

      // Draw perspective-spaced horizontal grass rows / lawn contours for realistic 3D depth
      const horizonY = height / 2;
      for (let i = 1; i < 24; i++) {
        // Exponential/perspective spacing formula
        const ratio = i / 24;
        const offset = Math.pow(ratio, 2.2) * (height / 2);
        const rowY = Math.round(horizonY + offset);
        
        ctx.strokeStyle = `rgba(16, 120, 48, ${0.03 + ratio * 0.15})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(leftCol, rowY);
        ctx.lineTo(leftCol + vWidth, rowY);
        ctx.stroke();

        // Draw sparse green grass blade clusters on these rows!
        if (i > 4) {
          ctx.fillStyle = `rgba(34, 197, 94, ${0.01 + ratio * 0.16})`;
          for (let g = 0; g < 4; g++) {
            const gx = leftCol + ((i * 197 + g * 83) % vWidth);
            // Grass blade lines
            ctx.beginPath();
            ctx.moveTo(gx, rowY);
            ctx.lineTo(gx - 2, rowY - 2 - ratio * 8);
            ctx.lineTo(gx + 1, rowY);
            ctx.lineTo(gx + 3, rowY - 3 - ratio * 6);
            ctx.fill();
          }
        }
      }

      // Flashlight floor beam cone
      if (p.flashlightActive) {
        const centerCol = leftCol + vWidth / 2;
        const gradF = ctx.createRadialGradient(
          centerCol,
          height * 0.72,
          15,
          centerCol,
          height * 0.72,
          vWidth * 0.52
        );
        const pulseF = p.flashlightBattery < 15 ? (Math.random() > 0.45 ? 0.35 : 0.06) : 0.62;
        gradF.addColorStop(0, `rgba(254,240,138,${pulseF})`);
        gradF.addColorStop(0.35, `rgba(253,224,71,${pulseF * 0.35})`);
        gradF.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gradF;
        ctx.fillRect(leftCol, height / 2, vWidth, height / 2);
      }

      const zBuffer: number[] = new Array(width);

      // 1. PROJECT 3D HEDGE WALLS
      for (let x = leftCol; x < rightCol; x++) {
        const colRel = x - leftCol;
        const cameraX = (2 * colRel) / vWidth - 1;
        const rayDirX = p.dirX + p.planeX * cameraX;
        const rayDirY = p.dirY + p.planeY * cameraX;

        let mapX = Math.floor(p.x);
        let mapY = Math.floor(p.y);

        const deltaDistX = Math.abs(1 / rayDirX);
        const deltaDistY = Math.abs(1 / rayDirY);

        let stepX = 0, stepY = 0;
        let sideDistX = 0, sideDistY = 0;

        if (rayDirX < 0) {
          stepX = -1;
          sideDistX = (p.x - mapX) * deltaDistX;
        } else {
          stepX = 1;
          sideDistX = (mapX + 1.0 - p.x) * deltaDistX;
        }
        if (rayDirY < 0) {
          stepY = -1;
          sideDistY = (p.y - mapY) * deltaDistY;
        } else {
          stepY = 1;
          sideDistY = (mapY + 1.0 - p.y) * deltaDistY;
        }

        // Run DDA checks
        let hit = 0;
        let side = 0;
        while (hit === 0) {
          if (sideDistX < sideDistY) {
            sideDistX += deltaDistX;
            mapX += stepX;
            side = 0;
          } else {
            sideDistY += deltaDistY;
            mapY += stepY;
            side = 1;
          }

          if (mapX < 0 || mapX >= MAZE_COLS || mapY < 0 || mapY >= MAZE_ROWS) {
            hit = 1;
          } else {
            const checkCell = MAZE_GRID[mapY][mapX];
            if (checkCell > 0) {
              if (checkCell === 4 || checkCell === 5 || checkCell === 6) {
                const dr = doorsRef.current.find((d) => d.gridX === mapX && d.gridY === mapY);
                const isClosed = dr ? !dr.opened : true;
                if (isClosed) hit = 1;
              } else {
                hit = 1;
              }
            }
          }
        }

        let perpWallDist = 0;
        if (side === 0) perpWallDist = sideDistX - deltaDistX;
        else perpWallDist = sideDistY - deltaDistY;

        zBuffer[x] = perpWallDist;

        const lineHeight = Math.round(height / (perpWallDist || 0.001));
        let drawStart = -lineHeight / 2 + height / 2;
        let drawEnd = lineHeight / 2 + height / 2;

        const wallType = MAZE_GRID[mapY]?.[mapX] || 1;

        // Select procedural hedge texture slice
        let texCanvas: HTMLCanvasElement = textureRegistry.current.hedge1!;
        if (wallType === 2) texCanvas = textureRegistry.current.hedge2!;
        if (wallType === 3) texCanvas = textureRegistry.current.hedge3!;

        // Handle doors
        let isDoorLine = false;
        let doorDrawColor = '#991b1b'; // Red Door
        if (wallType === 5) { doorDrawColor = '#1d4ed8'; } // Blue Door
        if (wallType === 6) { doorDrawColor = '#eab308'; } // Yellow Door
        if (wallType === 4 || wallType === 5 || wallType === 6) {
          isDoorLine = true;
        }

        // Calculate texture coordinates
        let wallX = 0;
        if (side === 0) wallX = p.y + perpWallDist * rayDirY;
        else wallX = p.x + perpWallDist * rayDirX;
        wallX -= Math.floor(wallX);

        let texX = Math.floor(wallX * texCanvas.width);
        if (side === 0 && rayDirX > 0) texX = texCanvas.width - texX - 1;
        if (side === 1 && rayDirY < 0) texX = texCanvas.width - texX - 1;

        // Light level cone
        const centerOff = Math.abs(cameraX) < 0.28;
        let brightness = 0.08;

        if (p.flashlightActive) {
          const span = centerOff ? 1.05 : Math.max(0.12, 0.45 - Math.abs(cameraX));
          const batteryFlicker = p.flashlightBattery < 15 ? (Math.random() > 0.52 ? 1.0 : 0.15) : 1.0;
          const flashlightLimit = 9.0;
          if (perpWallDist < flashlightLimit) {
            const fraction = 1 - perpWallDist / flashlightLimit;
            brightness += fraction * span * 1.58 * batteryFlicker;
          }
        } else {
          const scope = 2.8;
          if (perpWallDist < scope) {
            brightness += (1 - perpWallDist / scope) * 0.4;
          }
        }

        brightness = Math.min(1.0, Math.max(0, brightness));

        // Draw vertical wall slice of the procedural hedges or vertical door grids!
        if (isDoorLine) {
          ctx.fillStyle = doorDrawColor;
          ctx.fillRect(x, drawStart, 1, drawEnd - drawStart);
          if (Math.floor(wallX * 8) % 2 === 0) {
            ctx.fillStyle = '#0a0a0c';
            ctx.fillRect(x, drawStart, 1, drawEnd - drawStart);
          }
          if (side === 1) {
            ctx.fillStyle = 'rgba(0,0,0,0.38)';
            ctx.fillRect(x, drawStart, 1, drawEnd - drawStart);
          }
          if (brightness < 1.0) {
            ctx.fillStyle = `rgba(0,0,0,${1.0 - brightness})`;
            ctx.fillRect(x, drawStart, 1, drawEnd - drawStart);
          }
        } else {
          ctx.drawImage(
            texCanvas,
            texX,
            0,
            1,
            texCanvas.height,
            x,
            drawStart,
            1,
            drawEnd - drawStart
          );

          if (brightness < 0.98) {
            ctx.fillStyle = `rgba(0,0,0,${1.0 - brightness})`;
            ctx.fillRect(x, drawStart, 1, drawEnd - drawStart);
          }

          if (side === 1) {
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(x, drawStart, 1, drawEnd - drawStart);
          }
        }
      }

      // 2. RENDER BILLBOARD SPRITES
      interface SortableSprite {
        x: number;
        y: number;
        texture: HTMLCanvasElement | null;
        dist: number;
        isInvisibleClown?: boolean;
        pulseScale?: boolean;
      }

      const list: SortableSprite[] = [];

      // Keys (gift boxes!)
      keys.forEach((k) => {
        if (!k.collected) {
          let tex = textureRegistry.current.keyRed;
          if (k.color === 'blue') tex = textureRegistry.current.keyBlue;
          if (k.color === 'yellow') tex = textureRegistry.current.keyYellow;
          if (k.color === 'green') tex = textureRegistry.current.keyGreen;
          if (k.color === 'purple') tex = textureRegistry.current.keyPurple;

          list.push({
            x: k.x,
            y: k.y,
            texture: tex,
            dist: Math.hypot(k.x - p.x, k.y - p.y),
            pulseScale: true,
          });
        }
      });

      // Batteries
      batteries.forEach((bat) => {
        if (!bat.collected) {
          list.push({
            x: bat.x,
            y: bat.y,
            texture: textureRegistry.current.batteryPack,
            dist: Math.hypot(bat.x - p.x, bat.y - p.y),
          });
        }
      });

      // Stun Guns
      stunGuns.forEach((gun) => {
        if (!gun.collected) {
          list.push({
            x: gun.x,
            y: gun.y,
            texture: textureRegistry.current.stunGunSprite,
            dist: Math.hypot(gun.x - p.x, gun.y - p.y),
            pulseScale: true,
          });
        }
      });

      // Ammo Clips
      ammoPickups.forEach((clip) => {
        if (!clip.collected) {
          list.push({
            x: clip.x,
            y: clip.y,
            texture: textureRegistry.current.ammoPackSprite,
            dist: Math.hypot(clip.x - p.x, clip.y - p.y),
          });
        }
      });

      // Exit Gates
      doors.forEach((door) => {
        if (door.opened && door.isRealExit) {
          let exitTargX = 2.5; let exitTargY = 4.5;
          if (door.color === 'blue') { exitTargX = 13.5; exitTargY = 4.5; }
          if (door.color === 'yellow') { exitTargX = 8.5; exitTargY = 13.5; }

          list.push({
            x: exitTargX,
            y: exitTargY,
            texture: textureRegistry.current.exitGate,
            dist: Math.hypot(exitTargX - p.x, exitTargY - p.y),
          });
        }
      });

      // Kid Players skins rendering (making characters visible to each other when they cross paths)
      if (settings.multiplayer && player2) {
        if (p === player) {
          list.push({
            x: player2.x,
            y: player2.y,
            texture: textureRegistry.current.kidP2,
            dist: Math.hypot(player2.x - p.x, player2.y - p.y),
          });
        } else {
          list.push({
            x: player.x,
            y: player.y,
            texture: textureRegistry.current.kidP1,
            dist: Math.hypot(player.x - p.x, player.y - p.y),
          });
        }
      }

      // Active Clowns
      clowns.forEach((cl) => {
        const isStunned = cl.state === 'stunned';
        const clownDist = Math.hypot(cl.x - p.x, cl.y - p.y);
        let isGhostMode = activeMode === 'invisible_clown';

        if (isGhostMode) {
          const isShiningOnHim = p.flashlightActive && clownDist < 4.5;
          if (isShiningOnHim || isStunned) {
            list.push({
              x: cl.x,
              y: cl.y,
              texture: textureRegistry.current.clownFace,
              dist: clownDist,
            });
          } else {
            list.push({
              x: cl.x,
              y: cl.y,
              texture: textureRegistry.current.clownGlowEye,
              dist: clownDist,
              isInvisibleClown: true,
            });
          }
        } else {
          list.push({
            x: cl.x,
            y: cl.y,
            texture: textureRegistry.current.clownFace,
            dist: clownDist,
          });
        }
      });

      // Sort painters algorithm
      list.sort((a, b) => b.dist - a.dist);

      list.forEach((sprite) => {
        if (!sprite.texture) return;

        const spriteX = sprite.x - p.x;
        const spriteY = sprite.y - p.y;

        const invDet = 1.0 / (p.planeX * p.dirY - p.dirX * p.planeY);
        const transformX = invDet * (p.dirY * spriteX - p.dirX * spriteY);
        const transformY = invDet * (-p.planeY * spriteX + p.planeX * spriteY);

        if (transformY <= 0.1) return;

        const centerOffInViewport = Math.floor((vWidth / 2) * (1 + transformX / transformY));
        const spriteScreenX = leftCol + centerOffInViewport;

        let scaleOffset = 1.0;
        if (sprite.pulseScale) {
          scaleOffset = 1.0 + Math.sin(Date.now() * 0.007) * 0.07;
        }
        const spriteHeight = Math.abs(Math.floor((height / transformY) * scaleOffset));
        const spriteWidth = Math.abs(Math.floor((height / transformY) * scaleOffset));

        const drawStartY = -spriteHeight / 2 + height / 2;
        const drawStartX = -spriteWidth / 2 + spriteScreenX;
        const drawEndX = spriteWidth / 2 + spriteScreenX;

        // Sprite lightness estimation relative to viewport
        let spriteLight = 0.15;
        if (sprite.isInvisibleClown) {
          spriteLight = 1.0;
        } else if (p.flashlightActive) {
          const offCenter = Math.abs(spriteScreenX - (leftCol + vWidth / 2));
          const inCone = offCenter < vWidth * 0.35;
          const beam = inCone ? 1.0 : 0.3;
          spriteLight += Math.max(0, 1.05 - sprite.dist / 7.2) * beam;
        } else {
          spriteLight += Math.max(0, 1.0 - sprite.dist / 2.5) * 0.35;
        }

        spriteLight = Math.min(1.0, spriteLight);

        for (let stripe = drawStartX; stripe < drawEndX; stripe++) {
          if (stripe < leftCol || stripe >= rightCol) continue;

          if (transformY < zBuffer[stripe]) {
            const texX = Math.floor((256 * (stripe - (-spriteWidth / 2 + spriteScreenX)) * sprite.texture.width) / spriteWidth) / 256;
            if (texX >= 0 && texX < sprite.texture.width) {
              ctx.drawImage(
                sprite.texture,
                texX,
                0,
                1,
                sprite.texture.height,
                stripe,
                drawStartY,
                1,
                spriteHeight
              );

              if (spriteLight < 0.98) {
                ctx.fillStyle = `rgba(0,0,0,${1.0 - spriteLight})`;
                ctx.fillRect(stripe, drawStartY, 1, spriteHeight);
              }
            }
          }
        }
      });
    };

    if (settings.multiplayer) {
      // Splitscreen viewports
      renderViewport(player, 0, Math.floor(width / 2));
      renderViewport(player2, Math.floor(width / 2), width);

      // Draw elegant center border in the middle of screen
      ctx.fillStyle = '#111116';
      ctx.fillRect(Math.floor(width / 2) - 4, 0, 8, height);
      ctx.fillStyle = '#facc15'; // ribbon border colors splitting splitscreen
      ctx.fillRect(Math.floor(width / 2) - 1, 0, 2, height);
    } else {
      // Single Viewport
      renderViewport(player, 0, width);
    }

    // 3. WEAPON SHOOT BLUISH LIGHTNING FLASH trails
    const flashAge = Date.now() - flashScreenTime;
    if (flashAge < 160) {
      // Draw cyan bright lightning discharge lines radiating from bottom center to stun hits
      const alpha = 1.0 - flashAge / 160;
      ctx.fillStyle = `rgba(34, 211, 238, ${alpha * 0.45})`;
      ctx.fillRect(0, 0, width, height);

      // electric zap arc line
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(width / 2, height);
      ctx.lineTo(width / 2 + (Math.random() * 80 - 40), height / 2);
      ctx.lineTo(width / 2, height / 3);
      ctx.stroke();
    }

    // 4. INTERLACE VIGNETTES
    const noiseIntensity = player.panic > 70 ? 0.28 : player.panic > 30 ? 0.12 : 0.04;
    for (let i = 0; i < 40; i++) {
      const rx = Math.random() * width;
      const ry = Math.random() * height;
      ctx.fillStyle = `rgba(34, 197, 94, ${Math.random() * noiseIntensity * 0.5})`; // green CRT static grains to adapt to hedge feel!
      ctx.fillRect(rx, ry, Math.random() * 3 + 1, Math.random() * 3 + 1);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-4 w-full items-stretch">
      {/* 3D Visual Rendering Canvas Container Viewport */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        className="relative flex-1 flex items-center justify-center bg-black overflow-hidden select-none h-[580px] hover:cursor-crosshair border border-zinc-800 rounded-lg shadow-inner outline-none touch-none"
      >
        {/* 3D Visual Rendering Canvas Container */}
        <canvas
          ref={canvasRef}
          width={720}
          height={460}
          className="w-full h-full object-cover select-none"
        />

        {/* Screen CRT Scanlines glass effect */}
        {settings.enableCRT && (
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,rgba(0,0,0,0)_60%,rgba(0,0,0,0.55)_100%)] mix-blend-overlay opacity-80" />
        )}

        {/* Horror static splash warning when flashlight totally depleted */}
        {player.flashlightBattery === 0 && (
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 text-center text-red-500 font-bold bg-black/90 p-2 border border-red-900 rounded select-none pointer-events-none text-xs animate-pulse tracking-widest leading-normal">
            ❗ LINTERNA AGOTADA<br />RECOGÉ BATERÍAS GIRA ALREDEDOR
          </div>
        )}

        {/* sinister blood flashes during chases */}
        {clowns.some((cl) => cl.state === 'chasing') && (
          <div 
            className="absolute inset-0 pointer-events-none mix-blend-color-burn"
            style={{
              animation: 'pulse 1.4s infinite ease-in-out',
              background: 'radial-gradient(circle, rgba(153,27,27,0.18) 0%, rgba(0,0,0,0) 80%)'
            }}
          />
        )}

        {/* Core Heads-up-Display HUD */}
        <GameHUD
          player={player}
          clowns={clowns}
          settings={settings}
          setSettings={setSettings}
          onToggleFlashlight={() => handleFlashlightToggle(1)}
          onResetFlashlight={() => setPlayer((p) => ({ ...p, flashlightBattery: 100 }))}
          onGoToMenu={onGoToMenu}
          onShootWeapon={() => handlePlayerShot(1)}
          alertMessage={alertMessage}
          isMobile={false}
          virtualTouchControls={virtualTouchControls}
          setVirtualTouchControls={setVirtualTouchControls}
        />
      </div>

      {/* Side Maze Radar HUD Panel */}
      <div className="w-full lg:w-72 shrink-0">
        <RetroMazeRadar
          player={player}
          player2={settings.multiplayer ? player2 : undefined}
          clowns={clowns}
          keys={keys}
          doors={doors}
          settings={settings}
        />
      </div>
    </div>
  );
}
