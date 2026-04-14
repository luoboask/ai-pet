'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { usePetStore } from '@/stores/pet-store';
import PetDisplay from '@/components/pet/PetDisplay';
import ThoughtBubble from '@/components/pet/ThoughtBubble';
import StatusBar from '@/components/pet/StatusBar';
import { SFX, isMuted, setMuted, initMuteState } from '@/lib/audio';
import { requestNotificationPermission, notifyAttention } from '@/lib/notifications';
import type { TouchZone } from '@/types/pet';
import { getRandomReaction } from '@/engine/touch-reactions';
import { getWeather, getWeatherEmoji, getWeatherLabel, getWeatherGradient } from '@/engine/weather-engine';
import { isPetSleeping, getCareCallLabel, getCareCallEmoji } from '@/engine/care-call';

export default function HomePage() {
  const t = useTranslations();
  const router = useRouter();
  const {
    pet, setPet, setLoading, isLoading,
    feedMeal, play, heal, clean, bathe, toggleLight, resolveCareCall,
    currentAnimation, thoughtBubble,
    setAnimation, playAction, showThought, updateStats, syncAction,
    evolutionMessage, departureMessage,
  } = usePetStore();
  const tickRef = useRef<ReturnType<typeof setInterval>>(undefined);

  const [chatInput, setChatInput] = useState('');
  const [chatting, setChatting] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [showInput, setShowInput] = useState(false);
  const [spriteToast, setSpriteToast] = useState('');
  const [poopAnim, setPoopAnim] = useState(false);
  const [radialOpen, setRadialOpen] = useState(false);
  const chattingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const spriteChecked = useRef(false);
  const prevPoopCount = useRef(0);

  // Drag + touch state
  const petRef = useRef<HTMLDivElement>(null);
  const touchStartTime = useRef(0);
  const tapCount = useRef(0);
  const tapTimer = useRef<NodeJS.Timeout>(undefined);
  const isDragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const { floatingPosition, setFloatingPosition } = usePetStore();

  useEffect(() => {
    if (floatingPosition.x === 0 && floatingPosition.y === 0) {
      setFloatingPosition({
        x: (window.innerWidth - 200) / 2,
        y: (window.innerHeight - 200) / 2,
      });
    }
  }, [floatingPosition, setFloatingPosition]);

  // Radial menu auto-close on timeout
  useEffect(() => {
    if (!radialOpen) return;
    const timer = setTimeout(() => setRadialOpen(false), 5000);
    return () => clearTimeout(timer);
  }, [radialOpen]);

  const IDLE_ANIMS = ['idle', 'idle', 'stretch', 'shy', 'wiggle', 'happy_squint', 'nuzzle', 'roll_over', 'purr', 'thinking', 'sniffing', 'peeking', 'bored', 'dreamy'] as const;
  const idleTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!pet) return;
    const scheduleNext = () => {
      idleTimerRef.current = setTimeout(() => {
        const { currentAnimation } = usePetStore.getState();
        if (currentAnimation === 'idle') {
          const pick = IDLE_ANIMS[Math.floor(Math.random() * IDLE_ANIMS.length)];
          if (pick !== 'idle') {
            setAnimation(pick);
          }
        }
        scheduleNext();
      }, 8000 + Math.random() * 7000);
    };
    scheduleNext();
    return () => clearTimeout(idleTimerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!pet]);

  // ─── Load pet ──────────────────────────────────────────────
  useEffect(() => {
    requestNotificationPermission();
    initMuteState();
    setSoundMuted(isMuted());
    async function loadPet() {
      setLoading(true);
      try {
        const res = await fetch('/api/pet?userId=dev-user-001');
        const data = await res.json();
        if (data.pet) {
          setPet(data.pet);
          prevPoopCount.current = data.pet.poopCount ?? 0;
          if (data.attention) usePetStore.setState({ attention: data.attention });
        } else if (data.departed) {
          usePetStore.setState({ departureMessage: `${data.petName} 去远方旅行了...` });
        } else {
          router.push('/adopt');
        }
      } catch { console.error('加载宠物失败'); }
      finally { setLoading(false); }
    }
    loadPet();
  }, [setPet, setLoading, router]);

  // ─── Poll for custom sprite generation ─────────────────────
  useEffect(() => {
    if (!pet || spriteChecked.current) return;
    let stopped = false;
    const poll = async () => {
      for (let i = 0; i < 30 && !stopped; i++) {
        try {
          const res = await fetch(`/api/sprites/status?species=${pet.species}`);
          const data = await res.json();
          if (data.ready && data.custom) {
            spriteChecked.current = true;
            setSpriteToast(`${pet.name} 的专属形象已生成！`);
            setTimeout(() => setSpriteToast(''), 4000);
            return;
          }
        } catch { /* ignore */ }
        await new Promise(r => setTimeout(r, 10000));
      }
    };
    poll();
    return () => { stopped = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pet?.species]);

  // ─── Tick ──────────────────────────────────────────────────
  const tickInFlight = useRef(false);
  useEffect(() => {
    if (!pet) return;
    const doTick = async () => {
      if (tickInFlight.current || chattingRef.current) return;
      tickInFlight.current = true;
      try {
        const res = await fetch('/api/tick', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: 'dev-user-001' }),
        });
        const data = await res.json();
        if (data.departed) {
          usePetStore.setState({ departureMessage: data.departureMessage });
          SFX.departure();
          return;
        }
        if (data.evolved && data.evolutionMessage) {
          usePetStore.setState({ evolutionMessage: data.evolutionMessage });
          SFX.evolution();
        }
        const current = usePetStore.getState().pet;
        if (data.isSick && current && !current.isSick) SFX.sick();
        if (data.action) {
          if (!data.isSick) playAction(`tick_${data.action.action}`);
          if (data.action.thought) showThought(data.action.thought, 4000);
        }
        if (data.stats && current) {
          const newPoopCount = data.poopCount ?? current.poopCount;
          if (newPoopCount > prevPoopCount.current) {
            setPoopAnim(true);
            playAction('poop');
            showThought(
              ['嗯嗯...', '拉完了~', '主人别看...', '舒服了~'][Math.floor(Math.random() * 4)],
              3000,
            );
            SFX.poop();
            setTimeout(() => setPoopAnim(false), 2000);
          }
          prevPoopCount.current = newPoopCount;
          setPet({
            ...current, stats: data.stats, mood: data.mood,
            isSick: data.isSick ?? current.isSick,
            stage: data.stage ?? current.stage,
            careQuality: data.careQuality ?? current.careQuality,
            poopCount: newPoopCount,
            lightsOff: data.lightsOff ?? current.lightsOff,
            careMissCount: data.careMissCount ?? current.careMissCount,
            activeCareCall: data.activeCareCall ?? null,
          });
        }
        const prevAttention = usePetStore.getState().attention;
        if (data.attention !== undefined) {
          if (data.attention && data.attention !== prevAttention) {
            SFX.notify();
            notifyAttention(data.attention);
          }
          usePetStore.setState({ attention: data.attention });
        }
      } catch { /* silent */ }
      tickInFlight.current = false;
    };
    tickRef.current = setInterval(doTick, 60_000);
    return () => clearInterval(tickRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!pet]);

  // ─── Chat (SSE) ────────────────────────────────────────────
  const sendChat = useCallback(async (text: string) => {
    if (!text.trim() || chatting) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setChatInput('');
    setChatting(true);
    chattingRef.current = true;
    showThought('...', 120000);
    setAnimation('idle');
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 'dev-user-001', message: text.trim() }),
        signal: controller.signal,
      });
      const contentType = res.headers.get('content-type') || '';
      const isSSE = contentType.includes('text/event-stream');
      if (!res.ok || !res.body || !isSSE) {
        try {
          const data = await res.json();
          if (data.reply) {
            setAnimation(data.action || 'idle');
            showThought(data.reply, 8000);
            if (data.stats) {
              const c = usePetStore.getState().pet;
              if (c) setPet({ ...c, stats: data.stats, mood: data.mood });
            }
            setTimeout(() => setAnimation('idle'), 6000);
          } else showThought('*歪歪头*', 3000);
        } catch { showThought('*打了个哈欠*', 3000); }
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = '';
      let sseBuffer = '';
      let gotDone = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done || controller.signal.aborted) break;
        sseBuffer += decoder.decode(value, { stream: true });
        const lines = sseBuffer.split('\n');
        sseBuffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const evt = JSON.parse(line.slice(6));
            if (evt.type === 'action') setAnimation(evt.action || 'idle');
            else if (evt.type === 'text') { accumulated += evt.content; showThought(accumulated, 120000); }
            else if (evt.type === 'done') {
              gotDone = true;
              if (evt.stats) { const c = usePetStore.getState().pet; if (c) setPet({ ...c, stats: evt.stats, mood: evt.mood }); }
              showThought(accumulated || '*歪歪头*', 8000);
              setTimeout(() => setAnimation('idle'), 6000);
            } else if (evt.type === 'error') { gotDone = true; showThought('*打了个哈欠*', 3000); setAnimation('sad'); }
          } catch { /* skip */ }
        }
      }
      if (!gotDone && !controller.signal.aborted) {
        showThought(accumulated || '*歪歪头*', accumulated ? 8000 : 3000);
        setTimeout(() => setAnimation('idle'), 3000);
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') { showThought('*打了个哈欠*', 3000); setAnimation('sad'); }
    } finally {
      if (!controller.signal.aborted) { setChatting(false); chattingRef.current = false; }
    }
  }, [chatting, setPet, setAnimation, showThought]);

  useEffect(() => { return () => { abortRef.current?.abort(); }; }, []);
  useEffect(() => { if (showInput) inputRef.current?.focus(); }, [showInput]);

  // ─── Drag + touch handling ──────────────────────────────────
  const detectZone = useCallback((clientY: number): TouchZone => {
    const el = petRef.current;
    if (!el) return 'body';
    const rect = el.getBoundingClientRect();
    const rel = (clientY - rect.top) / rect.height;
    if (rel < 0.35) return 'head';
    if (rel > 0.75) return 'feet';
    return 'body';
  }, []);

  const handlePetPointerDown = useCallback((e: React.PointerEvent) => {
    touchStartTime.current = Date.now();
    isDragging.current = false;
    dragOffset.current = {
      x: e.clientX - floatingPosition.x,
      y: e.clientY - floatingPosition.y,
    };
    petRef.current?.setPointerCapture(e.pointerId);
  }, [floatingPosition]);

  const handlePetPointerMove = useCallback((e: React.PointerEvent) => {
    if (!touchStartTime.current) return;
    const dx = e.clientX - (floatingPosition.x + dragOffset.current.x);
    const dy = e.clientY - (floatingPosition.y + dragOffset.current.y);
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) isDragging.current = true;
    if (isDragging.current) {
      setFloatingPosition({
        x: Math.max(0, Math.min(window.innerWidth - 200, e.clientX - dragOffset.current.x)),
        y: Math.max(40, Math.min(window.innerHeight - 240, e.clientY - dragOffset.current.y)),
      });
    }
  }, [floatingPosition, setFloatingPosition]);

  const handlePetPointerUp = useCallback((e: React.PointerEvent) => {
    const duration = Date.now() - touchStartTime.current;
    touchStartTime.current = 0;

    if (isDragging.current) {
      isDragging.current = false;
      const zone = detectZone(e.clientY);
      const reaction = getRandomReaction(zone, 'drag', pet?.mood ?? 'content');
      updateStats(reaction.statsEffect);
      playAction(reaction.animation);
      showThought(reaction.thought);
      syncAction('touch', reaction.statsEffect);
      return;
    }

    // Long press → radial menu
    if (duration > 500) {
      setRadialOpen(prev => !prev);
      return;
    }

    const zone = detectZone(e.clientY);

    tapCount.current += 1;
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => {
      const count = tapCount.current;
      tapCount.current = 0;

      // Single tap → radial menu toggle
      if (count === 1) {
        setRadialOpen(prev => !prev);
        SFX.tap();
        return;
      }

      let gesture: 'rapid_tap' | 'double_tap' | 'tap' = 'tap';
      if (count >= 3) gesture = 'rapid_tap';
      else if (count === 2) gesture = 'double_tap';
      const reaction = getRandomReaction(zone, gesture, pet?.mood ?? 'content');
      updateStats(reaction.statsEffect);
      playAction(reaction.animation);
      showThought(reaction.thought);
      syncAction('touch', reaction.statsEffect);
      SFX.tap();
    }, 300);
  }, [pet?.mood, detectZone, updateStats, playAction, showThought, syncAction]);

  // ─── Derived values ────────────────────────────────────────
  const petAge = pet ? Math.floor((Date.now() - new Date(pet.bornAt).getTime()) / 86400000) : 0;
  const hour = new Date().getHours();
  const weather = getWeather();
  const bgGradient = getWeatherGradient(weather, hour);
  const sleeping = pet ? isPetSleeping(pet.stage) : false;

  // ─── Care call helpers ─────────────────────────────────────
  const handleCareCallResponse = useCallback(() => {
    if (!pet?.activeCareCall) return;
    const callType = pet.activeCareCall.type;
    resolveCareCall();
    if (callType === 'hungry') feedMeal();
    else if (callType === 'sick') heal();
    else if (callType === 'poop') clean();
    else if (callType === 'dirty') bathe();
    else if (callType === 'sad') play();
    else if (callType === 'low_energy') toggleLight();
    else if (callType === 'lonely') { setShowInput(true); showThought('跟我说说话嘛~', 3000); }
  }, [pet?.activeCareCall, resolveCareCall, feedMeal, heal, clean, bathe, play, toggleLight, showThought]);

  // ─── Radial menu actions ────────────────────────────────────
  const radialActions = [
    { icon: '🍖', label: '喂食', action: () => { setRadialOpen(false); feedMeal(); } },
    { icon: '🛁', label: '洗澡', action: () => { setRadialOpen(false); bathe(); } },
    { icon: '🎾', label: '玩耍', action: () => { setRadialOpen(false); play(); } },
    { icon: '💬', label: '聊天', action: () => { setRadialOpen(false); setShowInput(prev => !prev); } },
    { icon: '🧹', label: '清理', action: () => { setRadialOpen(false); clean(); } },
    { icon: '💡', label: pet?.lightsOff ? '开灯' : '关灯', action: () => { setRadialOpen(false); toggleLight(); } },
  ];

  // ─── Departure ─────────────────────────────────────────────
  if (departureMessage) {
    return (
      <div className="h-dvh flex items-center justify-center bg-gradient-to-b from-stone-200 to-stone-300">
        <div className="bg-white rounded-2xl p-8 mx-4 text-center shadow-xl max-w-sm">
          <div className="text-5xl mb-4">🌅</div>
          <p className="text-stone-700 font-medium mb-2">{departureMessage}</p>
          <p className="text-stone-400 text-sm mb-6">也许有一天还会回来的...</p>
          <button
            onClick={() => { usePetStore.setState({ departureMessage: null, pet: null }); router.push('/adopt'); }}
            className="bg-amber-500 hover:bg-amber-600 text-white rounded-full px-6 py-2 text-sm font-medium transition-colors"
          >
            遇见新的伙伴
          </button>
        </div>
      </div>
    );
  }

  // ─── Loading ───────────────────────────────────────────────
  if (isLoading || !pet) {
    return (
      <div className="h-dvh flex items-center justify-center bg-stone-100">
        <p className="text-stone-500 animate-pulse">{t('common.loading')}</p>
      </div>
    );
  }

  const stageLabel = pet.stage === 'BABY' ? '幼年' : pet.stage === 'CHILD' ? '少年' : pet.stage === 'TEEN' ? '青年' : '成年';
  const isNight = hour >= 21 || hour < 6;

  return (
    <div className={`h-dvh flex flex-col overflow-hidden bg-gradient-to-b ${bgGradient} transition-colors duration-1000 select-none`}>

      {/* ── Evolution overlay ────────────────────────────────── */}
      {evolutionMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-[fade-in_0.3s_ease-out]">
          <div className="bg-white rounded-2xl p-6 mx-4 text-center shadow-xl max-w-sm">
            <div className="text-5xl mb-3">✨</div>
            <p className="text-stone-700 font-medium mb-4">{evolutionMessage}</p>
            <button
              onClick={() => usePetStore.setState({ evolutionMessage: null })}
              className="bg-amber-500 hover:bg-amber-600 text-white rounded-full px-6 py-2 text-sm font-medium transition-colors"
            >
              太棒了！
            </button>
          </div>
        </div>
      )}

      {/* ── Night overlay ────────────────────────────────────── */}
      {isNight && (
        <div className={`fixed inset-0 pointer-events-none z-10 transition-all duration-500 ${pet.lightsOff ? 'bg-indigo-950/40' : 'bg-indigo-950/15'}`}>
          <div className="absolute top-8 right-8 text-xl opacity-60">🌙</div>
          <div className="absolute top-16 right-20 text-xs opacity-30">✦</div>
          <div className="absolute top-12 left-16 text-xs opacity-20">✧</div>
          {pet.lightsOff && <div className="absolute top-20 left-1/2 -translate-x-1/2 text-xs text-indigo-200 opacity-60">💤 灯已关 · 安静休息中</div>}
        </div>
      )}

      {/* ── Weather particles overlay ─────────────────────────── */}
      {weather === 'rainy' && !isNight && (
        <div className="fixed inset-0 pointer-events-none z-[5] overflow-hidden">
          {Array.from({ length: 40 }).map((_, i) => (
            <span
              key={i}
              className="absolute text-blue-300/40 animate-[rain_1s_linear_infinite]"
              style={{
                left: `${(i * 2.5) % 100}%`,
                top: `-${5 + (i * 7) % 20}%`,
                animationDelay: `${(i * 50) % 1000}ms`,
                fontSize: '10px',
              }}
            >
              |
            </span>
          ))}
        </div>
      )}
      {weather === 'snowy' && !isNight && (
        <div className="fixed inset-0 pointer-events-none z-[5] overflow-hidden">
          {Array.from({ length: 25 }).map((_, i) => (
            <span
              key={i}
              className="absolute animate-[snow_4s_linear_infinite]"
              style={{
                left: `${(i * 4) % 100}%`,
                top: `-${5 + (i * 3) % 15}%`,
                animationDelay: `${(i * 160) % 4000}ms`,
                fontSize: '10px',
                opacity: 0.4 + (i % 3) * 0.15,
              }}
            >
              ❄
            </span>
          ))}
        </div>
      )}
      {weather === 'windy' && !isNight && (
        <div className="fixed inset-0 pointer-events-none z-[5] overflow-hidden">
          {Array.from({ length: 8 }).map((_, i) => (
            <span
              key={i}
              className="absolute animate-[wind_3s_ease-in-out_infinite]"
              style={{
                left: `-10%`,
                top: `${20 + (i * 10) % 70}%`,
                animationDelay: `${i * 400}ms`,
                fontSize: '14px',
                opacity: 0.3,
              }}
            >
              🍃
            </span>
          ))}
        </div>
      )}

      {/* ── Sprite generation toast ──────────────────────────── */}
      {spriteToast && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-50 animate-[fade-in_0.3s_ease-out]">
          <div className="bg-emerald-50/90 border border-emerald-200 rounded-full px-4 py-2 shadow-lg flex items-center gap-2">
            <span className="text-lg">🎨</span>
            <span className="text-emerald-700 text-xs font-medium">{spriteToast}</span>
          </div>
        </div>
      )}

      {/* ── Sick indicator ────────────────────────────────────── */}
      {pet.isSick && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-40 animate-[fade-in_0.3s_ease-out]">
          <div className="bg-red-50/80 border border-red-200 rounded-full px-3 py-1.5 shadow-sm">
            <span className="text-red-600 text-xs">🤒 {pet.name} 不舒服...</span>
          </div>
        </div>
      )}

      {/* ═══════════════ TOP STATUS BAR ═══════════════════════ */}
      <div className="flex items-center justify-between px-4 pt-3 pb-1 z-20">
        <button
          onClick={() => { const next = !soundMuted; setSoundMuted(next); setMuted(next); }}
          className="text-lg opacity-40 hover:opacity-80 transition-opacity w-8"
        >
          {soundMuted ? '🔇' : '🔊'}
        </button>
        <div className="text-center">
          <h1 className="text-sm font-bold text-stone-700">{pet.name}</h1>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-stone-400" title={getWeatherLabel(weather)}>{getWeatherEmoji(weather)}</span>
          <span className="text-[10px] text-stone-400">{petAge}天</span>
          <span className="text-[10px] bg-amber-100/80 text-amber-700 px-1.5 py-0.5 rounded-full">{stageLabel}</span>
        </div>
      </div>

      {/* ═══════════════ STAT HEARTS (3 only) ═════════════════ */}
      <div className="flex justify-center z-20 py-1">
        <StatusBar stats={pet.stats} />
      </div>

      {/* ═══════════════ FLOATING PET ═════════════════════════ */}
      <div className="flex-1 relative z-20">
        <div
          ref={petRef}
          className="absolute select-none touch-none cursor-grab active:cursor-grabbing"
          style={{ left: floatingPosition.x, top: floatingPosition.y }}
          onPointerDown={handlePetPointerDown}
          onPointerMove={handlePetPointerMove}
          onPointerUp={handlePetPointerUp}
        >
          <div className="relative">
            {/* Thought bubble */}
            <ThoughtBubble text={thoughtBubble} />

            {/* Pet */}
            <div className={sleeping ? 'opacity-80' : ''}>
              <PetDisplay
                animation={sleeping ? 'sleep' : currentAnimation}
                species={pet.species}
                palette={pet.appearance?.palette}
                appearance={pet.appearance}
                size={200}
                stage={pet.stage}
                isSick={pet.isSick}
                careQuality={pet.careQuality}
                mood={pet.mood}
                className="drop-shadow-xl"
              />
            </div>

            {/* ── Visual state: sleeping ZZZ ──────────────────── */}
            {sleeping && (
              <div className="absolute -top-2 right-0 pointer-events-none">
                {[0, 1, 2].map(i => (
                  <span
                    key={i}
                    className="absolute text-indigo-300 font-bold animate-[zzz-float_2s_ease-out_infinite]"
                    style={{
                      right: `${i * 10}px`,
                      top: `${-i * 8}px`,
                      fontSize: `${10 + i * 3}px`,
                      animationDelay: `${i * 600}ms`,
                    }}
                  >
                    Z
                  </span>
                ))}
              </div>
            )}

            {/* ── Visual state: hungry droop ──────────────────── */}
            {pet.stats.hunger > 70 && !sleeping && (
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 pointer-events-none animate-[hunger-droop_2s_ease-in-out_infinite]">
                <span className="text-lg opacity-60">🍖</span>
              </div>
            )}

            {/* ── Visual state: dirty flies ──────────────────── */}
            {(pet.stats.cleanliness ?? 80) < 30 && !sleeping && (
              <div className="absolute -top-3 -right-3 pointer-events-none">
                {[0, 1].map(i => (
                  <span
                    key={i}
                    className="absolute animate-[fly-buzz_0.8s_ease-in-out_infinite]"
                    style={{
                      top: `${i * 12}px`,
                      left: `${i * 8}px`,
                      animationDelay: `${i * 300}ms`,
                      fontSize: '11px',
                    }}
                  >
                    🪰
                  </span>
                ))}
              </div>
            )}

            {/* ── Care Call bubble (pet requesting help) ──────── */}
            {pet.activeCareCall && !sleeping && (
              <button
                className="absolute -top-12 left-1/2 -translate-x-1/2 z-20 animate-[care-call-pulse_2s_ease-in-out_infinite]"
                onClick={(e) => { e.stopPropagation(); handleCareCallResponse(); }}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <div className="bg-white/95 rounded-2xl px-3 py-1.5 shadow-lg flex items-center gap-1.5 animate-[care-call-bounce_1.5s_ease-in-out_infinite]">
                  <span className="text-lg">{getCareCallEmoji(pet.activeCareCall.type as import('@/types/pet').AttentionType)}</span>
                  <span className="text-xs text-stone-600 whitespace-nowrap">{getCareCallLabel(pet.activeCareCall.type as import('@/types/pet').AttentionType)}</span>
                </div>
              </button>
            )}

            {/* ── Radial menu (replaces action bar) ───────────── */}
            {radialOpen && !sleeping && (
              <>
                {/* Backdrop to close on tap outside */}
                <div
                  className="fixed inset-0 z-25"
                  onClick={() => setRadialOpen(false)}
                  onPointerDown={(e) => e.stopPropagation()}
                />
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30">
                  {radialActions.map((item, i) => {
                    const angle = (i / radialActions.length) * 2 * Math.PI - Math.PI / 2;
                    const r = 100;
                    const x = Math.cos(angle) * r;
                    const y = Math.sin(angle) * r;
                    return (
                      <button
                        key={i}
                        className="absolute flex flex-col items-center gap-0.5 animate-[radial-in_0.2s_ease-out_both]"
                        style={{
                          left: `${x}px`,
                          top: `${y}px`,
                          transform: 'translate(-50%, -50%)',
                          animationDelay: `${i * 40}ms`,
                        }}
                        onClick={(e) => { e.stopPropagation(); item.action(); }}
                        onPointerDown={(e) => e.stopPropagation()}
                      >
                        <span className="bg-white/90 backdrop-blur shadow-lg rounded-full w-12 h-12 flex items-center justify-center text-xl active:scale-90 transition-transform">
                          {item.icon}
                        </span>
                        <span className="text-[9px] text-stone-600 font-medium">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* Poop near pet */}
            {pet.poopCount > 0 && (
              <button
                className="absolute -bottom-1 -right-2 z-10 group"
                onClick={(e) => { e.stopPropagation(); clean(); }}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <span className="flex gap-0.5 group-active:scale-75 transition-transform">
                  {Array.from({ length: Math.min(pet.poopCount, 4) }).map((_, i) => (
                    <span
                      key={i}
                      className={`text-sm ${poopAnim && i === Math.min(pet.poopCount, 4) - 1 ? 'animate-[poop-appear_0.4s_ease-out]' : ''}`}
                      style={{ transform: `rotate(${(i * 20) % 30 - 10}deg)` }}
                    >
                      💩
                    </span>
                  ))}
                </span>
                {pet.poopCount >= 3 && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-[8px] text-stone-400 animate-[stink_1.5s_ease-in-out_infinite]">
                    ～～～
                  </span>
                )}
              </button>
            )}

            {/* Mood label under pet */}
            <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap">
              <span className="text-[10px] text-stone-400/80">
                {sleeping ? '😴 睡觉中' : getMoodLabel(pet.mood)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════ BOTTOM — chat only ═══════════════════ */}
      <div className="z-30 pb-safe">
        {showInput && (
          <div className="max-w-md mx-auto px-4 pb-2 animate-[fade-in_0.2s_ease-out]">
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') sendChat(chatInput); }}
                placeholder={`对 ${pet.name} 说…`}
                className="flex-1 bg-white/80 backdrop-blur rounded-full px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-amber-200 focus:bg-white transition-all placeholder:text-stone-300"
                disabled={chatting}
              />
              <button
                onClick={() => sendChat(chatInput)}
                disabled={chatting || !chatInput.trim()}
                className="bg-amber-400 hover:bg-amber-500 disabled:bg-stone-200 text-white rounded-full w-10 h-10 flex items-center justify-center text-sm transition-colors active:scale-95"
              >
                {chatting ? '·' : '↑'}
              </button>
            </div>
          </div>
        )}

        {/* Mini nav row */}
        <div className="flex justify-center gap-6 py-2 px-4">
          <NavDot icon="🗺️" label="探索" onClick={() => {
            if (sleeping) { showThought('zzZ...在睡觉呢...', 3000); return; }
            if (pet.stats.energy < 20) { showThought('太累了，没力气探索...', 3000); SFX.sad(); return; }
            router.push('/explore');
          }} />
          <NavDot icon="🎯" label="游戏" onClick={() => {
            if (sleeping) { showThought('zzZ...在睡觉呢...', 3000); return; }
            if (pet.stats.energy < 15) { showThought('太累了，玩不动了...', 3000); SFX.sad(); return; }
            router.push('/games');
          }} />
          <NavDot icon="📦" label="收藏" onClick={() => router.push('/collection')} />
        </div>
      </div>
    </div>
  );
}

function NavDot({ icon, label, onClick }: {
  icon: string; label: string; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-0.5 active:scale-90 transition-all opacity-50 hover:opacity-80"
    >
      <span className="text-lg">{icon}</span>
      <span className="text-[9px] text-stone-500">{label}</span>
    </button>
  );
}

function getMoodLabel(mood: string): string {
  const labels: Record<string, string> = {
    happy: '😊 开心', content: '😌 满足', hungry: '🍖 饿了',
    tired: '😪 累了', sad: '😢 难过', sick: '🤒 不舒服',
    excited: '🤩 兴奋', sleepy: '😴 困了', curious: '🧐 好奇',
  };
  return labels[mood] ?? '😊 开心';
}
