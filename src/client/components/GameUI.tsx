import React from "react";
import { GameState, RoomDefinition, FOOD_DEFINITIONS, FoodType } from "../types";
import { Volume2, VolumeX, Shield, Play, RotateCcw, AlertTriangle, Sparkles, Swords, Skull } from "lucide-react";
import { motion } from "motion/react";
import { audio } from "./AudioEngine";

interface GameUIProps {
  gameState: GameState;
  score: number;
  kills: number;
  rooms: RoomDefinition[];
  selectedRoom: RoomDefinition | null;
  onStartGame: () => void;
  onSelectRoom: (room: RoomDefinition) => void;
  onLaunchRoom: () => void;
  onReturnToMap: () => void;
  onRestartWholeGame: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  difficultyMultiplier: number;
  setDifficultyMultiplier: (val: number) => void;
  unlockAllArenas: boolean;
  setUnlockAllArenas: (val: boolean) => void;
}

export const GameUI: React.FC<GameUIProps> = ({
  gameState,
  score,
  kills,
  rooms,
  selectedRoom,
  onStartGame,
  onSelectRoom,
  onLaunchRoom,
  onReturnToMap,
  onRestartWholeGame,
  isMuted,
  onToggleMute,
  difficultyMultiplier,
  setDifficultyMultiplier,
  unlockAllArenas,
  setUnlockAllArenas
}) => {
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-gray-950/85 backdrop-blur-xs p-4 select-none">
      
      {/* Absolute Sound Toggle */}
      <button 
        id="btn-toggle-sound"
        onClick={onToggleMute}
        className="absolute top-4 right-4 bg-gray-900 hover:bg-gray-800 text-gray-300 p-2.5 rounded-lg border border-gray-700 transition-all cursor-pointer shadow-lg z-30"
        title="Toggle Sound"
      >
        {isMuted ? <VolumeX className="w-5 h-5 text-red-400" /> : <Volume2 className="w-5 h-5 text-green-400" />}
      </button>

      {/* -----------------------------------------------------------------
          1. START / WELCOME MENU SCREEN
          ----------------------------------------------------------------- */}
      {gameState === GameState.START && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-2xl w-full bg-gray-900 border-2 border-green-500/50 rounded-2xl p-5 md:p-6 shadow-[0_0_40px_rgba(34,197,94,0.15)] flex flex-col items-center text-center overflow-y-auto max-h-[92vh]"
        >
          {/* Neon Logo */}
          <div className="mb-3">
            <h1 className="text-3xl md:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-green-400 via-yellow-300 to-amber-500 tracking-tight leading-tight filter drop-shadow-[0_2px_10px_rgba(34,197,94,0.3)]">
              FARTKNIGHT
            </h1>
            <p className="text-gray-400 text-xs font-mono mt-0.5">
              Gastro-Mechanical Crusade • Retro Smash-TV Style
            </p>
          </div>

          {/* Hilarious Quote Hook */}
          <div className="bg-black/40 px-4 py-2 rounded-lg border border-gray-800 text-gray-300 italic text-[11px] mb-3 max-w-lg font-sans">
            &ldquo;They swarm the castle walls in shiny armor. Little do they know, FartKnight has eaten the spicy chili stew. Prepare the steel backside exhaust pipe!&rdquo;
          </div>

          {/* How to Play Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full mb-3 text-left">
            <div className="bg-black/50 p-2.5 rounded-lg border border-gray-800">
              <h3 className="text-xs font-mono font-bold text-green-400 flex items-center gap-1.5 mb-1">
                <Swords className="w-3.5 h-3.5" /> REAR COMBAT CONTROLS
              </h3>
              <ul className="text-[10.5px] text-gray-300 space-y-0.5 font-mono">
                <li>• <strong className="text-yellow-400">WASD / Arrows</strong>: Run & face where you move</li>
                <li>• <strong className="text-yellow-400">Front Shield</strong>: Automatically blocks incoming frontal attacks</li>
                <li>• <strong className="text-yellow-400">Hold Click / Space</strong>: Fart out your <strong className="text-red-400 font-bold">BACKSIDE!</strong></li>
                <li className="text-[9.5px] text-gray-500 italic">(Face AWAY from enemies to blast them with stinky exhaust!)</li>
              </ul>
            </div>

            <div className="bg-black/50 p-2.5 rounded-lg border border-gray-800">
              <h3 className="text-xs font-mono font-bold text-yellow-400 flex items-center gap-1.5 mb-1">
                <Shield className="w-3.5 h-3.5" /> DEFENSIVE MECHANICS
              </h3>
              <ul className="text-[10.5px] text-gray-300 space-y-0.5 font-mono">
                <li>• <strong className="text-yellow-400">Front Shield</strong>: Blocks incoming projectiles.</li>
                <li>• <strong className="text-yellow-400">Gas Reservoir</strong>: Stands still to refill gas rapidly.</li>
                <li>• <strong className="text-yellow-400">Eat Food</strong>: Replenishes gas, +10 HP, & grants stinky upgrades.</li>
              </ul>
            </div>
          </div>

          {/* Gastro Intel Upgrade Guide */}
          <div className="w-full text-left mb-4">
            <h3 className="text-xs font-mono font-bold text-amber-500 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Knight&apos;s Diet Menu & Upgrades
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.values(FOOD_DEFINITIONS).map((food) => (
                <div key={food.type} className="bg-gray-950 p-1.5 rounded border border-gray-800 flex flex-col justify-between">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="w-3 h-3 rounded-full inline-block shrink-0" style={{ backgroundColor: food.color }} />
                    <span className="text-[9.5px] font-mono font-bold text-gray-200 truncate">{food.name}</span>
                  </div>
                  <span className="text-[9px] text-gray-400 leading-tight block">
                    {food.description}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Play Button */}
          <button 
            id="btn-play-now"
            onClick={onStartGame}
            className="px-8 py-2.5 bg-gradient-to-r from-green-500 to-amber-500 text-black font-extrabold rounded-xl hover:from-green-400 hover:to-amber-400 transition-all shadow-[0_4px_20px_rgba(34,197,94,0.3)] hover:scale-[1.03] active:scale-[0.98] cursor-pointer flex items-center gap-2 text-sm font-mono uppercase"
          >
            <Play className="w-4 h-4 fill-black" /> Enter the Arena
          </button>
        </motion.div>
      )}

      {/* -----------------------------------------------------------------
          2. ROOM SELECT / DUNGEON MAP SCREEN
          ----------------------------------------------------------------- */}
      {gameState === GameState.ROOM_SELECT && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-3xl w-full bg-gray-900 border border-gray-800 rounded-2xl p-4 md:p-5 shadow-[0_10px_30px_rgba(0,0,0,0.5)] flex flex-col h-full max-h-[92vh]"
        >
          {/* Header */}
          <div className="mb-3 text-center shrink-0 flex flex-col md:flex-row justify-between items-center border-b border-gray-800/60 pb-2">
            <div className="text-left">
              <h2 className="text-xl md:text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-amber-500 font-mono">
                DUNGEON MAP SELECT
              </h2>
              <p className="text-gray-400 text-[10px] md:text-xs">
                Clear previous corridors to breach the Royal Throne Room
              </p>
            </div>
            
            {/* Skip progression checkbox */}
            <label className="mt-2 md:mt-0 flex items-center gap-2 cursor-pointer bg-gray-950 p-1.5 px-3 rounded-lg border border-gray-800 shrink-0 select-none transition-colors">
              <input 
                type="checkbox"
                checked={unlockAllArenas}
                onChange={(e) => {
                  setUnlockAllArenas(e.target.checked);
                  try { audio.playEatFood(); } catch(_) {}
                }}
                className="w-3.5 h-3.5 rounded accent-amber-500 cursor-pointer"
              />
              <div className="flex flex-col text-left">
                <span className="text-[10px] font-extrabold text-amber-400 font-mono uppercase leading-none">Unlock All Arenas</span>
                <span className="text-[8.5px] text-gray-500 leading-none">Skip room progression lock</span>
              </div>
            </label>
          </div>

          {/* Difficulty Setting Slider/Controls */}
          <div className="bg-black/55 p-2 rounded-xl border border-gray-800/80 mb-3 shrink-0 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span className="text-[10px] text-amber-500 font-bold font-mono tracking-wider uppercase flex items-center gap-1">
              <Skull className="w-3.5 h-3.5 shrink-0" /> Game Difficulty setting:
            </span>
            <div className="flex bg-gray-950 border border-gray-800 p-0.5 rounded-lg flex-wrap justify-center">
              {[
                { label: "Squire (1.0x)", value: 1.0 },
                { label: "Paladin (1.3x)", value: 1.3 },
                { label: "Overlord (1.6x)", value: 1.6 },
                { label: "Apocalypse (2.0x)", value: 2.0 }
              ].map((opt) => {
                const active = difficultyMultiplier === opt.value;
                return (
                  <button
                    key={opt.value}
                    onClick={() => {
                      setDifficultyMultiplier(opt.value);
                      try { audio.playEatFood(); } catch(_) {}
                    }}
                    className={`px-2 md:px-2.5 py-0.5 text-[10px] font-extrabold font-mono rounded transition-all cursor-pointer ${
                      active 
                        ? "bg-amber-500 text-black shadow-md" 
                        : "text-gray-400 hover:text-gray-200 hover:bg-gray-800/40"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rooms Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto flex-1 pr-1.5 mb-6">
            {rooms.map((room) => {
              const isSelected = selectedRoom?.id === room.id;
              return (
                <div 
                  key={room.id}
                  onClick={() => room.unlocked && onSelectRoom(room)}
                  className={`p-4 rounded-xl border transition-all relative flex flex-col justify-between ${
                    room.unlocked 
                      ? isSelected 
                        ? "bg-amber-950/20 border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.15)] scale-[1.01]"
                        : "bg-gray-950/70 border-gray-800 hover:border-gray-700 hover:bg-gray-950 cursor-pointer"
                      : "bg-gray-950/30 border-gray-950 text-gray-600 opacity-55 cursor-not-allowed"
                  }`}
                >
                  {/* Lock Indicator */}
                  {!room.unlocked && (
                    <div className="absolute top-3 right-3 bg-red-950/60 text-red-500 border border-red-900 px-2 py-0.5 rounded text-[10px] font-mono">
                      LOCKED
                    </div>
                  )}

                  {room.unlocked && (
                    <div className="absolute top-3 right-3 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full animate-pulse bg-green-500" />
                      <span className="text-[10px] text-green-400 font-mono uppercase tracking-widest font-semibold">Active</span>
                    </div>
                  )}

                  <div>
                    {/* Room ID and Difficulty badge */}
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="bg-gray-800 text-gray-300 font-mono text-xs px-2 py-0.5 rounded border border-gray-700">
                        ROOM 0{room.id}
                      </span>
                      <span 
                        className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.2 rounded"
                        style={{ backgroundColor: `${room.difficultyColor}15`, color: room.difficultyColor, border: `1px solid ${room.difficultyColor}35` }}
                      >
                        {room.difficulty}
                      </span>
                    </div>

                    {/* Room Title */}
                    <h3 className="text-base font-bold text-gray-100 mb-1 font-sans">
                      {room.name}
                    </h3>

                    {/* Description */}
                    <p className="text-xs text-gray-400 mb-3 leading-relaxed">
                      {room.description}
                    </p>
                  </div>

                  {/* Room metadata tags */}
                  <div className="mt-2 pt-2.5 border-t border-gray-800/60 flex items-center justify-between text-[10px] font-mono text-gray-400">
                    <div>
                      Mobs: <span className="text-gray-200">{room.enemyPool.join(", ")}</span>
                    </div>
                    <div>
                      Waves: <span className="text-amber-400 font-bold">{room.wavesCount}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Action Launch Panel */}
          <div className="bg-black/40 p-4 rounded-xl border border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0">
            <div className="text-center sm:text-left">
              {selectedRoom ? (
                <>
                  <span className="text-xs text-gray-400 block font-mono">Selected:</span>
                  <span className="text-sm font-bold text-amber-400 font-sans">{selectedRoom.name}</span>
                </>
              ) : (
                <span className="text-sm text-gray-400 italic">Select an unlocked room above to deploy FartKnight...</span>
              )}
            </div>

            <button
              id="btn-launch-room"
              disabled={!selectedRoom}
              onClick={onLaunchRoom}
              className={`px-6 py-3 font-mono font-bold rounded-lg text-sm uppercase transition-all flex items-center gap-2 ${
                selectedRoom 
                  ? "bg-amber-500 hover:bg-amber-400 text-black cursor-pointer shadow-lg hover:scale-[1.02]" 
                  : "bg-gray-800 text-gray-500 cursor-not-allowed"
              }`}
            >
              <Play className="w-4 h-4 fill-current" /> Commense Assault
            </button>
          </div>
        </motion.div>
      )}

      {/* -----------------------------------------------------------------
          3. ROOM CLEARED OVERLAY SCREEN
          ----------------------------------------------------------------- */}
      {gameState === GameState.ROOM_CLEARED && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-gray-900 border-2 border-green-500 rounded-2xl p-6 text-center shadow-[0_0_40px_rgba(34,197,94,0.25)]"
        >
          <div className="w-12 h-12 bg-green-950/80 border border-green-500 text-green-400 rounded-full flex items-center justify-center mx-auto mb-4">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>

          <h2 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-400 font-mono tracking-wide">
            VICTORY!
          </h2>
          <p className="text-gray-400 text-xs mt-1">
            Room fully sanitized of non-gaseous impurities
          </p>

          {/* Stats Box */}
          <div className="my-6 bg-black/60 p-4 rounded-xl border border-gray-800 text-left space-y-2">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-gray-400">Selected Arena:</span>
              <span className="text-gray-200 font-bold">{selectedRoom?.name}</span>
            </div>
            <div className="flex justify-between text-xs font-mono">
              <span className="text-gray-400">Total Score:</span>
              <span className="text-green-400 font-bold">{score} pts</span>
            </div>
            <div className="flex justify-between text-xs font-mono">
              <span className="text-gray-400">Total Kills:</span>
              <span className="text-red-400 font-bold">{kills} enemies</span>
            </div>
          </div>

          <button
            id="btn-back-to-map"
            onClick={onReturnToMap}
            className="w-full py-3 bg-green-500 hover:bg-green-400 text-black font-extrabold rounded-lg font-mono text-sm uppercase cursor-pointer transition-all shadow-md hover:scale-[1.01]"
          >
            Advance to Dungeon Map
          </button>
        </motion.div>
      )}

      {/* -----------------------------------------------------------------
          4. GAME OVER SCREEN
          ----------------------------------------------------------------- */}
      {gameState === GameState.GAME_OVER && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-gray-900 border-2 border-red-500 rounded-2xl p-6 text-center shadow-[0_0_40px_rgba(239,68,68,0.25)]"
        >
          <div className="w-12 h-12 bg-red-950/80 border border-red-500 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <Skull className="w-6 h-6 animate-bounce" />
          </div>

          <h2 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-orange-400 font-mono tracking-wide uppercase">
            Squeaked Out!
          </h2>
          <p className="text-gray-400 text-xs mt-1">
            FartKnight was overwhelmed by pure physical armor
          </p>

          {/* Stats Box */}
          <div className="my-6 bg-black/60 p-4 rounded-xl border border-gray-800 text-left space-y-2">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-gray-400">Final Score:</span>
              <span className="text-green-400 font-bold">{score} pts</span>
            </div>
            <div className="flex justify-between text-xs font-mono">
              <span className="text-gray-400">Total Kills:</span>
              <span className="text-red-400 font-bold">{kills} enemies</span>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              id="btn-retry-over"
              onClick={onReturnToMap}
              className="flex-1 py-3 bg-red-500 hover:bg-red-400 text-black font-extrabold rounded-lg font-mono text-xs uppercase cursor-pointer transition-all shadow-md"
            >
              <RotateCcw className="w-4 h-4 inline mr-1.5 shrink-0" /> Retry Room
            </button>
            <button
              id="btn-restart-whole"
              onClick={onRestartWholeGame}
              className="px-4 py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 font-mono text-xs rounded-lg uppercase cursor-pointer border border-gray-700 transition-all"
            >
              Main Menu
            </button>
          </div>
        </motion.div>
      )}

      {/* -----------------------------------------------------------------
          5. VICTORY SCREEN (Defeated King Goblet!)
          ----------------------------------------------------------------- */}
      {gameState === GameState.VICTORY && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-lg w-full bg-gray-900 border-2 border-yellow-500 rounded-2xl p-6 md:p-8 text-center shadow-[0_0_50px_rgba(245,158,11,0.3)]"
        >
          <div className="w-16 h-16 bg-yellow-950/80 border border-yellow-500 text-yellow-400 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
            <Sparkles className="w-8 h-8" />
          </div>

          <h2 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-amber-300 to-orange-400 font-mono tracking-widest leading-none">
            KING DETHRONED!
          </h2>
          <p className="text-gray-400 text-xs mt-2 font-mono">
            FartKnight has completely fumigated the castle!
          </p>

          <div className="my-6 bg-black/70 p-5 rounded-xl border border-gray-800 text-left space-y-3">
            <h3 className="text-yellow-400 text-xs font-mono font-bold border-b border-gray-800 pb-1 uppercase tracking-wide">
              Crusade Statistics
            </h3>
            <div className="flex justify-between text-xs font-mono">
              <span className="text-gray-400">Total Gaseous Score:</span>
              <span className="text-green-400 font-bold text-sm">{score} pts</span>
            </div>
            <div className="flex justify-between text-xs font-mono">
              <span className="text-gray-400">Total Swarmers Cleared:</span>
              <span className="text-red-400 font-bold">{kills} enemies</span>
            </div>
            <div className="flex justify-between text-xs font-mono">
              <span className="text-gray-400">Diet status:</span>
              <span className="text-blue-400 font-bold">Royal Gas Certified</span>
            </div>
          </div>

          {/* Winning quote */}
          <p className="text-[11px] text-gray-400 italic font-sans max-w-md mx-auto mb-6">
            &ldquo;From this day forth, the citizens of the realm shall breathe only the purest sulfur-scented atmosphere. Hail the Toxic Knight!&rdquo;
          </p>

          <button
            id="btn-play-again"
            onClick={onRestartWholeGame}
            className="w-full py-3.5 bg-gradient-to-r from-yellow-500 to-amber-500 text-black font-extrabold rounded-lg font-mono text-sm uppercase cursor-pointer hover:from-yellow-400 hover:to-amber-400 transition-all shadow-lg hover:scale-[1.01]"
          >
            Play Again From Start
          </button>
        </motion.div>
      )}

    </div>
  );
};
