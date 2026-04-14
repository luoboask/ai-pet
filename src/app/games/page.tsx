'use client';

import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { usePetStore } from '@/stores/pet-store';
import PetDisplay from '@/components/pet/PetDisplay';
import { SFX } from '@/lib/audio';
import type { Pet } from '@/types/pet';

type GameType = 'paw_guess' | 'food_catch' | null;

const ENERGY_COST = 15;
const MAX_DAILY_GAMES = 5;

function getDailyPlays(): number {
  const today = new Date().toDateString();
  const stored = localStorage.getItem('game_plays');
  if (stored) {
    try {
      const data = JSON.parse(stored);
      if (data.date === today) return data.count;
    } catch { /* reset */ }
  }
  return 0;
}

function recordPlay() {
  const today = new Date().toDateString();
  const current = getDailyPlays();
  localStorage.setItem('game_plays', JSON.stringify({ date: today, count: current + 1 }));
}

export default function GamesPage() {
  const router = useRouter();
  const { pet, updateStats, syncAction } = usePetStore();
  const [activeGame, setActiveGame] = useState<GameType>(null);
  const [dailyPlays, setDailyPlays] = useState(0);

  useEffect(() => { setDailyPlays(getDailyPlays()); }, [activeGame]);

  if (!pet) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-100">
        <p className="text-stone-500">请先领养宠物</p>
      </div>
    );
  }

  const remaining = MAX_DAILY_GAMES - dailyPlays;
  const canPlay = remaining > 0 && pet.stats.energy >= ENERGY_COST;

  const startGame = (type: GameType) => {
    if (remaining <= 0) { SFX.sad(); return; }
    if (pet.stats.energy < ENERGY_COST) { SFX.sad(); return; }
    updateStats({ energy: -ENERGY_COST });
    syncAction('play', { energy: -ENERGY_COST });
    recordPlay();
    setDailyPlays(d => d + 1);
    setActiveGame(type);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 to-stone-100">
      <div className="sticky top-0 bg-white/80 backdrop-blur z-10 border-b border-stone-200">
        <div className="max-w-md mx-auto flex items-center justify-between px-4 py-3">
          <button onClick={() => activeGame ? setActiveGame(null) : router.push('/home')} className="text-stone-500 text-sm">
            ← {activeGame ? '返回' : '首页'}
          </button>
          <h1 className="text-sm font-bold text-stone-700">小游戏</h1>
          <div className="flex items-center gap-2 text-xs text-stone-400">
            <span>⚡{Math.round(pet.stats.energy)}</span>
            <span>·</span>
            <span>{remaining}/{MAX_DAILY_GAMES}次</span>
          </div>
        </div>
      </div>

      <div className="max-w-md mx-auto p-4">
        {!activeGame && (
          <div className="space-y-4">
            <div className="text-center py-4">
              <PetDisplay animation="happy" species={pet.species} palette={pet.appearance?.palette} size={120} stage={pet.stage} />
            </div>

            {!canPlay && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center text-sm text-amber-700">
                {remaining <= 0 ? '今天已经玩够了，明天再来吧～' : `体力不足（需要 ${ENERGY_COST}⚡），先休息一下吧`}
              </div>
            )}

            <button
              onClick={() => startGame('paw_guess')}
              disabled={!canPlay}
              className="w-full bg-white rounded-2xl shadow-sm p-5 text-left hover:shadow-md transition-shadow active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
            >
              <div className="flex items-center gap-4">
                <span className="text-3xl">🐾</span>
                <div className="flex-1">
                  <h3 className="font-bold text-stone-700">猜猜猫爪</h3>
                  <p className="text-xs text-stone-400 mt-1">猜猜小零食藏在哪只爪子里</p>
                </div>
                <span className="text-xs text-stone-400">-{ENERGY_COST}⚡</span>
              </div>
            </button>

            <button
              onClick={() => startGame('food_catch')}
              disabled={!canPlay}
              className="w-full bg-white rounded-2xl shadow-sm p-5 text-left hover:shadow-md transition-shadow active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
            >
              <div className="flex items-center gap-4">
                <span className="text-3xl">🍣</span>
                <div className="flex-1">
                  <h3 className="font-bold text-stone-700">接住食物</h3>
                  <p className="text-xs text-stone-400 mt-1">快速点击接住掉落的食物</p>
                </div>
                <span className="text-xs text-stone-400">-{ENERGY_COST}⚡</span>
              </div>
            </button>
          </div>
        )}

        {activeGame === 'paw_guess' && <PawGuessGame pet={pet} onBack={() => setActiveGame(null)} />}
        {activeGame === 'food_catch' && <FoodCatchGame pet={pet} onBack={() => setActiveGame(null)} />}
      </div>
    </div>
  );
}

function PawGuessGame({ pet, onBack }: { pet: Pet; onBack: () => void }) {
  const { syncAction, updateStats } = usePetStore();
  const [phase, setPhase] = useState<'ready' | 'hiding' | 'guess' | 'result'>('ready');
  const [answer, setAnswer] = useState<'left' | 'right'>('left');
  const [guess, setGuess] = useState<'left' | 'right' | null>(null);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(0);
  const maxRounds = 5;

  const startRound = useCallback(() => {
    setPhase('hiding');
    setGuess(null);
    setAnswer(Math.random() < 0.5 ? 'left' : 'right');
    setTimeout(() => setPhase('guess'), 800);
  }, []);

  const scoreRef = useRef(0);
  scoreRef.current = score;

  const handleGuess = useCallback((choice: 'left' | 'right') => {
    setGuess(choice);
    setPhase('result');
    const won = choice === answer;
    if (won) {
      setScore(s => s + 1);
      SFX.gameWin();
    } else {
      SFX.gameLose();
    }

    setTimeout(() => {
      const nextRound = round + 1;
      if (nextRound >= maxRounds) {
        setRound(nextRound);
        const finalScore = scoreRef.current + (won ? 1 : 0);
        const effect = { happiness: finalScore * 3, experience: finalScore * 2 };
        updateStats(effect);
        syncAction('play', effect);
      } else {
        setRound(nextRound);
        startRound();
      }
    }, 1200);
  }, [answer, round, updateStats, syncAction, startRound]);

  const isFinished = round >= maxRounds;

  return (
    <div className="text-center space-y-6">
      <div className="py-4">
        <PetDisplay
          animation={phase === 'result' && guess === answer ? 'happy' : phase === 'result' ? 'sad' : 'idle'}
          species={pet.species}
          palette={pet.appearance?.palette}
          size={120}
          stage={pet.stage}
        />
      </div>

      <div className="text-sm text-stone-500">
        第 {Math.min(round + 1, maxRounds)}/{maxRounds} 轮 · 得分: {score}
      </div>

      {phase === 'ready' && (
        <button onClick={startRound} className="bg-amber-400 hover:bg-amber-500 text-white rounded-full px-8 py-3 font-medium transition-colors">
          开始！
        </button>
      )}

      {phase === 'hiding' && (
        <p className="text-stone-600 animate-pulse">藏好了...</p>
      )}

      {phase === 'guess' && (
        <div className="flex justify-center gap-8">
          <button
            onClick={() => handleGuess('left')}
            className="bg-white rounded-2xl shadow-md p-6 hover:shadow-lg transition-shadow active:scale-95"
          >
            <span className="text-4xl">🤛</span>
            <p className="text-xs text-stone-500 mt-2">左爪</p>
          </button>
          <button
            onClick={() => handleGuess('right')}
            className="bg-white rounded-2xl shadow-md p-6 hover:shadow-lg transition-shadow active:scale-95"
          >
            <span className="text-4xl">🤜</span>
            <p className="text-xs text-stone-500 mt-2">右爪</p>
          </button>
        </div>
      )}

      {phase === 'result' && !isFinished && (
        <p className={`text-lg font-bold ${guess === answer ? 'text-green-500' : 'text-red-400'}`}>
          {guess === answer ? '猜对了！' : `在${answer === 'left' ? '左' : '右'}爪哦～`}
        </p>
      )}

      {isFinished && (
        <div className="bg-white rounded-2xl shadow-sm p-6 space-y-3">
          <p className="text-lg font-bold text-stone-700">游戏结束！</p>
          <p className="text-3xl">{score >= 4 ? '🎉' : score >= 2 ? '😊' : '😅'}</p>
          <p className="text-sm text-stone-500">{score}/{maxRounds} 分 · 快乐 +{score * 3} · 经验 +{score * 2}</p>
          <div className="flex gap-3 justify-center mt-4">
            <button onClick={onBack} className="border border-stone-200 rounded-full px-5 py-2 text-sm text-stone-600">返回</button>
            <button
              onClick={() => { setScore(0); setRound(0); setPhase('ready'); }}
              className="bg-amber-400 hover:bg-amber-500 text-white rounded-full px-5 py-2 text-sm font-medium"
            >
              再来一局
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface FallingItem {
  id: number;
  x: number;
  y: number;
  emoji: string;
  speed: number;
  isGood: boolean;
}

function FoodCatchGame({ pet, onBack }: { pet: Pet; onBack: () => void }) {
  const { syncAction, updateStats } = usePetStore();
  const [playing, setPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [items, setItems] = useState<FallingItem[]>([]);
  const [finished, setFinished] = useState(false);
  const nextId = useRef(0);
  const areaRef = useRef<HTMLDivElement>(null);

  const GOOD_FOODS = ['🍣', '🍙', '🍖', '🍰', '🍡', '🍓'];
  const BAD_ITEMS = ['💀', '🪨'];

  useEffect(() => {
    if (!playing || finished) return;

    const spawnInterval = setInterval(() => {
      const isGood = Math.random() > 0.2;
      const pool = isGood ? GOOD_FOODS : BAD_ITEMS;
      setItems(prev => [...prev, {
        id: nextId.current++,
        x: 10 + Math.random() * 80,
        y: -5,
        emoji: pool[Math.floor(Math.random() * pool.length)],
        speed: 1.5 + Math.random() * 2,
        isGood,
      }]);
    }, 600);

    const moveInterval = setInterval(() => {
      setItems(prev => prev
        .map(item => ({ ...item, y: item.y + item.speed }))
        .filter(item => item.y < 105)
      );
    }, 50);

    const timer = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          setPlaying(false);
          setFinished(true);
          clearInterval(spawnInterval);
          clearInterval(moveInterval);
          clearInterval(timer);
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => {
      clearInterval(spawnInterval);
      clearInterval(moveInterval);
      clearInterval(timer);
    };
  }, [playing, finished]);

  useEffect(() => {
    if (finished) {
      const s = scoreRef.current;
      const effect = { happiness: Math.min(20, s * 2), experience: Math.min(15, s) };
      updateStats(effect);
      syncAction('play', effect);
      if (s > 5) SFX.gameWin();
      else SFX.gameLose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  const handleCatch = useCallback((item: FallingItem) => {
    setItems(prev => prev.filter(i => i.id !== item.id));
    if (item.isGood) {
      setScore(s => { const n = s + 1; scoreRef.current = n; return n; });
      SFX.tap();
    } else {
      setScore(s => { const n = Math.max(0, s - 2); scoreRef.current = n; return n; });
      SFX.sad();
    }
  }, []);

  return (
    <div className="text-center space-y-4">
      {!playing && !finished && (
        <>
          <div className="py-4">
            <PetDisplay animation="idle" species={pet.species} palette={pet.appearance?.palette} size={120} stage={pet.stage} />
          </div>
          <p className="text-sm text-stone-500">15秒内尽可能多地接住食物！</p>
          <p className="text-xs text-stone-400">点击食物接住，避开坏东西</p>
          <button
            onClick={() => { setPlaying(true); setScore(0); scoreRef.current = 0; setTimeLeft(15); setItems([]); setFinished(false); }}
            className="bg-amber-400 hover:bg-amber-500 text-white rounded-full px-8 py-3 font-medium"
          >
            开始！
          </button>
        </>
      )}

      {playing && (
        <>
          <div className="flex justify-between text-sm text-stone-600 px-2">
            <span>得分: {score}</span>
            <span>时间: {timeLeft}s</span>
          </div>
          <div
            ref={areaRef}
            className="relative bg-white/50 rounded-2xl overflow-hidden mx-auto"
            style={{ width: '100%', height: 360 }}
          >
            {items.map(item => (
              <button
                key={item.id}
                onClick={() => handleCatch(item)}
                className="absolute text-2xl active:scale-125 transition-transform cursor-pointer select-none"
                style={{ left: `${item.x}%`, top: `${item.y}%`, transform: 'translate(-50%, -50%)' }}
              >
                {item.emoji}
              </button>
            ))}
          </div>
        </>
      )}

      {finished && (
        <div className="bg-white rounded-2xl shadow-sm p-6 space-y-3">
          <PetDisplay
            animation={score > 5 ? 'happy' : 'idle'}
            species={pet.species}
            palette={pet.appearance?.palette}
            size={100}
            stage={pet.stage}
          />
          <p className="text-lg font-bold text-stone-700">游戏结束！</p>
          <p className="text-3xl">{score > 8 ? '🎉' : score > 4 ? '😊' : '😅'}</p>
          <p className="text-sm text-stone-500">
            接住 {score} 个 · 快乐 +{Math.min(20, score * 2)} · 经验 +{Math.min(15, score)}
          </p>
          <div className="flex gap-3 justify-center mt-4">
            <button onClick={onBack} className="border border-stone-200 rounded-full px-5 py-2 text-sm text-stone-600">返回</button>
            <button
              onClick={() => { setPlaying(true); setScore(0); scoreRef.current = 0; setTimeLeft(15); setItems([]); setFinished(false); }}
              className="bg-amber-400 hover:bg-amber-500 text-white rounded-full px-5 py-2 text-sm font-medium"
            >
              再来一局
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
