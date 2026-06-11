/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type GameState = 'menu' | 'playing' | 'jumpscare' | 'gameover' | 'victory';

export type GameModifier = 'classic' | 'two_clowns' | 'invisible_clown' | 'random';
export type ActiveGameMode = 'classic' | 'two_clowns' | 'invisible_clown';

export interface Player {
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  planeX: number;
  planeY: number;
  health: number;
  stamina: number;
  isSprinting: boolean;
  flashlightActive: boolean;
  flashlightBattery: number;
  panic: number; // 0 to 100
  keysCollected: string[]; // List of colors e.g. ['red', 'blue', 'yellow']
  hasPistol: boolean;
  ammo: number;
  lastShotTime: number;
}

export interface Clown {
  id: number;
  x: number;
  y: number;
  speed: number;
  state: 'wandering' | 'chasing' | 'stunned';
  stunTimer: number; // Stun duration when hit by stun gun
  angle: number;
  lastGridX: number;
  lastGridY: number;
}

export interface Battery {
  x: number;
  y: number;
  collected: boolean;
}

export interface ColoredKey {
  x: number;
  y: number;
  color: 'red' | 'blue' | 'yellow' | 'green' | 'purple';
  collected: boolean;
}

export interface ColoredDoor {
  gridX: number;
  gridY: number;
  color: 'red' | 'blue' | 'yellow' | 'green' | 'purple';
  opened: boolean;
  isRealExit: boolean; // Only one is the real exit!
}

export interface StunGunPickup {
  x: number;
  y: number;
  collected: boolean;
}

export interface AmmoPickup {
  x: number;
  y: number;
  collected: boolean;
}

export interface BulletNode {
  x: number;
  y: number;
  dx: number;
  dy: number;
  active: boolean;
}

export interface GameSettings {
  difficulty: 'easy' | 'normal' | 'nightmare';
  modifier: GameModifier;
  soundVolume: number;
  mouseSensitivity: number;
  enableCRT: boolean;
  multiplayer: boolean;
}

