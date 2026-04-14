'use client';

import { useCallback, useEffect, useRef } from 'react';

interface PetMenuProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
  onOpenChat: () => void;
  onOpenSpriteGen: () => void;
}

const MENU_ITEMS = [
  { id: 'explore', icon: '🗺️', label: '探索', angle: 225 },
  { id: 'chat', icon: '💬', label: '聊天', angle: 270 },
  { id: 'games', icon: '🎯', label: '游戏', angle: 315 },
  { id: 'collection', icon: '📦', label: '收藏', angle: 180 },
  { id: 'settings', icon: '🎨', label: '设置', angle: 0 },
];

const RADIUS = 90;

export default function PetMenu({ open, onClose, onNavigate, onOpenChat, onOpenSpriteGen }: PetMenuProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleClick = useCallback((id: string) => {
    onClose();
    switch (id) {
      case 'explore': onNavigate('/explore'); break;
      case 'games': onNavigate('/games'); break;
      case 'collection': onNavigate('/collection'); break;
      case 'chat': onOpenChat(); break;
      case 'settings': onOpenSpriteGen(); break;
    }
  }, [onClose, onNavigate, onOpenChat, onOpenSpriteGen]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 z-30"
      onClick={(e) => { if (e.target === containerRef.current) onClose(); }}
    >
      {MENU_ITEMS.map((item, i) => {
        const rad = (item.angle * Math.PI) / 180;
        const x = Math.cos(rad) * RADIUS;
        const y = Math.sin(rad) * RADIUS;
        return (
          <button
            key={item.id}
            onClick={() => handleClick(item.id)}
            className="absolute flex flex-col items-center gap-1 transition-all duration-300 active:scale-90"
            style={{
              left: `calc(50% + ${x}px - 24px)`,
              top: `calc(50% + ${y}px - 24px)`,
              opacity: open ? 1 : 0,
              transform: open ? 'scale(1)' : 'scale(0.3)',
              transitionDelay: `${i * 40}ms`,
            }}
          >
            <span className="w-12 h-12 bg-white/95 backdrop-blur-sm rounded-full shadow-lg flex items-center justify-center text-xl border border-stone-100 hover:bg-amber-50 hover:border-amber-200 transition-colors">
              {item.icon}
            </span>
            <span className="text-[10px] text-stone-600 font-medium drop-shadow-sm">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
