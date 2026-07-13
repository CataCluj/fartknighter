import React, { useEffect, useRef, useState } from "react";
import { 
  Player, Enemy, FartParticle, FoodItem, FloatingText, 
  FoodType, FOOD_DEFINITIONS, EnemyType, RoomDefinition, GameState 
} from "../types";
import { audio } from "./AudioEngine";
import { Pause, Play, LogOut, RotateCcw } from "lucide-react";
import { motion } from "motion/react";

interface GameCanvasProps {
  room: RoomDefinition;
  onGameOver: (score: number, kills: number) => void;
  onRoomCleared: (score: number, kills: number) => void;
  onVictory: (score: number, kills: number) => void;
  onReturnToMap: () => void;
  isPlaying: boolean;
  score: number;
  setScore: React.Dispatch<React.SetStateAction<number>>;
  kills: number;
  setKills: React.Dispatch<React.SetStateAction<number>>;
  difficultyMultiplier: number;
}

// Interactive sound trigger helper to ensure user interaction
const safeFart = (type: FoodType | null) => {
  try {
    audio.playFart(type);
  } catch (e) {
    console.error(e);
  }
};

export const GameCanvas: React.FC<GameCanvasProps> = ({
  room,
  onGameOver,
  onRoomCleared,
  onVictory,
  onReturnToMap,
  isPlaying,
  score,
  setScore,
  kills,
  setKills,
  difficultyMultiplier
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Keyboard States
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const mousePos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isMouseDown = useRef<boolean>(false);

  // Virtual Joystick States for Mobile Touch Controls
  const [touchDevice, setTouchDevice] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const leftJoystick = useRef<{ active: boolean; startX: number; startY: number; curX: number; curY: number }>({
    active: false, startX: 0, startY: 0, curX: 0, curY: 0
  });
  const rightJoystick = useRef<{ active: boolean; startX: number; startY: number; curX: number; curY: number }>({
    active: false, startX: 0, startY: 0, curX: 0, curY: 0
  });

  // Game Loop References
  const animationFrameId = useRef<number | null>(null);
  const lastTime = useRef<number>(0);

  // Game Entities inside refs to avoid React re-renders in 60 FPS loop
  const playerRef = useRef<Player>({
    x: 450,
    y: 300,
    radius: 18,
    speed: 3.5,
    angle: 0,
    aimAngle: 0,
    health: 100,
    maxHealth: 100,
    gas: 100,
    maxGas: 100,
    score: 0,
    kills: 0,
    activeFood: null,
    foodTimeRemaining: 0,
    isFarting: false,
    damageCooldown: 0
  });

  const enemiesRef = useRef<Enemy[]>([]);
  const particlesRef = useRef<FartParticle[]>([]);
  const foodsRef = useRef<FoodItem[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const bloodPoolsRef = useRef<{ x: number; y: number; r: number; color: string; alpha: number }[]>([]);
  
  // Custom projectile for Fizzy Soda
  const sodaProjectilesRef = useRef<{ id: string; x: number; y: number; vx: number; vy: number; radius: number; life: number }[]>([]);

  // Wave Manager States
  const currentWave = useRef<number>(1);
  const enemiesDefeatedInWave = useRef<number>(0);
  const enemiesToSpawnInWave = useRef<number>(5);
  const waveSpawnTimer = useRef<number>(0);
  const maxWaveEnemiesOnScreen = useRef<number>(15);
  const nextFoodSpawnTimer = useRef<number>(3000); // spawn food every few seconds
  const screenShake = useRef<number>(0);

  // Dimensions
  const [dimensions, setDimensions] = useState({ width: 900, height: 600 });
  
  // Game Status
  const isRoomClearedTriggered = useRef<boolean>(false);
  const isGameOverTriggered = useRef<boolean>(false);
  const isVictoryTriggered = useRef<boolean>(false);
  const isCelebratingVictory = useRef<boolean>(false);
  const victoryTimer = useRef<number>(0);

  // Detect Touch Capabilities
  useEffect(() => {
    const checkTouch = () => {
      setTouchDevice("ontouchstart" in window || navigator.maxTouchPoints > 0);
    };
    checkTouch();
  }, []);

  // Reset pause state and victory celebration when game is not playing
  useEffect(() => {
    if (!isPlaying) {
      setIsPaused(false);
      isCelebratingVictory.current = false;
      victoryTimer.current = 0;
    }
  }, [isPlaying]);

  // Set up dimensions responsive tracker
  useEffect(() => {
    if (!containerRef.current) return;

    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;
      const { width, height } = entries[0].contentRect;
      
      // Keep ratio 3:2 inside available container
      let canvasW = width;
      let canvasH = (width * 2) / 3;

      if (canvasH > height) {
        canvasH = height;
        canvasW = (height * 3) / 2;
      }

      // Cap size
      canvasW = Math.max(Math.min(canvasW, 1000), 400);
      canvasH = (canvasW * 2) / 3;

      setDimensions({ width: canvasW, height: canvasH });
    });

    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  // Initialize Room Level variables
  useEffect(() => {
    if (!isPlaying) return;

    // Reset All State
    playerRef.current = {
      x: dimensions.width / 2,
      y: dimensions.height / 2,
      radius: 18,
      speed: 3.5,
      angle: 0,
      aimAngle: 0,
      health: 100,
      maxHealth: 100,
      gas: 100,
      maxGas: 100,
      score: score,
      kills: kills,
      activeFood: null,
      foodTimeRemaining: 0,
      isFarting: false,
      damageCooldown: 0
    };

    enemiesRef.current = [];
    particlesRef.current = [];
    foodsRef.current = [];
    floatingTextsRef.current = [];
    bloodPoolsRef.current = [];
    sodaProjectilesRef.current = [];

    currentWave.current = 1;
    enemiesDefeatedInWave.current = 0;
    // Calibrate difficulty
    const mult = room.difficulty === "Easy" ? 1 : room.difficulty === "Medium" ? 1.5 : room.difficulty === "Hard" ? 2.2 : 3.5;
    enemiesToSpawnInWave.current = Math.floor(6 * mult);
    maxWaveEnemiesOnScreen.current = Math.floor(10 + mult * 4);

    isRoomClearedTriggered.current = false;
    isGameOverTriggered.current = false;
    isVictoryTriggered.current = false;
    waveSpawnTimer.current = 1000; // spawn first wave soon
    nextFoodSpawnTimer.current = 2000;

    // Trigger Announcer Welcome Text
    addFloatingText(dimensions.width / 2, dimensions.height / 2 - 80, `ROOM ${room.id}: ${room.name.toUpperCase()}`, "#fbbf24", 22);
    addFloatingText(dimensions.width / 2, dimensions.height / 2 - 50, `WAVE 1 START! GET READY!`, "#ef4444", 16);

    // Play boss roar if Boss Room
    if (room.bossRoom) {
      setTimeout(() => audio.playBossSpawn(), 800);
    }
  }, [isPlaying, room, dimensions.width, dimensions.height]);

  // Handle keyboard key listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape or Esc key pauses
      if (e.key === "Escape" || e.key === "Esc") {
        e.preventDefault();
        setIsPaused(prev => {
          const next = !prev;
          if (next) {
            // Reset keys on pause
            keysPressed.current = {};
          }
          return next;
        });
        try { audio.playEatFood(); } catch(_) {}
        return;
      }

      keysPressed.current[e.key.toLowerCase()] = true;
      
      // Mute hotkey 'm'
      if (e.key.toLowerCase() === "m") {
        const currentlyMuted = audio.getMute();
        audio.setMute(!currentlyMuted);
      }

      // Space is alternative fart
      if (e.key === " ") {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.key.toLowerCase()] = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // Helper: Create Floating Text (Damage, Upgrades)
  const addFloatingText = (x: number, y: number, text: string, color: string, fontSize: number = 14) => {
    const id = Math.random().toString();
    floatingTextsRef.current.push({
      id, x, y, text, color, alpha: 1.0, vy: -1.2, fontSize
    });
  };

  // Helper: Create residual slime/blood puddles (Faint background floor stains)
  const addSlimePool = (x: number, y: number, radius: number, typeColor: string) => {
    bloodPoolsRef.current.push({
      x, y, r: radius, color: typeColor, alpha: 0.15
    });
    // Keep a maximum of 40 pools to prevent lag
    if (bloodPoolsRef.current.length > 40) {
      bloodPoolsRef.current.shift();
    }
  };

  // Spawns enemies according to Level Pool
  const spawnEnemy = () => {
    if (!isPlaying) return;
    
    // Decide spawn door (0: North, 1: South, 2: East, 3: West)
    const door = Math.floor(Math.random() * 4);
    let x = 0, y = 0;
    const margin = 20;

    switch (door) {
      case 0: // North Door
        x = dimensions.width / 2 + (Math.random() * 60 - 30);
        y = margin;
        break;
      case 1: // South Door
        x = dimensions.width / 2 + (Math.random() * 60 - 30);
        y = dimensions.height - margin;
        break;
      case 2: // East Door
        x = dimensions.width - margin;
        y = dimensions.height / 2 + (Math.random() * 60 - 30);
        break;
      case 3: // West Door
        x = margin;
        y = dimensions.height / 2 + (Math.random() * 60 - 30);
        break;
    }

    // Pick type based on Room pool and chance
    const pool = room.enemyPool;
    let type = pool[0];
    if (pool.length > 1) {
      // Boss is spawned separately or as a specific wave final
      const listWithoutBoss = pool.filter(t => t !== EnemyType.BOSS);
      type = listWithoutBoss[Math.floor(Math.random() * listWithoutBoss.length)];
    }

    // Special wave rules (e.g. final wave boss room spawns Boss)
    if (room.bossRoom && currentWave.current === room.wavesCount && enemiesRef.current.filter(e => e.type === EnemyType.BOSS).length === 0 && enemiesDefeatedInWave.current === 0) {
      type = EnemyType.BOSS;
    }

    // Enemy Stats
    let health = 15;
    let speed = 1.2;
    let radius = 12;
    let color = "#10b981"; // Goblin green
    let scoreValue = 100;

    const baseDiffMult = room.difficulty === "Easy" ? 1.0 : room.difficulty === "Medium" ? 1.4 : room.difficulty === "Hard" ? 2.0 : 3.0;
    const diffMult = baseDiffMult * difficultyMultiplier;
    const speedMult = 1.0 + (difficultyMultiplier - 1.0) * 0.45;

    switch (type) {
      case EnemyType.PEASANT:
        health = 12 * diffMult;
        speed = (0.8 + Math.random() * 0.4) * speedMult;
        radius = 11;
        color = "#b45309"; // Brown rags
        scoreValue = Math.round(50 * difficultyMultiplier);
        break;
      case EnemyType.GOBLIN:
        health = 20 * diffMult;
        speed = (1.3 + Math.random() * 0.4) * speedMult;
        radius = 13;
        color = "#15803d"; // Deep Green
        scoreValue = Math.round(120 * difficultyMultiplier);
        break;
      case EnemyType.RAT:
        health = 8 * diffMult;
        speed = (2.2 + Math.random() * 0.5) * speedMult;
        radius = 9;
        color = "#6b7280"; // Gray Rat
        scoreValue = Math.round(80 * difficultyMultiplier);
        break;
      case EnemyType.SLIME:
        health = 25 * diffMult;
        speed = 0.6 * speedMult;
        radius = 16;
        color = "#d946ef"; // Magenta Slime
        scoreValue = Math.round(150 * difficultyMultiplier);
        break;
      case EnemyType.BRUTE:
        health = 55 * diffMult;
        speed = 0.7 * speedMult;
        radius = 22;
        color = "#eab308"; // Golden Shielded Knight
        scoreValue = Math.round(300 * difficultyMultiplier);
        break;
      case EnemyType.BOSS:
        health = 600 * diffMult;
        speed = 0.65 * speedMult;
        radius = 45;
        color = "#ef4444"; // Royal Crimson Boss
        scoreValue = Math.round(5000 * difficultyMultiplier);
        break;
    }

    // If Boss, spawn in the absolute center for epic arrival
    if (type === EnemyType.BOSS) {
      x = dimensions.width / 2;
      y = 120;
    }

    enemiesRef.current.push({
      id: Math.random().toString(),
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      radius,
      health,
      maxHealth: health,
      speed,
      color,
      scoreValue,
      isKnockedBack: false,
      knockbackX: 0,
      knockbackY: 0,
      knockbackDuration: 0,
      burnDuration: 0,
      burnTickTimer: 0,
      slowDuration: 0,
      shieldAngle: type === EnemyType.BRUTE ? 0 : undefined
    });
  };

  // Spawn food items in the room
  const spawnFood = () => {
    if (!isPlaying) return;

    // Pick a random food item from the room's available pool
    const pool = room.foodPool;
    if (pool.length === 0) return;

    const type = pool[Math.floor(Math.random() * pool.length)];

    // Find location away from borders
    const x = 80 + Math.random() * (dimensions.width - 160);
    const y = 80 + Math.random() * (dimensions.height - 160);

    foodsRef.current.push({
      id: Math.random().toString(),
      x,
      y,
      type,
      radius: 12,
      spawnTime: Date.now(),
      pulseScale: 1.0
    });

    // Announce special food spawns occasionally
    const def = FOOD_DEFINITIONS[type];
    if (Math.random() < 0.4) {
      addFloatingText(x, y - 15, `DELICIOUS ${def.name.toUpperCase()} SPAWNED!`, def.color, 11);
    }
  };

  // Handle core farting action
  const triggerFart = (p: Player) => {
    if (p.gas <= 0) {
      p.isFarting = false;
      return;
    }

    p.isFarting = true;
    const foodType = p.activeFood;
    const def = foodType ? FOOD_DEFINITIONS[foodType] : null;
    const gasUsed = def ? def.gasCost : 0.6;

    p.gas = Math.max(0, p.gas - gasUsed);

    // Audio frequency based on current gas (sounds higher/squeakier when gas runs low)
    if (Math.random() < 0.15) {
      safeFart(foodType);
    }

    // Direction of the fart: 180 degrees from Gaze/Aim angle (Backside blast!)
    const fartAngle = p.aimAngle + Math.PI;

    // Particle Emission
    const particleCount = foodType === FoodType.CHEESE ? 4 : foodType === FoodType.GARLIC ? 8 : 2;
    for (let i = 0; i < particleCount; i++) {
      // Introduce slight spread
      const spread = 0.35; 
      const angle = fartAngle + (Math.random() * spread - spread / 2);
      
      // Calculate velocity
      let speedMult = 2.5 + Math.random() * 2.5;
      let life = 90 + Math.random() * 60; // duration in frames
      let startSize = 8;
      let maxSize = 45 + Math.random() * 20;

      if (foodType === FoodType.CHILI) {
        speedMult = 4.5 + Math.random() * 3.5; // Spicy jets shoot fast
        life = 50 + Math.random() * 20;
        maxSize = 35;
      } else if (foodType === FoodType.CHEESE) {
        speedMult = 1.2 + Math.random() * 1.5; // Lingering heavy gas
        life = 240 + Math.random() * 120; // stays up to 6 seconds!
        maxSize = 75; // massive cloud
      } else if (foodType === FoodType.GARLIC) {
        speedMult = 7.0; // Giant shockwave blast
        life = 25;
        maxSize = 90;
      } else if (foodType === FoodType.CABBAGE) {
        maxSize = 55;
        life = 150 + Math.random() * 40;
      }

      const vx = Math.cos(angle) * speedMult + (Math.random() * 0.4 - 0.2);
      const vy = Math.sin(angle) * speedMult + (Math.random() * 0.4 - 0.2);

      // Scale life of fart down on higher difficulty (farts vanish faster!)
      const scaledLife = Math.max(12, Math.round(life / difficultyMultiplier));

      // Spawn exactly behind the knight body
      const startDist = p.radius + 2;
      const startX = p.x + Math.cos(fartAngle) * startDist;
      const startY = p.y + Math.sin(fartAngle) * startDist;

      // Color from definitions
      const colors = def ? def.particleColors : ["rgba(163, 230, 53, 0.5)", "rgba(234, 179, 8, 0.3)", "rgba(101, 163, 13, 0.2)"];
      const color = colors[Math.floor(Math.random() * colors.length)];

      particlesRef.current.push({
        x: startX,
        y: startY,
        vx,
        vy,
        radius: startSize,
        maxRadius: maxSize,
        alpha: 1.0,
        life: 0,
        maxLife: scaledLife,
        color,
        damage: foodType === FoodType.CHILI ? 0.35 : foodType === FoodType.CHEESE ? 0.22 : foodType === FoodType.GARLIC ? 0.6 : 0.18,
        type: foodType || FoodType.BEANS,
        slowEffect: foodType === FoodType.CABBAGE
      });
    }

    // Special behavior: Soda fires carbonated bubble projectile
    if (foodType === FoodType.SODA && Math.random() < 0.25) {
      const angle = fartAngle + (Math.random() * 0.15 - 0.075);
      sodaProjectilesRef.current.push({
        id: Math.random().toString(),
        x: p.x + Math.cos(fartAngle) * (p.radius + 5),
        y: p.y + Math.sin(fartAngle) * (p.radius + 5),
        vx: Math.cos(angle) * 7.5,
        vy: Math.sin(angle) * 7.5,
        radius: 7,
        life: 120 // 2 seconds
      });
    }

    // Push the player forward slightly from recoil! (Mechanical feedback)
    const recoil = foodType === FoodType.GARLIC ? 2.5 : foodType === FoodType.CHILI ? 0.4 : 0.15;
    p.x -= Math.cos(fartAngle) * recoil;
    p.y -= Math.sin(fartAngle) * recoil;
    screenShake.current = Math.max(screenShake.current, foodType === FoodType.GARLIC ? 4 : 0.5);
  };

  // Game Loop Update
  const updateGame = (timestamp: number) => {
    if (!lastTime.current) lastTime.current = timestamp;
    const elapsed = timestamp - lastTime.current;
    lastTime.current = timestamp;

    const p = playerRef.current;

    // Victory Celebration Intercept
    if (isCelebratingVictory.current) {
      victoryTimer.current += elapsed;

      // Make player spin victoriously
      p.aimAngle += 0.15;
      p.angle = p.aimAngle;
      p.isFarting = true;

      // Make player hover gently in center
      p.x = dimensions.width / 2;
      p.y = dimensions.height / 2 + Math.sin(Date.now() / 150) * 8;

      // Randomly trigger beautiful visual fireworks
      if (Math.random() < 0.22) {
        const fx = 100 + Math.random() * (dimensions.width - 200);
        const fy = 100 + Math.random() * (dimensions.height - 200);
        
        const colors = [
          "#eab308", // Golden
          "#a855f7", // Cola Purple
          "#ef4444", // Chili Red
          "#10b981", // Squire Green
          "#3b82f6", // Cheese Blue
          "#f43f5e"  // Rose Sparkle
        ];
        const fColor = colors[Math.floor(Math.random() * colors.length)];

        try { audio.playEatFood(); } catch(_) {}

        const cheers = ["★ VICTORY! ★", "★ HUZZAH! ★", "KING GOBLET DEFEATED!", "CASTLE CLEANSED!", "THE PUREST GAS!", "TOXIC TRIUMPH!", "★ YOU WIN! ★"];
        addFloatingText(fx, fy - 15, cheers[Math.floor(Math.random() * cheers.length)], fColor, 13);

        // Explode decorative circle of sparkles
        const sparklesCount = 16 + Math.floor(Math.random() * 8);
        for (let i = 0; i < sparklesCount; i++) {
          const angle = (i / sparklesCount) * Math.PI * 2;
          const speed = 2.0 + Math.random() * 4.5;
          particlesRef.current.push({
            x: fx,
            y: fy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 5,
            maxRadius: 20 + Math.random() * 15,
            alpha: 1.0,
            life: 0,
            maxLife: 45 + Math.random() * 30,
            color: fColor,
            damage: 0, // decorative
            type: FoodType.BEANS,
            slowEffect: false
          });
        }
      }

      // Shoot continuous sparkling gas stream from player's back pipe
      const rearAngle = p.aimAngle + Math.PI;
      const pipeEndX = p.x + Math.cos(rearAngle) * (p.radius + 4);
      const pipeEndY = p.y + Math.sin(rearAngle) * (p.radius + 4);
      const confettiColors = ["#fbbf24", "#34d399", "#818cf8", "#f472b6", "#a78bfa", "#22d3ee"];
      
      particlesRef.current.push({
        x: pipeEndX,
        y: pipeEndY,
        vx: Math.cos(rearAngle + (Math.random() * 0.4 - 0.2)) * (3 + Math.random() * 4),
        vy: Math.sin(rearAngle + (Math.random() * 0.4 - 0.2)) * (3 + Math.random() * 4),
        radius: 4,
        maxRadius: 26,
        alpha: 1.0,
        life: 0,
        maxLife: 35 + Math.random() * 15,
        color: confettiColors[Math.floor(Math.random() * confettiColors.length)],
        damage: 0,
        type: FoodType.BEANS,
        slowEffect: false
      });

      // Simulate celebration particles
      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const part = particles[i];
        part.life += 1;
        part.x += part.vx;
        part.y += part.vy;
        part.vx *= 0.98;
        part.vy *= 0.98;

        const progress = part.life / part.maxLife;
        part.radius = part.radius + (part.maxRadius - part.radius) * 0.05;

        if (progress < 0.6) {
          part.alpha = 1.0;
        } else {
          part.alpha = 1.0 - (progress - 0.6) / 0.4;
        }

        if (part.life >= part.maxLife) {
          particles.splice(i, 1);
        }
      }

      // Simulate floating text
      const fTexts = floatingTextsRef.current;
      for (let i = fTexts.length - 1; i >= 0; i--) {
        const ft = fTexts[i];
        ft.y += ft.vy;
        ft.alpha -= 0.015;
        if (ft.alpha <= 0) {
          fTexts.splice(i, 1);
        }
      }

      renderCanvas();

      if (isPlaying && !isPaused && !isVictoryTriggered.current) {
        animationFrameId.current = requestAnimationFrame(updateGame);
      }

      if (victoryTimer.current >= 4500) {
        isCelebratingVictory.current = false;
        isVictoryTriggered.current = true;
        onVictory(p.score, p.kills);
      }

      return;
    }

    // Shake dampening
    if (screenShake.current > 0) {
      screenShake.current -= 0.15;
    }

    // ----------------------------------------
    // PLAYER MOVEMENT & CONTROLS
    // ----------------------------------------
    let dx = 0;
    let dy = 0;

    if (!touchDevice) {
      // Keyboard input WASD/Arrows
      if (keysPressed.current["w"] || keysPressed.current["arrowup"]) dy -= 1;
      if (keysPressed.current["s"] || keysPressed.current["arrowdown"]) dy += 1;
      if (keysPressed.current["a"] || keysPressed.current["arrowleft"]) dx -= 1;
      if (keysPressed.current["d"] || keysPressed.current["arrowright"]) dx += 1;
    } else {
      // Left Joystick for Movement
      if (leftJoystick.current.active) {
        const jdx = leftJoystick.current.curX - leftJoystick.current.startX;
        const jdy = leftJoystick.current.curY - leftJoystick.current.startY;
        const dist = Math.sqrt(jdx * jdx + jdy * jdy);
        if (dist > 5) {
          dx = jdx / dist;
          dy = jdy / dist;
        }
      }
    }

    // Normalize movement vector
    if (dx !== 0 || dy !== 0) {
      const len = Math.sqrt(dx * dx + dy * dy);
      p.angle = Math.atan2(dy, dx);

      p.x += (dx / len) * p.speed;
      p.y += (dy / len) * p.speed;
    }

    // He should always rotate to face the direction he's moving
    p.aimAngle = p.angle;

    // Handle touch device fart triggering (whenever touch/right joystick is active)
    if (touchDevice) {
      if (rightJoystick.current.active) {
        triggerFart(p);
      }
    }

    // Keep Player inside boundaries (arena walls)
    const padding = 38; // stone wall width
    p.x = Math.max(padding + p.radius, Math.min(dimensions.width - padding - p.radius, p.x));
    p.y = Math.max(padding + p.radius, Math.min(dimensions.height - padding - p.radius, p.y));

    // Handle Active Food Timer
    if (p.activeFood) {
      p.foodTimeRemaining -= 16.67; // approx ms per frame
      if (p.foodTimeRemaining <= 0) {
        addFloatingText(p.x, p.y - 25, `${FOOD_DEFINITIONS[p.activeFood].name} EXPIRED!`, "#f3f4f6");
        p.activeFood = null;
      }
    }

    // Gas Refill mechanics: faster when standing still, slower when running (slower at higher difficulty)
    const isMoving = dx !== 0 || dy !== 0;
    const baseRegen = isMoving ? 0.18 : 0.35;
    const gasRegen = baseRegen / Math.sqrt(difficultyMultiplier);
    p.gas = Math.min(p.maxGas, p.gas + gasRegen);

    // Keyboard action Fart triggers
    if (!touchDevice) {
      if (isMouseDown.current || keysPressed.current[" "] || keysPressed.current["f"]) {
        triggerFart(p);
      } else {
        p.isFarting = false;
      }
    }

    // Invincibility frame updates
    if (p.damageCooldown > 0) {
      p.damageCooldown -= 1;
    }

    // ----------------------------------------
    // FART PARTICLES SIMULATION
    // ----------------------------------------
    const particles = particlesRef.current;
    for (let i = particles.length - 1; i >= 0; i--) {
      const part = particles[i];
      part.life += 1;

      // Friction slows down the cloud so it hovers
      part.vx *= 0.94;
      part.vy *= 0.94;

      part.x += part.vx;
      part.y += part.vy;

      // Expand cloud size over its life
      const progress = part.life / part.maxLife;
      part.radius = part.radius + (part.maxRadius - part.radius) * 0.05;

      // Fade out near the end
      if (progress > 0.6) {
        part.alpha = 1.0 - (progress - 0.6) / 0.4;
      }

      // Wall reflection for bouncy farts
      const bPadding = 38;
      if (part.x - part.radius < bPadding || part.x + part.radius > dimensions.width - bPadding) {
        part.vx *= -1;
      }
      if (part.y - part.radius < bPadding || part.y + part.radius > dimensions.height - bPadding) {
        part.vy *= -1;
      }

      if (part.life >= part.maxLife) {
        particles.splice(i, 1);
      }
    }

    // ----------------------------------------
    // SODA PROJECTILES
    // ----------------------------------------
    const sodas = sodaProjectilesRef.current;
    for (let i = sodas.length - 1; i >= 0; i--) {
      const s = sodas[i];
      s.life -= 1;
      s.x += s.vx;
      s.y += s.vy;

      // Wall bounce
      const bPadding = 38;
      if (s.x - s.radius < bPadding || s.x + s.radius > dimensions.width - bPadding) {
        s.vx *= -0.9;
        s.x = s.x < dimensions.width / 2 ? bPadding + s.radius : dimensions.width - bPadding - s.radius;
      }
      if (s.y - s.radius < bPadding || s.y + s.radius > dimensions.height - bPadding) {
        s.vy *= -0.9;
        s.y = s.y < dimensions.height / 2 ? bPadding + s.radius : dimensions.height - bPadding - s.radius;
      }

      // Check collision with any enemy to detonate
      let detonate = s.life <= 0;
      const enemies = enemiesRef.current;
      for (const enemy of enemies) {
        const edx = enemy.x - s.x;
        const edy = enemy.y - s.y;
        const dist = Math.sqrt(edx * edx + edy * edy);
        if (dist < enemy.radius + s.radius) {
          detonate = true;
          break;
        }
      }

      if (detonate) {
        // Boom! Explode into a mini circle of stinky bubbles
        audio.playFart(FoodType.SODA);
        screenShake.current = Math.max(screenShake.current, 2);

        for (let a = 0; a < 12; a++) {
          const angle = (a / 12) * Math.PI * 2;
          const svx = Math.cos(angle) * (3 + Math.random() * 2);
          const svy = Math.sin(angle) * (3 + Math.random() * 2);

          particlesRef.current.push({
            x: s.x,
            y: s.y,
            vx: svx,
            vy: svy,
            radius: 5,
            maxRadius: 35 + Math.random() * 15,
            alpha: 1.0,
            life: 0,
            maxLife: 60 + Math.random() * 30,
            color: "rgba(147, 51, 234, 0.6)",
            damage: 0.8, // high concentrated bubble damage
            type: FoodType.SODA,
            slowEffect: false
          });
        }
        sodas.splice(i, 1);
      }
    }

    // ----------------------------------------
    // ENEMIES SIMULATION & SPATIAL AI
    // ----------------------------------------
    const enemies = enemiesRef.current;
    
    // Manage Spawning logic
    waveSpawnTimer.current -= elapsed;
    if (waveSpawnTimer.current <= 0 && enemiesDefeatedInWave.current < enemiesToSpawnInWave.current) {
      // Spawn batch of enemies up to maximum on screen
      const currentActive = enemies.length;
      if (currentActive < maxWaveEnemiesOnScreen.current) {
        const spawnsNeeded = Math.min(3, enemiesToSpawnInWave.current - enemiesDefeatedInWave.current - currentActive);
        for (let i = 0; i < spawnsNeeded; i++) {
          spawnEnemy();
        }
      }
      waveSpawnTimer.current = 1500 + Math.random() * 1200; // time between spawns
    }

    // Loop enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];

      // Handle Knockback friction
      if (e.isKnockedBack) {
        e.x += e.knockbackX;
        e.y += e.knockbackY;
        e.knockbackX *= 0.85;
        e.knockbackY *= 0.85;
        e.knockbackDuration -= 1;
        if (e.knockbackDuration <= 0) {
          e.isKnockedBack = false;
        }
      }

      // Handle Chili burn ticking
      if (e.burnDuration > 0) {
        e.burnDuration -= 16.67;
        e.burnTickTimer -= 16.67;
        if (e.burnTickTimer <= 0) {
          e.health -= 3; // burning tick damage
          e.burnTickTimer = 500; // tick every half second
          
          // Flame spark particles
          particlesRef.current.push({
            x: e.x + (Math.random() * 12 - 6),
            y: e.y - 10,
            vx: Math.random() * 1 - 0.5,
            vy: -1.5,
            radius: 3,
            maxRadius: 10,
            alpha: 1.0,
            life: 0,
            maxLife: 20,
            color: "rgba(239, 68, 68, 0.8)",
            damage: 0,
            type: FoodType.CHILI,
            slowEffect: false
          });

          // Check if died of burn
          if (e.health <= 0) {
            handleEnemyDeath(e, i);
            continue;
          }
        }
      }

      // Handle Cabbage Slow status
      let currentSpeed = e.speed;
      if (e.slowDuration > 0) {
        e.slowDuration -= 16.67;
        currentSpeed *= 0.45; // 55% slower!
      }

      // 1. Core AI following the Knight
      const edx = p.x - e.x;
      const edy = p.y - e.y;
      const distToPlayer = Math.sqrt(edx * edx + edy * edy);

      // Simple lookahead vector
      if (!e.isKnockedBack && distToPlayer > 1) {
        e.vx = (edx / distToPlayer) * currentSpeed;
        e.vy = (edy / distToPlayer) * currentSpeed;

        // Erratic rats shift vector randomly
        if (e.type === EnemyType.RAT) {
          if (Math.random() < 0.05) {
            e.vx += (Math.random() * 2 - 1) * 1.5;
            e.vy += (Math.random() * 2 - 1) * 1.5;
          }
        }

        // Brute updates his shield direction to face the player!
        if (e.type === EnemyType.BRUTE) {
          e.shieldAngle = Math.atan2(edy, edx);
        }

        // Boss Special attacks
        if (e.type === EnemyType.BOSS) {
          // Boss fires coin projectiles every 2 seconds
          if (Math.random() < 0.008) {
            triggerBossAttack(e);
          }
        }

        e.x += e.vx;
        e.y += e.vy;
      }

      // Keep enemy within bounds
      const ePadding = 38;
      e.x = Math.max(ePadding + e.radius, Math.min(dimensions.width - ePadding - e.radius, e.x));
      e.y = Math.max(ePadding + e.radius, Math.min(dimensions.height - ePadding - e.radius, e.y));

      // 2. Collsion with Player
      if (distToPlayer < p.radius + e.radius) {
        if (p.damageCooldown <= 0) {
          // Player hit!
          audio.playPlayerHit();
          const dmg = e.type === EnemyType.BOSS ? 25 : e.type === EnemyType.BRUTE ? 15 : 8;
          p.health = Math.max(0, p.health - dmg);
          p.damageCooldown = 45; // invincibility frames
          screenShake.current = 8;
          addFloatingText(p.x, p.y - 30, `-${dmg} HP`, "#ef4444", 15);

          // Knockback player away from enemy
          const knockAngle = Math.atan2(p.y - e.y, p.x - e.x);
          p.x += Math.cos(knockAngle) * 15;
          p.y += Math.sin(knockAngle) * 15;

          // Check GameOver
          if (p.health <= 0 && !isGameOverTriggered.current) {
            isGameOverTriggered.current = true;
            onGameOver(p.score, p.kills);
          }
        }
      }

      // 3. Collision with Fart particles (Damage Detection!)
      let maxParticleDamage = 0;
      let contactingParticle: typeof particles[0] | null = null;

      for (const part of particles) {
        // Particles have damage value
        if (part.damage <= 0) continue;

        const pdx = e.x - part.x;
        const pdy = e.y - part.y;
        const pdist = Math.sqrt(pdx * pdx + pdy * pdy);

        // Particle cloud bounding box overlap
        if (pdist < e.radius + part.radius) {
          // Check Shield blocking!
          let isBlocked = false;
          if (e.type === EnemyType.BRUTE && e.shieldAngle !== undefined) {
            // Angle from brute to particle
            const partAngle = Math.atan2(part.y - e.y, part.x - e.x);
            // Difference from where shield is facing (should face the player)
            let angleDiff = Math.abs(partAngle - e.shieldAngle);
            // Wrap angle
            while (angleDiff > Math.PI) angleDiff = Math.abs(angleDiff - Math.PI * 2);
            
            // If particle is hitting the front 110-degree arc, it gets BLOCKED!
            if (angleDiff < 0.95) {
              isBlocked = true;
              if (Math.random() < 0.04) {
                addFloatingText(e.x, e.y - 20, "SHIELD BLOCKED!", "#fbbf24", 9);
              }
            }
          }

          if (isBlocked) {
            // Push Brute slightly back, but no damage
            const pushAngle = Math.atan2(e.y - part.y, e.x - part.x);
            e.x += Math.cos(pushAngle) * 0.15;
            e.y += Math.sin(pushAngle) * 0.15;
            continue; 
          }

          // Track the particle that deals the highest damage to apply once
          if (part.damage > maxParticleDamage) {
            maxParticleDamage = part.damage;
            contactingParticle = part;
          }
        }
      }

      if (contactingParticle && maxParticleDamage > 0) {
        // Apply damage! (deal tick damage, relative to game speed / frames)
        e.health -= maxParticleDamage;

        // Play squishy squelch occasionally
        if (Math.random() < 0.05) {
          audio.playEnemyHit();
        }

        // Apply status effects based on Fart Type
        if (contactingParticle.type === FoodType.CHILI) {
          e.burnDuration = 4000; // Burn for 4 seconds
          e.burnTickTimer = Math.min(e.burnTickTimer, 250);
        } else if (contactingParticle.type === FoodType.CABBAGE) {
          e.slowDuration = 3000; // Slow for 3 seconds
        } else if (contactingParticle.type === FoodType.GARLIC) {
          // Massive garlic blast knockback
          const knockAngle = Math.atan2(e.y - p.y, e.x - p.x);
          e.isKnockedBack = true;
          e.knockbackX = Math.cos(knockAngle) * 12;
          e.knockbackY = Math.sin(knockAngle) * 12;
          e.knockbackDuration = 15;
        }

        // Spark tiny toxic puff
        if (Math.random() < 0.1) {
          particlesRef.current.push({
            x: e.x,
            y: e.y,
            vx: Math.random() * 1 - 0.5,
            vy: Math.random() * 1 - 0.5,
            radius: 2,
            maxRadius: 12,
            alpha: 0.8,
            life: 0,
            maxLife: 15,
            color: contactingParticle.color,
            damage: 0,
            type: contactingParticle.type,
            slowEffect: false
          });
        }

        // Check if Enemy Died
        if (e.health <= 0) {
          handleEnemyDeath(e, i);
        }
      }
    }

    // ----------------------------------------
    // FOODS & POWERUPS INTERACTION
    // ----------------------------------------
    const foods = foodsRef.current;
    
    // Spawn foods over time
    nextFoodSpawnTimer.current -= elapsed;
    if (nextFoodSpawnTimer.current <= 0) {
      if (foods.length < 3) {
        spawnFood();
      }
      nextFoodSpawnTimer.current = 7000 + Math.random() * 4000; // spawn food every 7-11 seconds
    }

    for (let i = foods.length - 1; i >= 0; i--) {
      const f = foods[i];
      // Pulse animation
      f.pulseScale = 1.0 + Math.sin(Date.now() / 150) * 0.15;

      const fdx = p.x - f.x;
      const fdy = p.y - f.y;
      const dist = Math.sqrt(fdx * fdx + fdy * fdy);

      // Pickup!
      if (dist < p.radius + f.radius) {
        audio.playEatFood();
        
        const def = FOOD_DEFINITIONS[f.type];
        p.activeFood = f.type;
        p.foodTimeRemaining = def.duration;
        p.gas = Math.min(p.maxGas + 20, p.maxGas); // top up gas reservoir
        p.health = Math.min(p.maxHealth, p.health + 10); // small heal!

        // UI trigger announcement
        addFloatingText(p.x, p.y - 30, `ATE ${def.name.toUpperCase()}!`, def.color, 14);
        addFloatingText(p.x, p.y - 15, `+10 HP / REAR POWER GRANTED!`, "#22c55e", 10);

        p.score += 200;
        setScore(p.score);

        foods.splice(i, 1);
      }
    }

    // ----------------------------------------
    // FLOATING TEXTS SIMULATION
    // ----------------------------------------
    const fTexts = floatingTextsRef.current;
    for (let i = fTexts.length - 1; i >= 0; i--) {
      const ft = fTexts[i];
      ft.y += ft.vy;
      ft.alpha -= 0.015;
      if (ft.alpha <= 0) {
        fTexts.splice(i, 1);
      }
    }

    // ----------------------------------------
    // RENDER CANVAS
    // ----------------------------------------
    renderCanvas();

    // Loop
    if (isPlaying && !isPaused && !isGameOverTriggered.current && !isRoomClearedTriggered.current && !isVictoryTriggered.current) {
      animationFrameId.current = requestAnimationFrame(updateGame);
    }
  };

  // Boss Attack: bursts of bullet coins
  const triggerBossAttack = (boss: Enemy) => {
    // Blast a ring of gold projectiles
    audio.playFart(FoodType.CHEESE); // deep stinky gurgle
    const count = 10;
    const speed = 4.0;
    
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      sodaProjectilesRef.current.push({
        id: Math.random().toString(),
        x: boss.x,
        y: boss.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 6,
        life: 180 // 3 seconds
      });
    }

    addFloatingText(boss.x, boss.y - boss.radius, "GOLD SHOWER!", "#eab308", 12);
  };

  // Handle Defeating an Enemy
  const handleEnemyDeath = (e: Enemy, index: number) => {
    const p = playerRef.current;
    
    // Add Score / Kills
    p.score += e.scoreValue;
    p.kills += 1;
    setScore(p.score);
    setKills(p.kills);

    // Play splat sound
    audio.playEnemyHit();

    // Add blood puddle splatter
    addSlimePool(e.x, e.y, e.radius * 1.5, e.color);

    // Floating score tag
    addFloatingText(e.x, e.y - 10, `+${e.scoreValue}`, "#10b981", 11);

    // Spawn green or yellow spark particles for fun
    for (let s = 0; s < 12; s++) {
      particlesRef.current.push({
        x: e.x,
        y: e.y,
        vx: (Math.random() * 4 - 2),
        vy: (Math.random() * 4 - 2),
        radius: 3,
        maxRadius: 10 + Math.random() * 10,
        alpha: 1.0,
        life: 0,
        maxLife: 20 + Math.random() * 20,
        color: e.color,
        damage: 0, // decorative
        type: FoodType.BEANS,
        slowEffect: false
      });
    }

    // Special behavior: Splitting magenta slimes spawn 2 smaller slimes
    if (e.type === EnemyType.SLIME && e.radius > 10) {
      const smallerRadius = e.radius * 0.65;
      const childCount = 2;
      for (let c = 0; c < childCount; c++) {
        const offsetAngle = (c / childCount) * Math.PI * 2;
        enemiesRef.current.push({
          id: Math.random().toString(),
          type: EnemyType.SLIME,
          x: e.x + Math.cos(offsetAngle) * 10,
          y: e.y + Math.sin(offsetAngle) * 10,
          vx: Math.cos(offsetAngle) * 1.5,
          vy: Math.sin(offsetAngle) * 1.5,
          radius: smallerRadius,
          health: 10,
          maxHealth: 10,
          speed: e.speed * 1.3, // faster smaller slimes
          color: "#ec4899", // bright pink
          scoreValue: 60,
          isKnockedBack: true,
          knockbackX: Math.cos(offsetAngle) * 4,
          knockbackY: Math.sin(offsetAngle) * 4,
          knockbackDuration: 10,
          burnDuration: 0,
          burnTickTimer: 0,
          slowDuration: 0
        });
      }
    }

    // Remove enemy from main list
    enemiesRef.current.splice(index, 1);

    // Wave Progression
    enemiesDefeatedInWave.current += 1;

    // Is Wave Completed?
    const totalSpawnedInWave = enemiesDefeatedInWave.current + enemiesRef.current.length;
    if (enemiesRef.current.length === 0 && enemiesDefeatedInWave.current >= enemiesToSpawnInWave.current) {
      if (currentWave.current < room.wavesCount) {
        // Start next wave!
        currentWave.current += 1;
        enemiesDefeatedInWave.current = 0;
        
        // Scale up difficulty count for next wave
        enemiesToSpawnInWave.current = Math.floor(enemiesToSpawnInWave.current * 1.35);
        waveSpawnTimer.current = 2000; // spawn soon

        addFloatingText(dimensions.width / 2, dimensions.height / 2, `WAVE ${currentWave.current} START!`, "#fbbf24", 18);
        audio.playEatFood(); // beep sound
      } else {
        // Boss Room cleared -> triggers Victory celebration!
        if (room.bossRoom) {
          isCelebratingVictory.current = true;
          victoryTimer.current = 0;
          
          // Clear remaining projectiles to keep visual focus on celebration
          sodaProjectilesRef.current = [];

          try {
            audio.playRoomCleared();
          } catch (_) {}

          // Announce massive victory
          addFloatingText(dimensions.width / 2, dimensions.height / 2 - 100, "★ REALM SANITIZED! ★", "#facc15", 26);
          addFloatingText(dimensions.width / 2, dimensions.height / 2 - 60, "KING GOBLET FUMIGATED!", "#10b981", 18);
          addFloatingText(dimensions.width / 2, dimensions.height / 2 - 25, "VICTORY FOR THE TOXIC KNIGHT!", "#a855f7", 14);
        } else {
          // Normal room cleared!
          isRoomClearedTriggered.current = true;
          audio.playRoomCleared();
          onRoomCleared(p.score, p.kills);
        }
      }
    }
  };

  // Dynamic Rendering Loop
  const renderCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Reset Canvas and apply Screen Shake
    ctx.save();
    if (screenShake.current > 0) {
      const shakeX = (Math.random() * 2 - 1) * screenShake.current;
      const shakeY = (Math.random() * 2 - 1) * screenShake.current;
      ctx.translate(shakeX, shakeY);
    }

    // 1. Draw Arena Floor
    ctx.fillStyle = "#111827"; // Dark grey floor
    ctx.fillRect(0, 0, dimensions.width, dimensions.height);

    // Stone tile grid lines
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 1;
    const tileSize = 45;
    for (let x = 0; x < dimensions.width; x += tileSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, dimensions.height);
      ctx.stroke();
    }
    for (let y = 0; y < dimensions.height; y += tileSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(dimensions.width, y);
      ctx.stroke();
    }

    // 2. Render Residual Toxic/Splatter Puddles
    for (const pool of bloodPoolsRef.current) {
      ctx.save();
      ctx.globalAlpha = pool.alpha;
      ctx.fillStyle = pool.color;
      ctx.beginPath();
      ctx.ellipse(pool.x, pool.y, pool.r, pool.r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Render Food Pickups
    for (const food of foodsRef.current) {
      ctx.save();
      const def = FOOD_DEFINITIONS[food.type];

      // Draw glowing shadow
      ctx.shadowBlur = 12;
      ctx.shadowColor = def.color;

      // Draw bouncing food body
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(food.x, food.y, food.radius * food.pulseScale, 0, Math.PI * 2);
      ctx.fill();

      // Draw food outline / symbol (e.g., bean lines or chili shape)
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Tiny inner spot to represent detailed item
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(food.x - 3, food.y - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Render Projectiles (Soda bubble bombs, boss coins)
    for (const s of sodaProjectilesRef.current) {
      ctx.save();
      ctx.shadowBlur = 8;
      ctx.shadowColor = "#a855f7"; // fizz purple
      ctx.fillStyle = "#d8b4fe"; // light bubble core
      ctx.strokeStyle = "#7e22ce"; // dark border
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 5. Render Fart Particles (Toxic cloud gas)
    for (const part of particlesRef.current) {
      ctx.save();
      ctx.globalAlpha = part.alpha;
      ctx.fillStyle = part.color;

      // Soft blurry puff balls
      ctx.beginPath();
      ctx.arc(part.x, part.y, part.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Render Enemies
    const p = playerRef.current;
    for (const e of enemiesRef.current) {
      ctx.save();

      // Show slow effect (frozen tint)
      if (e.slowDuration > 0) {
        ctx.shadowBlur = 8;
        ctx.shadowColor = "#60a5fa"; // light blue slow aura
        ctx.strokeStyle = "#3b82f6";
        ctx.lineWidth = 1.5;
      } else {
        ctx.shadowBlur = 4;
        ctx.shadowColor = e.color;
      }

      // Draw enemy circular body
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.fill();
      if (e.slowDuration > 0) ctx.stroke();

      // Draw inner features (eyes, shields)
      ctx.fillStyle = "#000000";
      if (e.type === EnemyType.RAT) {
        // Rat whiskers & red beady eyes
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(e.x - 3, e.y - 2, 2, 0, Math.PI * 2);
        ctx.arc(e.x + 3, e.y - 2, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === EnemyType.BOSS) {
        // Giant golden crown
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.moveTo(e.x - 20, e.y - 35);
        ctx.lineTo(e.x - 12, e.y - 50);
        ctx.lineTo(e.x, e.y - 38);
        ctx.lineTo(e.x + 12, e.y - 50);
        ctx.lineTo(e.x + 20, e.y - 35);
        ctx.closePath();
        ctx.fill();

        // Big boss eyes
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(e.x - 12, e.y - 5, 6, 0, Math.PI * 2);
        ctx.arc(e.x + 12, e.y - 5, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#000000";
        ctx.beginPath();
        ctx.arc(e.x - 12, e.y - 5, 2.5, 0, Math.PI * 2);
        ctx.arc(e.x + 12, e.y - 5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === EnemyType.BRUTE && e.shieldAngle !== undefined) {
        // Draw the Brute's armored visor
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.arc(e.x, e.y - 2, 4, 0, Math.PI * 2);
        ctx.fill();

        // Draw frontal shield!
        ctx.strokeStyle = "#94a3b8"; // steel shield line
        ctx.lineWidth = 5;
        ctx.beginPath();
        // Draw arc representing the heavy shield block zone
        const arcStart = e.shieldAngle - 0.75;
        const arcEnd = e.shieldAngle + 0.75;
        ctx.arc(e.x, e.y, e.radius + 2, arcStart, arcEnd);
        ctx.stroke();
      } else {
        // Standard Goblin/Peasant angry eyes
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(e.x - 4, e.y - 2, 3, 0, Math.PI * 2);
        ctx.arc(e.x + 4, e.y - 2, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ef4444"; // red pupils
        ctx.beginPath();
        ctx.arc(e.x - 4, e.y - 2, 1.2, 0, Math.PI * 2);
        ctx.arc(e.x + 4, e.y - 2, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Flame ticks if ignited
      if (e.burnDuration > 0) {
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.arc(e.x, e.y - e.radius - 2, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Mini Health Bar for wounded enemies (only if damaged)
      if (e.health < e.maxHealth) {
        const barW = e.radius * 2;
        const barH = 4;
        const barX = e.x - e.radius;
        const barY = e.y - e.radius - 8;

        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(barX, barY, barW, barH);

        const healthRatio = Math.max(0, e.health / e.maxHealth);
        ctx.fillStyle = "#10b981"; // Green health
        ctx.fillRect(barX, barY, barW * healthRatio, barH);
      }

      ctx.restore();
    }

    // 7. Render Player (The Glorious Knight!)
    ctx.save();
    // Flash transparently during invincibility frames
    if (p.damageCooldown > 0 && Math.floor(Date.now() / 50) % 2 === 0) {
      ctx.globalAlpha = 0.35;
    }

    // 7a. Draw the exhaust gas pipe glow if farting
    if (p.isFarting) {
      const def = p.activeFood ? FOOD_DEFINITIONS[p.activeFood] : null;
      ctx.shadowBlur = 15;
      ctx.shadowColor = def ? def.color : "#a3e635";
    }

    // 7b. Draw Knight Main Body with metal gradient
    const metalGradient = ctx.createRadialGradient(p.x - p.radius * 0.25, p.y - p.radius * 0.25, 2, p.x, p.y, p.radius);
    const baseColor = p.activeFood ? FOOD_DEFINITIONS[p.activeFood].color : "#475569";
    metalGradient.addColorStop(0, "#f1f5f9"); // high reflections
    metalGradient.addColorStop(0.3, "#cbd5e1"); // shiny light plate
    metalGradient.addColorStop(0.7, baseColor); // base metal
    metalGradient.addColorStop(1, "#1e293b"); // dark shadow borders

    ctx.fillStyle = metalGradient;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 7c. Draw shoulder pauldrons (left/right of aiming angle)
    const pauldronAngle1 = p.aimAngle + Math.PI / 2;
    const pauldronAngle2 = p.aimAngle - Math.PI / 2;
    ctx.fillStyle = "#64748b";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.5;

    // Left Shoulder
    ctx.beginPath();
    const px1 = p.x + Math.cos(pauldronAngle1) * (p.radius - 2);
    const py1 = p.y + Math.sin(pauldronAngle1) * (p.radius - 2);
    ctx.arc(px1, py1, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Right Shoulder
    ctx.beginPath();
    const px2 = p.x + Math.cos(pauldronAngle2) * (p.radius - 2);
    const py2 = p.y + Math.sin(pauldronAngle2) * (p.radius - 2);
    ctx.arc(px2, py2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 7d. Draw Waving Plume behind visor (using a trail that wiggles based on timestamp)
    const plumeAngle = p.aimAngle + Math.PI; 
    ctx.fillStyle = p.activeFood ? FOOD_DEFINITIONS[p.activeFood].color : "#ef4444"; // match gas color or red
    for (let i = 0; i < 3; i++) {
      const pDist = p.radius + i * 4;
      const pSize = 7 - i * 1.5;
      const wiggle = Math.sin(Date.now() / 100 + i) * 2;
      const px = p.x + Math.cos(plumeAngle) * pDist + Math.cos(plumeAngle + Math.PI/2) * wiggle;
      const py = p.y + Math.sin(plumeAngle) * pDist + Math.sin(plumeAngle + Math.PI/2) * wiggle;
      ctx.beginPath();
      ctx.arc(px, py, pSize, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7e. Draw Heater Shield (Facing Gaze/Aim angle)
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.aimAngle);
    
    // Heater shield polygon shape
    ctx.fillStyle = "#fbbf24"; // Golden metal shield body
    ctx.strokeStyle = "#b45309"; // Bronze border
    ctx.lineWidth = 2;
    ctx.beginPath();
    const sOffset = p.radius + 1.5;
    ctx.moveTo(sOffset, -6);
    ctx.lineTo(sOffset + 4, -6);
    ctx.quadraticCurveTo(sOffset + 6, 0, sOffset, 7); // pointy bottom
    ctx.quadraticCurveTo(sOffset - 6, 0, sOffset - 4, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    
    // Shield emblem (stinky/gastro symbol: a tiny green crest center!)
    ctx.fillStyle = p.activeFood ? FOOD_DEFINITIONS[p.activeFood].color : "#22c55e";
    ctx.beginPath();
    ctx.arc(sOffset, -1, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 7f. Draw Helmet Visor Slit with vertical grille slots (Facing Gaze/Aim direction)
    const visorX = p.x + Math.cos(p.aimAngle) * (p.radius - 5);
    const visorY = p.y + Math.sin(p.aimAngle) * (p.radius - 5);
    
    // Visor backdrop
    ctx.fillStyle = "#1e293b"; // dark steel visor plate
    ctx.beginPath();
    ctx.arc(visorX, visorY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    
    // Slit eyes
    ctx.fillStyle = "#020617";
    ctx.beginPath();
    ctx.arc(visorX, visorY, 4, 0, Math.PI * 2);
    ctx.fill();
    
    // Glowing demonic red knight eyes inside visor slit
    ctx.fillStyle = "#f87171"; // glowing light red
    ctx.beginPath();
    ctx.arc(visorX - 1.5, visorY - 0.5, 1.2, 0, Math.PI * 2);
    ctx.arc(visorX + 1.5, visorY - 0.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
    
    // Visor grill vertical steel slots
    ctx.strokeStyle = "#020617";
    ctx.lineWidth = 1;
    for (let i = -2.5; i <= 2.5; i += 1.8) {
      ctx.beginPath();
      ctx.moveTo(visorX + i, visorY + 1.5);
      ctx.lineTo(visorX + i, visorY + 4.5);
      ctx.stroke();
    }

    // 7g. Draw Gastro exhaust vent clattering (facing rear side!)
    const wobbleAmount = p.isFarting ? (Math.random() * 3.5 - 1.75) : 0;
    const rearAngle = p.aimAngle + Math.PI;
    const exhaustX = p.x + Math.cos(rearAngle) * (p.radius - 2.5) + Math.cos(rearAngle + Math.PI/2) * wobbleAmount;
    const exhaustY = p.y + Math.sin(rearAngle) * (p.radius - 2.5) + Math.sin(rearAngle + Math.PI/2) * wobbleAmount;
    
    ctx.fillStyle = "#334155"; // metallic dark tube
    ctx.beginPath();
    ctx.arc(exhaustX, exhaustY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Draw pipe body
    ctx.fillStyle = "#0f172a"; // dark steel pipe nozzle
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const pipeLength = 6.5;
    const pipeEndX = exhaustX + Math.cos(rearAngle) * pipeLength;
    const pipeEndY = exhaustY + Math.sin(rearAngle) * pipeLength;
    ctx.arc(pipeEndX, pipeEndY, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing pilot flame on exhaust based on gas amount
    if (p.gas > 5) {
      ctx.fillStyle = p.isFarting ? "#f97316" : "#10b981"; // hot orange/red flame if active, green pilot otherwise
      ctx.beginPath();
      const sparkX = pipeEndX + Math.cos(rearAngle) * (p.isFarting ? 5.5 : 2);
      const sparkY = pipeEndY + Math.sin(rearAngle) * (p.isFarting ? 5.5 : 2);
      ctx.arc(sparkX, sparkY, p.isFarting ? (4.5 + Math.random() * 3.5) : 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 8. Draw Arena Stone Walls and Doors (Overlay on boundaries)
    ctx.save();
    ctx.fillStyle = "#1e293b"; // Dark Slate walls
    const wPadding = 38;

    // Draw solid border wall rectangles
    ctx.fillRect(0, 0, dimensions.width, wPadding); // top
    ctx.fillRect(0, dimensions.height - wPadding, dimensions.width, wPadding); // bottom
    ctx.fillRect(0, 0, wPadding, dimensions.height); // left
    ctx.fillRect(dimensions.width - wPadding, 0, wPadding, dimensions.height); // right

    // Render 4 Spawning Doors / Exit gates
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 3;
    const doorSize = 75;

    // North Door
    ctx.fillStyle = isRoomClearedTriggered.current ? "#22c55e" : "#ef4444"; // Green if cleared, red locked
    ctx.fillRect(dimensions.width / 2 - doorSize / 2, 0, doorSize, wPadding - 8);
    ctx.strokeRect(dimensions.width / 2 - doorSize / 2, 0, doorSize, wPadding - 8);

    // South Door
    ctx.fillRect(dimensions.width / 2 - doorSize / 2, dimensions.height - wPadding + 8, doorSize, wPadding - 8);
    ctx.strokeRect(dimensions.width / 2 - doorSize / 2, dimensions.height - wPadding + 8, doorSize, wPadding - 8);

    // East Door
    ctx.fillRect(dimensions.width - wPadding + 8, dimensions.height / 2 - doorSize / 2, wPadding - 8, doorSize);
    ctx.strokeRect(dimensions.width - wPadding + 8, dimensions.height / 2 - doorSize / 2, wPadding - 8, doorSize);

    // West Door
    ctx.fillRect(0, dimensions.height / 2 - doorSize / 2, wPadding - 8, doorSize);
    ctx.strokeRect(0, dimensions.height / 2 - doorSize / 2, wPadding - 8, doorSize);

    // Draw little details like wall stones and torches
    ctx.fillStyle = "#f97316"; // Torch fire
    const torchXList = [120, dimensions.width - 120];
    const torchYList = [12, dimensions.height - 12];
    for (const tx of torchXList) {
      for (const ty of torchYList) {
        ctx.beginPath();
        ctx.arc(tx, ty, 4 + Math.sin(Date.now() / 100) * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    // 9. Render Floating text (Damages, popups)
    for (const ft of floatingTextsRef.current) {
      ctx.save();
      ctx.globalAlpha = ft.alpha;
      ctx.fillStyle = ft.color;
      ctx.font = `bold ${ft.fontSize}px "JetBrains Mono", Courier, monospace`;
      ctx.textAlign = "center";
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // 10. Render Touch Overlay UI (Virtual Joysticks)
    if (touchDevice) {
      renderJoysticks(ctx);
    }

    ctx.restore();
  };

  // Render Joysticks for mobile
  const renderJoysticks = (ctx: CanvasRenderingContext2D) => {
    // Left Joystick
    if (leftJoystick.current.active) {
      const { startX, startY, curX, curY } = leftJoystick.current;
      ctx.save();
      // Outer rim
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#374151";
      ctx.beginPath();
      ctx.arc(startX, startY, 50, 0, Math.PI * 2);
      ctx.fill();
      // Inner handle
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(curX, curY, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Right Joystick
    if (rightJoystick.current.active) {
      const { startX, startY, curX, curY } = rightJoystick.current;
      ctx.save();
      // Outer rim
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#374151";
      ctx.beginPath();
      ctx.arc(startX, startY, 50, 0, Math.PI * 2);
      ctx.fill();
      // Inner handle
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(curX, curY, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  // Touch handlers for mobile virtual twin joysticks
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    for (let i = 0; i < e.targetTouches.length; i++) {
      const touch = e.targetTouches[i];
      const tx = touch.clientX - rect.left;
      const ty = touch.clientY - rect.top;

      // Left half of screen -> movement
      if (tx < dimensions.width / 2) {
        leftJoystick.current = {
          active: true, startX: tx, startY: ty, curX: tx, curY: ty
        };
      } else {
        // Right half of screen -> aim & fart
        rightJoystick.current = {
          active: true, startX: tx, startY: ty, curX: tx, curY: ty
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    for (let i = 0; i < e.targetTouches.length; i++) {
      const touch = e.targetTouches[i];
      const tx = touch.clientX - rect.left;
      const ty = touch.clientY - rect.top;

      if (leftJoystick.current.active && tx < dimensions.width / 2) {
        // Constrain joystick handle length
        const dx = tx - leftJoystick.current.startX;
        const dy = ty - leftJoystick.current.startY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const maxDist = 50;

        if (dist > maxDist) {
          leftJoystick.current.curX = leftJoystick.current.startX + (dx / dist) * maxDist;
          leftJoystick.current.curY = leftJoystick.current.startY + (dy / dist) * maxDist;
        } else {
          leftJoystick.current.curX = tx;
          leftJoystick.current.curY = ty;
        }
      }

      if (rightJoystick.current.active && tx >= dimensions.width / 2) {
        // Constrain joystick handle length
        const dx = tx - rightJoystick.current.startX;
        const dy = ty - rightJoystick.current.startY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const maxDist = 50;

        if (dist > maxDist) {
          rightJoystick.current.curX = rightJoystick.current.startX + (dx / dist) * maxDist;
          rightJoystick.current.curY = rightJoystick.current.startY + (dy / dist) * maxDist;
        } else {
          rightJoystick.current.curX = tx;
          rightJoystick.current.curY = ty;
        }
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    // Check which joysticks are no longer active
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (e.targetTouches.length === 0) {
      leftJoystick.current.active = false;
      rightJoystick.current.active = false;
      playerRef.current.isFarting = false;
    } else if (e.targetTouches.length === 1) {
      const touch = e.targetTouches[0];
      const rect = canvas.getBoundingClientRect();
      const tx = touch.clientX - rect.left;

      if (tx < dimensions.width / 2) {
        rightJoystick.current.active = false;
        playerRef.current.isFarting = false;
      } else {
        leftJoystick.current.active = false;
      }
    }
  };

  // Start loop on Mount/Update
  useEffect(() => {
    if (isPlaying && !isPaused) {
      lastTime.current = 0;
      animationFrameId.current = requestAnimationFrame(updateGame);
    }
    return () => {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
    };
  }, [isPlaying, isPaused, dimensions]);

  return (
    <div 
      id="game-viewport-container"
      ref={containerRef} 
      className="relative w-full h-full flex flex-col justify-center items-center bg-gray-950 rounded-xl overflow-hidden shadow-2xl border border-gray-800"
    >
      {/* HUD overlay inside canvas */}
      <div className="absolute top-3 left-4 right-4 flex justify-between items-center z-10 select-none pointer-events-none">
        {/* Lives & Gas gauges */}
        <div className="flex flex-col gap-1.5 w-44 md:w-56 pointer-events-auto">
          {/* Health */}
          <div className="flex items-center gap-1 bg-black/60 px-2 py-0.5 rounded border border-red-900">
            <span className="text-red-500 font-bold text-xs font-mono">HP:</span>
            <div className="flex-1 bg-gray-800 h-2.5 rounded-sm overflow-hidden border border-gray-900">
              <div 
                className="bg-gradient-to-r from-red-600 to-red-500 h-full transition-all duration-75" 
                style={{ width: `${playerRef.current.health}%` }}
              />
            </div>
            <span className="text-[10px] text-red-200 font-mono font-bold w-6 text-right">
              {Math.ceil(playerRef.current.health)}
            </span>
          </div>

          {/* Gas Storage */}
          <div className="flex items-center gap-1 bg-black/60 px-2 py-0.5 rounded border border-yellow-900">
            <span className="text-yellow-500 font-bold text-xs font-mono">GAS:</span>
            <div className="flex-1 bg-gray-800 h-2.5 rounded-sm overflow-hidden border border-gray-900">
              <div 
                className="bg-gradient-to-r from-yellow-500 to-yellow-400 h-full transition-all duration-75" 
                style={{ width: `${playerRef.current.gas}%` }}
              />
            </div>
            <span className="text-[10px] text-yellow-200 font-mono font-bold w-6 text-right">
              {Math.ceil(playerRef.current.gas)}
            </span>
          </div>
        </div>

        {/* Waves count and Active Food status */}
        <div className="flex flex-col items-center pointer-events-auto">
          <div className="bg-black/75 border border-red-600 px-3 py-1 rounded text-center">
            <span className="text-[10px] text-gray-400 block font-mono">WAVE</span>
            <span className="text-lg font-bold text-red-500 font-mono leading-none">
              {currentWave.current} <span className="text-xs text-gray-400">/ {room.wavesCount}</span>
            </span>
          </div>

          {/* Active Weapon Indicator */}
          {playerRef.current.activeFood && (
            <div className="mt-1 bg-black/80 px-2 py-0.5 rounded border border-blue-500 text-[10px] font-mono font-bold flex items-center gap-1 animate-pulse">
              <span style={{ color: FOOD_DEFINITIONS[playerRef.current.activeFood].color }}>
                {FOOD_DEFINITIONS[playerRef.current.activeFood].name.toUpperCase()}
              </span>
              <span className="text-blue-300">
                ({Math.max(0, Math.ceil(playerRef.current.foodTimeRemaining / 1000))}s)
              </span>
            </div>
          )}
        </div>

        {/* Scores & Statistics + Clickable Pause Button */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
          <div className="flex gap-2">
            {/* Clickable Pause Button */}
            <button
              onClick={() => {
                setIsPaused(prev => {
                  const next = !prev;
                  if (next) {
                    keysPressed.current = {};
                  }
                  return next;
                });
                try { audio.playEatFood(); } catch(_) {}
              }}
              className="bg-black/60 hover:bg-gray-800/80 p-1 px-2 md:px-2.5 rounded border border-gray-800 hover:border-amber-500/50 text-gray-300 hover:text-amber-400 font-mono text-[9px] md:text-[10px] flex items-center gap-1 cursor-pointer transition-all active:scale-95 pointer-events-auto"
              title="Pause Game (Esc)"
            >
              <Pause className="w-2.5 h-2.5 text-amber-500 shrink-0" />
              <span>PAUSE</span>
            </button>

            <div className="bg-black/60 px-2.5 py-0.5 rounded border border-gray-800 text-right">
              <span className="text-[9px] text-gray-400 block font-mono leading-none">SCORE</span>
              <span className="text-sm font-bold text-green-400 font-mono">{score}</span>
            </div>
          </div>
          <div className="text-[10px] text-gray-400 font-mono bg-black/40 px-1.5 py-0.5 rounded mt-0.5">
            Kills: <span className="text-red-400 font-bold">{kills}</span>
          </div>
        </div>
      </div>

      {/* Controller Guide for Non-touch device in background */}
      {!touchDevice && (
        <div className="absolute bottom-3 left-4 bg-black/60 px-3 py-1 rounded border border-gray-800 text-[10px] text-gray-400 font-mono pointer-events-none select-none z-10">
          Move & Face: <span className="text-green-400 font-bold">WASD/Arrows</span> | Fart Backwards: <span className="text-green-400 font-bold">Hold Click / Space</span> | Pause: <span className="text-amber-400 font-bold">Esc</span>
        </div>
      )}

      {/* Main interactive Canvas */}
      <canvas
        id="knight-fart-game-canvas"
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        onMouseMove={(e) => {
          mousePos.current = { x: e.clientX, y: e.clientY };
        }}
        onMouseDown={() => {
          isMouseDown.current = true;
          audio.init();
        }}
        onMouseUp={() => {
          isMouseDown.current = false;
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="block bg-gray-900 border-2 border-gray-800 rounded-lg cursor-crosshair max-w-full"
      />

      {/* PAUSE OVERLAY */}
      {isPaused && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-gray-950/85 backdrop-blur-sm p-4 select-none animate-fade-in">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.15 }}
            className="max-w-md w-full bg-gray-900 border-2 border-amber-500/30 rounded-2xl p-6 shadow-[0_0_50px_rgba(245,158,11,0.15)] flex flex-col items-center text-center font-mono"
          >
            {/* Crown or Helmet Accent */}
            <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mb-3">
              <Pause className="w-6 h-6 text-amber-500 animate-pulse" />
            </div>

            <h3 className="text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-yellow-500 tracking-wider mb-1 uppercase">
              Gastro Crusade Paused
            </h3>
            
            <p className="text-gray-400 text-xs mb-6 max-w-xs">
              Take a breath of fresh air, Squire. The toxic arena is temporarily frozen in time.
            </p>

            <div className="flex flex-col gap-3 w-full">
              {/* Resume Button */}
              <button
                onClick={() => {
                  setIsPaused(false);
                  try { audio.playEatFood(); } catch(_) {}
                }}
                className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-500 to-yellow-500 text-black font-extrabold rounded-xl border border-yellow-400 hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer text-sm shadow-lg shadow-amber-500/10"
              >
                <Play className="w-4 h-4 fill-black" />
                RESUME CAMPAIGN
              </button>

              {/* Restart Room Button */}
              <button
                onClick={() => {
                  setIsPaused(false);
                  audio.init();
                  audio.playEatFood();
                  
                  // Reset all player specs
                  playerRef.current = {
                    x: dimensions.width / 2,
                    y: dimensions.height / 2,
                    radius: 18,
                    speed: 3.5,
                    angle: 0,
                    aimAngle: 0,
                    health: 100,
                    maxHealth: 100,
                    gas: 100,
                    maxGas: 100,
                    score: 0, 
                    kills: 0,
                    activeFood: null,
                    foodTimeRemaining: 0,
                    isFarting: false,
                    damageCooldown: 0
                  };

                  enemiesRef.current = [];
                  particlesRef.current = [];
                  foodsRef.current = [];
                  floatingTextsRef.current = [];
                  bloodPoolsRef.current = [];
                  sodaProjectilesRef.current = [];

                  currentWave.current = 1;
                  enemiesDefeatedInWave.current = 0;
                  const mult = room.difficulty === "Easy" ? 1 : room.difficulty === "Medium" ? 1.5 : room.difficulty === "Hard" ? 2.2 : 3.5;
                  enemiesToSpawnInWave.current = Math.floor(6 * mult);
                  maxWaveEnemiesOnScreen.current = Math.floor(10 + mult * 4);

                  isRoomClearedTriggered.current = false;
                  isGameOverTriggered.current = false;
                  isVictoryTriggered.current = false;
                  isCelebratingVictory.current = false;
                  victoryTimer.current = 0;
                  waveSpawnTimer.current = 1000;
                  nextFoodSpawnTimer.current = 2000;

                  addFloatingText(dimensions.width / 2, dimensions.height / 2 - 80, `ROOM ${room.id}: ${room.name.toUpperCase()}`, "#fbbf24", 22);
                  addFloatingText(dimensions.width / 2, dimensions.height / 2 - 50, `WAVE 1 RESTARTED!`, "#ef4444", 16);
                }}
                className="w-full py-2 px-4 bg-gray-950 hover:bg-gray-800 text-gray-300 font-extrabold rounded-xl border border-gray-800 hover:border-gray-700 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                RESTART CORRIDOR
              </button>

              {/* Return to Map Button */}
              <button
                onClick={() => {
                  try { audio.playEatFood(); } catch(_) {}
                  setIsPaused(false);
                  onReturnToMap();
                }}
                className="w-full py-2 px-4 bg-gray-950 hover:bg-gray-800 text-red-400 font-extrabold rounded-xl border border-gray-800 hover:border-red-950/50 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer text-xs"
              >
                <LogOut className="w-3.5 h-3.5" />
                RETURN TO CASTLE MAP
              </button>
            </div>

            {/* Hint key code */}
            <span className="text-[9px] text-gray-600 mt-5">
              Press <span className="text-gray-500 font-bold bg-black/40 px-1 rounded">ESC</span> to resume at any time
            </span>
          </motion.div>
        </div>
      )}
    </div>
  );
};
