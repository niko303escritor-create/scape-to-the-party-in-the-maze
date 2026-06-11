/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ColoredDoor, ColoredKey, Battery, StunGunPickup, AmmoPickup } from './types';

// 16x16 Green Overgrown Hedge Maze
// Legend:
// 0 = Empty leafy path
// 1 = Dense green boxwood hedge
// 2 = Dark thorny overgrown rosebush hedge
// 3 = Bleeding red leaf poisonous hedge
// 4 = Red Door Grid Block
// 5 = Blue Door Grid Block
// 6 = Yellow Door Grid Block
export const MAZE_GRID = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], // 0
  [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], // 1
  [1, 0, 2, 0, 1, 0, 2, 2, 2, 0, 1, 0, 3, 3, 0, 1], // 2
  [1, 0, 2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 3, 0, 1], // 3
  [1, 0, 2, 2, 2, 2, 2, 0, 1, 1, 1, 1, 0, 3, 0, 1], // 4
  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1], // 5
  [1, 1, 1, 4, 1, 1, 1, 0, 1, 0, 1, 5, 1, 1, 1, 1], // 6  <-- Red Door (4) and Blue Door (5)
  [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 1], // 7
  [1, 0, 2, 2, 0, 0, 2, 0, 2, 0, 2, 0, 3, 3, 0, 1], // 8
  [1, 0, 2, 0, 0, 0, 2, 0, 2, 0, 2, 0, 0, 3, 0, 1], // 9
  [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1], // 10
  [1, 1, 1, 1, 1, 1, 1, 0, 6, 0, 1, 1, 1, 1, 1, 1], // 11 <-- Yellow Door (6)
  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1], // 12
  [1, 0, 3, 3, 3, 0, 1, 1, 1, 1, 1, 0, 2, 2, 0, 1], // 13
  [1, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1], // 14
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], // 15
];

export const MAZE_COLS = 16;
export const MAZE_ROWS = 16;

// Spawn guidelines
export const PLAYER_START_X = 1.5;
export const PLAYER_START_Y = 1.5;

export const CLOWN_START_X = 14.5;
export const CLOWN_START_Y = 14.5;
export const CLOWN_START_X_2 = 1.5;
export const CLOWN_START_Y_2 = 14.5;

// Colored doors coordinates inside MAZE_GRID
export function getInitialDoors(realExitColor: 'red' | 'blue' | 'yellow'): ColoredDoor[] {
  return [
    { gridX: 3, gridY: 6, color: 'red', opened: false, isRealExit: realExitColor === 'red' },
    { gridX: 11, gridY: 6, color: 'blue', opened: false, isRealExit: realExitColor === 'blue' },
    { gridX: 8, gridY: 11, color: 'yellow', opened: false, isRealExit: realExitColor === 'yellow' },
  ];
}

// Check with thickness/radius for wall slide collision, taking open doors into account
export function checkWallCollision(
  x: number,
  y: number,
  doors: ColoredDoor[],
  radius: number = 0.28
): { x: number; y: number } {
  let newX = x;
  let newY = y;

  const isBlocked = (cx: number, cy: number) => {
    if (cx < 0 || cx >= MAZE_COLS || cy < 0 || cy >= MAZE_ROWS) return true;
    const gridX = Math.floor(cx);
    const gridY = Math.floor(cy);

    const cell = MAZE_GRID[gridY]?.[gridX];
    if (cell === undefined) return true;

    // Check if cell is a door
    if (cell === 4 || cell === 5 || cell === 6) {
      // Find door status
      const door = doors.find((d) => d.gridX === gridX && d.gridY === gridY);
      return door ? !door.opened : true;
    }

    return cell > 0;
  };

  if (isBlocked(x - radius, y)) {
    newX = Math.ceil(x - radius) + radius + 0.001;
  } else if (isBlocked(x + radius, y)) {
    newX = Math.floor(x + radius) - radius - 0.001;
  }

  if (isBlocked(newX, y - radius)) {
    newY = Math.ceil(y - radius) + radius + 0.001;
  } else if (isBlocked(newX, y + radius)) {
    newY = Math.floor(y + radius) - radius - 0.001;
  }

  // Double check step bounds
  if (isBlocked(newX, newY)) {
    return { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 };
  }

  return { x: newX, y: newY };
}

// Breadth First Search pathfinder for Clown AI
export function findShortestPath(
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  doors: ColoredDoor[]
): { x: number; y: number } | null {
  const sX = Math.floor(startX);
  const sY = Math.floor(startY);
  const tX = Math.floor(targetX);
  const tY = Math.floor(targetY);

  if (sX === tX && sY === tY) return { x: targetX, y: targetY };

  const queue: { x: number; y: number; path: { x: number; y: number }[] }[] = [];
  const visited = new Set<string>();

  queue.push({ x: sX, y: sY, path: [] });
  visited.add(`${sX},${sY}`);

  const directions = [
    { x: 0, y: -1 }, // Up
    { x: 0, y: 1 },  // Down
    { x: -1, y: 0 }, // Left
    { x: 1, y: 0 },  // Right
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const { x, y, path } = current;

    if (x === tX && y === tY) {
      if (path.length > 0) {
        return { x: path[0].x + 0.5, y: path[0].y + 0.5 };
      }
      return { x: targetX, y: targetY };
    }

    for (const dir of directions) {
      const nextX = x + dir.x;
      const nextY = y + dir.y;
      const key = `${nextX},${nextY}`;

      if (
        nextX >= 0 &&
        nextX < MAZE_COLS &&
        nextY >= 0 &&
        nextY < MAZE_ROWS &&
        !visited.has(key)
      ) {
        const cell = MAZE_GRID[nextY][nextX];
        let isPassable = cell === 0;

        // Doors
        if (cell === 4 || cell === 5 || cell === 6) {
          const door = doors.find((d) => d.gridX === nextX && d.gridY === nextY);
          isPassable = door ? door.opened : false;
        }

        if (isPassable) {
          visited.add(key);
          queue.push({
            x: nextX,
            y: nextY,
            path: [...path, { x: nextX, y: nextY }],
          });
        }
      }
    }
  }

  return null;
}

// Places 5 Keys around remote areas within house rooms
export function getInitialKeys(): ColoredKey[] {
  return [
    { x: 14.5, y: 1.5, color: 'red', collected: false },   // North East corner room
    { x: 1.5, y: 14.5, color: 'blue', collected: false },  // South West corner room
    { x: 7.5, y: 9.5, color: 'yellow', collected: false }, // Central area room
    { x: 1.5, y: 7.5, color: 'green', collected: false },  // Mid-West pocket room
    { x: 13.5, y: 13.5, color: 'purple', collected: false }, // South East corner room
  ];
}

// Places flashlights batteries
export function getInitialBatteries(): Battery[] {
  return [
    { x: 5.5, y: 1.5, collected: false },
    { x: 13.5, y: 9.5, collected: false },
    { x: 1.5, y: 7.5, collected: false },
    { x: 11.5, y: 14.5, collected: false },
  ];
}

// Weapon pickup positions
export function getInitialStunGuns(): StunGunPickup[] {
  return [
    { x: 8.5, y: 5.5, collected: false }, // Center of maze
  ];
}

// Ammo clip positions
export function getInitialAmmoPickups(): AmmoPickup[] {
  return [
    { x: 14.5, y: 7.5, collected: false }, // East corridor
    { x: 1.5, y: 10.5, collected: false }, // West niche
    { x: 9.5, y: 12.5, collected: false }  // Southern pocket
  ];
}
