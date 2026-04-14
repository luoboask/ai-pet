'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import PetDisplay from './PetDisplay';
import ThoughtBubble from './ThoughtBubble';
import StatusBar from './StatusBar';
import { usePetStore } from '@/stores/pet-store';
import type { TouchZone, TouchGesture } from '@/types/pet';

export default function FloatingPet() {
  const { pet, currentAnimation, thoughtBubble, floatingPosition, setFloatingPosition, touch, attention } = usePetStore();

  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const touchStartTime = useRef(0);
  const tapCount = useRef(0);
  const tapTimer = useRef<NodeJS.Timeout>(undefined);
  const [showStatus, setShowStatus] = useState(false);

  // 初始位置：右下角
  useEffect(() => {
    if (floatingPosition.x === 0 && floatingPosition.y === 0) {
      setFloatingPosition({
        x: window.innerWidth - 160,
        y: window.innerHeight - 200,
      });
    }
  }, [floatingPosition, setFloatingPosition]);

  const detectTouchZone = useCallback((clientY: number): TouchZone => {
    const el = containerRef.current;
    if (!el) return 'body';
    const rect = el.getBoundingClientRect();
    const relativeY = (clientY - rect.top) / rect.height;
    if (relativeY < 0.35) return 'head';
    if (relativeY > 0.75) return 'feet';
    return 'body';
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    touchStartTime.current = Date.now();
    isDragging.current = false;

    const el = containerRef.current;
    if (!el) return;

    dragOffset.current = {
      x: e.clientX - floatingPosition.x,
      y: e.clientY - floatingPosition.y,
    };

    el.setPointerCapture(e.pointerId);
  }, [floatingPosition]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!touchStartTime.current) return;

    const dx = e.clientX - (floatingPosition.x + dragOffset.current.x);
    const dy = e.clientY - (floatingPosition.y + dragOffset.current.y);

    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      isDragging.current = true;
    }

    if (isDragging.current) {
      setFloatingPosition({
        x: Math.max(0, Math.min(window.innerWidth - 140, e.clientX - dragOffset.current.x)),
        y: Math.max(0, Math.min(window.innerHeight - 160, e.clientY - dragOffset.current.y)),
      });
    }
  }, [floatingPosition, setFloatingPosition]);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    const duration = Date.now() - touchStartTime.current;
    touchStartTime.current = 0;

    if (isDragging.current) {
      isDragging.current = false;
      // 拖拽中触发 drag 反应
      const zone = detectTouchZone(e.clientY);
      touch(zone, 'drag');
      return;
    }

    const zone = detectTouchZone(e.clientY);

    // 长按检测
    if (duration > 800) {
      touch(zone, 'long_press');
      tapCount.current = 0;
      return;
    }

    // 连点检测
    tapCount.current += 1;
    if (tapTimer.current) clearTimeout(tapTimer.current);

    tapTimer.current = setTimeout(() => {
      const gesture: TouchGesture = tapCount.current >= 3 ? 'rapid_tap' : tapCount.current === 2 ? 'double_tap' : 'tap';
      touch(zone, gesture);
      tapCount.current = 0;
    }, 300);
  }, [detectTouchZone, touch]);

  if (!pet) return null;

  return (
    <div
      ref={containerRef}
      className="fixed z-50 select-none touch-none"
      style={{ left: floatingPosition.x, top: floatingPosition.y }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <div className="relative">
        <ThoughtBubble text={thoughtBubble} />
        <PetDisplay
          animation={currentAnimation}
          species={pet.species}
          palette={pet.appearance?.palette}
          appearance={pet.appearance}
          size={148}
          stage={pet.stage}
          isSick={pet.isSick}
          careQuality={pet.careQuality}
          mood={pet.mood}
          className="cursor-grab active:cursor-grabbing drop-shadow-lg"
        />
        {/* 需要关注指示器 */}
        {attention && (
          <div className="absolute -top-2 -right-2 animate-bounce">
            <span className="text-lg">{getAttentionEmoji(attention)}</span>
          </div>
        )}
        {/* 状态指示器 */}
        <button
          className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-white/80 backdrop-blur rounded-full px-2 py-0.5 text-xs shadow-sm hover:bg-white transition-colors"
          onClick={(e) => { e.stopPropagation(); setShowStatus(!showStatus); }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {getMoodEmoji(pet.mood)} {pet.name}
        </button>
      </div>

      {/* 悬浮状态面板 */}
      {showStatus && (
        <div
          className="absolute top-full mt-2 left-1/2 -translate-x-1/2 bg-white rounded-xl shadow-lg p-3 w-48"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <StatusBar stats={pet.stats} />
        </div>
      )}
    </div>
  );
}

function getMoodEmoji(mood: string): string {
  const emojis: Record<string, string> = {
    happy: '😊',
    content: '😌',
    hungry: '🍖',
    tired: '😪',
    sad: '😢',
    sick: '🤒',
    excited: '🤩',
    sleepy: '😴',
    curious: '🧐',
  };
  return emojis[mood] ?? '😊';
}

function getAttentionEmoji(attention: string): string {
  const map: Record<string, string> = {
    hungry: '🍖',
    sad: '💔',
    sick: '💊',
    low_energy: '⚡',
    lonely: '💕',
    poop: '💩',
  };
  return map[attention] ?? '❗';
}
