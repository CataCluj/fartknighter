export enum FoodType {
  BEANS = "BEANS",       // Standard stinky cloud, balanced
  CHILI = "CHILI",       // Spicy fire farts, high damage, ignites
  CABBAGE = "CABBAGE",   // Thick heavy gas, slows down enemies
  CHEESE = "CHEESE",     // Blue stinky cheese, massive size, stays very long
  GARLIC = "GARLIC",     // Garlic shockwave, high knockback
  SODA = "SODA"          // Carbonated bubbly fart, fires quick explosive bubbles
}

export interface FoodDefinition {
  type: FoodType;
  name: string;
  description: string;
  color: string;
  particleColors: string[];
  duration: number; // in milliseconds
  gasCost: number;
}

export enum EnemyType {
  PEASANT = "PEASANT",   // Standard slow mob
  GOBLIN = "GOBLIN",     // Faster snatcher
  RAT = "RAT",           // Small, very fast and erratic
  SLIME = "SLIME",       // Splitting slime, leaves goop
  BRUTE = "BRUTE",       // Armored fat brute, shielded from the front (must be farted on from behind or side!)
  BOSS = "BOSS"          // King Goblet - Giant boss with multi-attacks
}

export interface Enemy {
  id: string;
  type: EnemyType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  health: number;
  maxHealth: number;
  speed: number;
  color: string;
  scoreValue: number;
  isKnockedBack: boolean;
  knockbackX: number;
  knockbackY: number;
  knockbackDuration: number;
  burnDuration: number; // for spicy chili
  burnTickTimer: number;
  slowDuration: number; // for cabbage
  shieldAngle?: number; // for brute (protects a sector of their body facing the player)
}

export interface Player {
  x: number;
  y: number;
  radius: number;
  speed: number;
  angle: number;       // Facing/movement angle
  aimAngle: number;    // Where the mouse/target is pointing (aiming)
  health: number;
  maxHealth: number;
  gas: number;
  maxGas: number;
  score: number;
  kills: number;
  activeFood: FoodType | null;
  foodTimeRemaining: number; // in ms
  isFarting: boolean;
  damageCooldown: number; // invincibility frames after getting hit
}

export interface FartParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  life: number;        // Current life (0 to maxLife)
  maxLife: number;     // Starting life in frames/ticks
  color: string;
  damage: number;
  type: FoodType;
  slowEffect: boolean;
}

export interface FoodItem {
  id: string;
  x: number;
  y: number;
  type: FoodType;
  radius: number;
  spawnTime: number;
  pulseScale: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  vy: number;
  fontSize: number;
}

export enum GameState {
  START = "START",
  ROOM_SELECT = "ROOM_SELECT",
  PLAYING = "PLAYING",
  ROOM_CLEARED = "ROOM_CLEARED",
  GAME_OVER = "GAME_OVER",
  VICTORY = "VICTORY"
}

export interface RoomDefinition {
  id: number;
  name: string;
  description: string;
  difficulty: "Easy" | "Medium" | "Hard" | "Extreme";
  difficultyColor: string;
  color: string;
  wavesCount: number;
  unlocked: boolean;
  enemyPool: EnemyType[];
  foodPool: FoodType[];
  bossRoom: boolean;
}

export const FOOD_DEFINITIONS: Record<FoodType, FoodDefinition> = {
  [FoodType.BEANS]: {
    type: FoodType.BEANS,
    name: "Squire's Royal Beans",
    description: "Classic power. Balanced stinky cloud with decent damage.",
    color: "#eab308", // Yellow-yellow green
    particleColors: ["rgba(132, 204, 22, 0.6)", "rgba(163, 230, 53, 0.4)", "rgba(234, 179, 8, 0.3)"],
    duration: 12000,
    gasCost: 0.8
  },
  [FoodType.CHILI]: {
    type: FoodType.CHILI,
    name: "Ghost Pepper Chili",
    description: "Ignites enemies! Deals massive damage over time in fiery bursts.",
    color: "#ef4444", // Spicy Red
    particleColors: ["rgba(239, 68, 68, 0.7)", "rgba(249, 115, 22, 0.5)", "rgba(253, 224, 71, 0.3)"],
    duration: 10000,
    gasCost: 1.5
  },
  [FoodType.CABBAGE]: {
    type: FoodType.CABBAGE,
    name: "Sour Sauerkraut Cabbage",
    description: "Extremely sticky and smelly. Slows down swarming enemies by 60%.",
    color: "#22c55e", // Cabbage Green
    particleColors: ["rgba(34, 197, 94, 0.6)", "rgba(134, 239, 172, 0.4)", "rgba(20, 83, 45, 0.2)"],
    duration: 12000,
    gasCost: 1.0
  },
  [FoodType.CHEESE]: {
    type: FoodType.CHEESE,
    name: "Aged Blue Cheese",
    description: "Creates huge, dense, stinky fog that lingers for up to 8 seconds.",
    color: "#3b82f6", // Stinky Blue
    particleColors: ["rgba(59, 130, 246, 0.5)", "rgba(147, 197, 253, 0.3)", "rgba(30, 58, 138, 0.2)"],
    duration: 12000,
    gasCost: 1.2
  },
  [FoodType.GARLIC]: {
    type: FoodType.GARLIC,
    name: "Roasted Garlic Bulb",
    description: "Vampire repellent! Massive shockwave farts that knock enemies far away.",
    color: "#f3f4f6", // Garlic White/Silver
    particleColors: ["rgba(243, 244, 246, 0.8)", "rgba(209, 213, 219, 0.5)", "rgba(156, 163, 175, 0.3)"],
    duration: 8000,
    gasCost: 2.0
  },
  [FoodType.SODA]: {
    type: FoodType.SODA,
    name: "Carbonated Fizzy Cola",
    description: "Shoots bubbling soda spheres out your rear that explode into gas clouds!",
    color: "#a855f7", // Cola Purple
    particleColors: ["rgba(168, 85, 247, 0.7)", "rgba(216, 180, 254, 0.5)", "rgba(88, 28, 135, 0.3)"],
    duration: 10000,
    gasCost: 1.1
  }
};
