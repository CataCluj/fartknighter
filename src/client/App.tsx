import { useState, useEffect } from "react";
import { GameCanvas } from "./components/GameCanvas";
import { GameUI } from "./components/GameUI";
import { GameState, RoomDefinition, EnemyType, FoodType } from "./types";
import { audio } from "./components/AudioEngine";
import { Wind, Shield, HelpCircle, Swords, Volume2, VolumeX } from "lucide-react";

const INITIAL_ROOMS: RoomDefinition[] = [
  {
    id: 1,
    name: "The Guard's Courtyard",
    description: "The main entrance of the castle. Slow guard recruits walk directly towards your position. An easy starting room to get the hang of backward fart-firing!",
    difficulty: "Easy",
    difficultyColor: "#10b981", // Green
    color: "#047857",
    wavesCount: 3,
    unlocked: true,
    enemyPool: [EnemyType.PEASANT, EnemyType.GOBLIN],
    foodPool: [FoodType.BEANS],
    bossRoom: false
  },
  {
    id: 2,
    name: "The Gurgling Sewers",
    description: "Slimy brick corridors flooded with toxic sludge. Fast swarming rats and pink splitting slimes drop from the vents! Eat cabbage to stick and slow them down.",
    difficulty: "Medium",
    difficultyColor: "#3b82f6", // Blue
    color: "#1d4ed8",
    wavesCount: 4,
    unlocked: false,
    enemyPool: [EnemyType.PEASANT, EnemyType.RAT, EnemyType.SLIME],
    foodPool: [FoodType.BEANS, FoodType.CABBAGE, FoodType.SODA],
    bossRoom: false
  },
  {
    id: 3,
    name: "The Royal Banquet Hall",
    description: "The Great Hall where gluttons feast. Heavy armored Knights with frontal shields block all direct attacks. Eat chili and cheese to outmaneuver them!",
    difficulty: "Hard",
    difficultyColor: "#eab308", // Yellow
    color: "#b45309",
    wavesCount: 4,
    unlocked: false,
    enemyPool: [EnemyType.GOBLIN, EnemyType.SLIME, EnemyType.BRUTE],
    foodPool: [FoodType.BEANS, FoodType.CHILI, FoodType.CHEESE, FoodType.GARLIC],
    bossRoom: false
  },
  {
    id: 4,
    name: "The Emperor's Throne Room",
    description: "The ultimate showdown against King Goblet himself! The King teleports, showers golden coin bursts, and spawns endless armored recruits. Fart on him to win!",
    difficulty: "Extreme",
    difficultyColor: "#ef4444", // Red
    color: "#7f1d1d",
    wavesCount: 5,
    unlocked: false,
    enemyPool: [EnemyType.PEASANT, EnemyType.GOBLIN, EnemyType.RAT, EnemyType.SLIME, EnemyType.BRUTE, EnemyType.BOSS],
    foodPool: [FoodType.BEANS, FoodType.CHILI, FoodType.CABBAGE, FoodType.CHEESE, FoodType.GARLIC, FoodType.SODA],
    bossRoom: true
  }
];

export default function App() {
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [score, setScore] = useState<number>(0);
  const [kills, setKills] = useState<number>(0);
  const [rooms, setRooms] = useState<RoomDefinition[]>(INITIAL_ROOMS);
  const [selectedRoom, setSelectedRoom] = useState<RoomDefinition | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [difficultyMultiplier, setDifficultyMultiplier] = useState<number>(1.0);
  const [unlockAllArenas, setUnlockAllArenas] = useState<boolean>(false);

  // Local Storage High score saving
  const [highScore, setHighScore] = useState<number>(0);

  useEffect(() => {
    const savedHighScore = localStorage.getItem("toxic_knight_highscore");
    if (savedHighScore) {
      setHighScore(parseInt(savedHighScore, 10));
    }
  }, []);

  // Set up Audio Engine muting sync
  const toggleMute = () => {
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    audio.setMute(nextMute);
  };

  // State transitions
  const handleStartGame = () => {
    // Start background sequenced music on first interaction
    audio.init();
    audio.startMusic();
    setGameState(GameState.ROOM_SELECT);
    
    // Select first room by default
    const firstRoom = rooms.find(r => r.id === 1) || null;
    setSelectedRoom(firstRoom);
  };

  const handleSelectRoom = (room: RoomDefinition) => {
    audio.init();
    audio.playEatFood(); // positive select chirp
    setSelectedRoom(room);
  };

  const handleLaunchRoom = () => {
    audio.init();
    audio.playEatFood();
    setGameState(GameState.PLAYING);
  };

  // When room wave sequence is completed
  const handleRoomCleared = (finalScore: number, finalKills: number) => {
    setScore(finalScore);
    setKills(finalKills);
    setGameState(GameState.ROOM_CLEARED);

    // Save High Score
    if (finalScore > highScore) {
      setHighScore(finalScore);
      localStorage.setItem("toxic_knight_highscore", finalScore.toString());
    }

    // Unlock subsequent room
    if (selectedRoom) {
      const nextRoomId = selectedRoom.id + 1;
      setRooms(prevRooms => 
        prevRooms.map(r => r.id === nextRoomId ? { ...r, unlocked: true } : r)
      );
    }
  };

  // Game Over trigger
  const handleGameOver = (finalScore: number, finalKills: number) => {
    setScore(finalScore);
    setKills(finalKills);
    setGameState(GameState.GAME_OVER);

    if (finalScore > highScore) {
      setHighScore(finalScore);
      localStorage.setItem("toxic_knight_highscore", finalScore.toString());
    }
  };

  // Boss Victory trigger
  const handleVictory = (finalScore: number, finalKills: number) => {
    setScore(finalScore);
    setKills(finalKills);
    setGameState(GameState.VICTORY);

    if (finalScore > highScore) {
      setHighScore(finalScore);
      localStorage.setItem("toxic_knight_highscore", finalScore.toString());
    }
  };

  const handleReturnToMap = () => {
    setGameState(GameState.ROOM_SELECT);
  };

  const handleRestartWholeGame = () => {
    setScore(0);
    setKills(0);
    setRooms(INITIAL_ROOMS.map(r => r.id === 1 ? { ...r, unlocked: true } : { ...r, unlocked: false }));
    setSelectedRoom(INITIAL_ROOMS[0]);
    setGameState(GameState.START);
  };

  return (
    <div className="w-screen h-screen flex flex-col justify-between items-center bg-gray-950 text-gray-100 overflow-hidden font-sans">
      
      {/* ----------------- GLOBAL HEADER ----------------- */}
      <header className="w-full shrink-0 bg-gray-900 border-b border-gray-800 px-6 py-2.5 flex justify-between items-center z-10">
        <div className="flex items-center gap-2">
          <Wind className="w-6 h-6 text-green-400 animate-pulse" />
          <div className="flex flex-col">
            <h1 className="text-sm md:text-base font-extrabold tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-amber-500 font-mono leading-none">
              FARTKNIGHT
            </h1>
            <span className="text-[10px] text-gray-500 font-mono leading-none mt-0.5">
              Twin-Stick Backward Gas Shooter
            </span>
          </div>
        </div>

        {/* Global Statistics */}
        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="hidden sm:block text-gray-400">
            High Score: <span className="text-yellow-400 font-bold">{highScore}</span>
          </div>
          {gameState === GameState.PLAYING && selectedRoom && (
            <div className="bg-amber-950/20 text-amber-400 px-2.5 py-0.5 rounded border border-amber-900/40 text-[10px]">
              Arena: <span className="font-bold">{selectedRoom.name}</span>
            </div>
          )}
        </div>
      </header>

      {/* ----------------- PRIMARY MAIN VIEWPORT ----------------- */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-3 flex flex-col justify-center items-center relative overflow-hidden">
        
        {/* Render interactive game view */}
        <div className="w-full h-full max-h-[85vh] aspect-[3/2] relative rounded-xl overflow-hidden shadow-2xl">
          {selectedRoom && (
            <GameCanvas
              room={selectedRoom}
              onGameOver={handleGameOver}
              onRoomCleared={handleRoomCleared}
              onVictory={handleVictory}
              onReturnToMap={handleReturnToMap}
              isPlaying={gameState === GameState.PLAYING}
              score={score}
              setScore={setScore}
              kills={kills}
              setKills={setKills}
              difficultyMultiplier={difficultyMultiplier}
            />
          )}

          {/* Overlaid UI menus and prompts */}
          {gameState !== GameState.PLAYING && (
            <GameUI
              gameState={gameState}
              score={score}
              kills={kills}
              rooms={unlockAllArenas ? rooms.map(r => ({ ...r, unlocked: true })) : rooms}
              selectedRoom={selectedRoom}
              onStartGame={handleStartGame}
              onSelectRoom={handleSelectRoom}
              onLaunchRoom={handleLaunchRoom}
              onReturnToMap={handleReturnToMap}
              onRestartWholeGame={handleRestartWholeGame}
              isMuted={isMuted}
              onToggleMute={toggleMute}
              difficultyMultiplier={difficultyMultiplier}
              setDifficultyMultiplier={setDifficultyMultiplier}
              unlockAllArenas={unlockAllArenas}
              setUnlockAllArenas={setUnlockAllArenas}
            />
          )}
        </div>
      </main>

      {/* ----------------- FOOTER ----------------- */}
      <footer className="w-full shrink-0 bg-gray-900/60 border-t border-gray-900 px-6 py-2 flex flex-col sm:flex-row justify-between items-center text-[10px] text-gray-500 font-mono gap-1 z-10">
        <div>
          FartKnight is active • Elite Gastro-Defenders
        </div>
        <div className="flex gap-4">
          <span>Rules: Run to face & shield • Fart blasts backwards</span>
          <span>Designed with high contrast CRT aesthetics</span>
        </div>
      </footer>

    </div>
  );
}
