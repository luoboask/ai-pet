'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import PetSVG from '@/components/pet/PetSVG';
import { SpriteAnimator } from '@/lib/sprites';
import { getAdoptSpriteConfig } from '@/assets/sprites/adopt-sprites';
import type { PetSpecies, PetAppearanceConfig, AnimationName } from '@/types/pet';

interface PetCandidate {
  templateId?: string;
  species: string;
  speciesName?: string;
  appearance: PetAppearanceConfig;
  personality: { traits: string[]; description: string; speechStyle: string };
  adoptionScene: { scene: string; backstory: string; firstMemory: string };
}

type AdoptStep = 'start' | 'searching' | 'encounter' | 'reveal' | 'naming' | 'ceremony';

export default function AdoptPage() {
  const t = useTranslations('adopt');
  const router = useRouter();
  const [candidate, setCandidate] = useState<PetCandidate | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<AdoptStep>('start');
  const [petName, setPetName] = useState('');
  const [typedText, setTypedText] = useState('');
  const [petAnim, setPetAnim] = useState('idle');
  const typeTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Typing effect for story text
  const typeText = (text: string, onDone?: () => void) => {
    setTypedText('');
    let i = 0;
    const tick = () => {
      if (i < text.length) {
        setTypedText(text.slice(0, i + 1));
        i++;
        typeTimerRef.current = setTimeout(tick, 20 + Math.random() * 20);
      } else {
        onDone?.();
      }
    };
    tick();
  };

  useEffect(() => {
    return () => clearTimeout(typeTimerRef.current);
  }, []);

  const generatePet = async () => {
    setStep('searching');
    setLoading(true);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 45000);
      const res = await fetch('/api/adopt/generate', { method: 'POST', signal: controller.signal });
      clearTimeout(timeout);
      const data = await res.json();
      setCandidate(data);
      setStep('encounter');
      typeText(data.adoptionScene.scene, () => {
        setTimeout(() => setStep('reveal'), 500);
      });
    } catch (e) {
      console.error('生成宠物失败:', e);
      setStep('start');
    } finally {
      setLoading(false);
    }
  };

  const handleKeep = () => {
    setPetAnim('happy');
    setStep('naming');
  };

  const handleReroll = () => {
    clearTimeout(typeTimerRef.current);
    setTypedText('');
    setPetAnim('idle');
    generatePet();
  };

  const confirmAdopt = async () => {
    if (!candidate || !petName.trim()) return;
    setStep('ceremony');
    setPetAnim('happy');

    setLoading(true);
    try {
      const res = await fetch('/api/adopt/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: 'dev-user-001',
          name: petName.trim(),
          species: candidate.species,
          speciesName: candidate.speciesName,
          appearance: candidate.appearance,
          personality: candidate.personality,
          adoptionScene: candidate.adoptionScene,
          templateId: candidate.templateId,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        console.warn('领养API:', data.error ?? res.status);
      }
    } catch (e) {
      console.error('领养请求失败:', e);
    } finally {
      setLoading(false);
    }
    // Always show ceremony and navigate to home
    setTimeout(() => setPetAnim('celebrate'), 500);
    setTimeout(() => router.push('/home'), 3500);
  };

  // ─── Step: Start ─────────────────────────────────────────
  if (step === 'start') {
    return (
      <div className="h-dvh flex flex-col items-center justify-center bg-gradient-to-b from-stone-800 to-stone-900 p-6">
        <div className="text-center space-y-8 animate-fade-in">
          {/* Floating particles */}
          <div className="relative w-40 h-40 mx-auto">
            <Particle emoji="🌿" style={{ top: '10%', left: '5%', animationDelay: '0s' }} />
            <Particle emoji="🍃" style={{ top: '60%', right: '0%', animationDelay: '1s' }} />
            <Particle emoji="✨" style={{ top: '20%', right: '10%', animationDelay: '0.5s' }} />
            <Particle emoji="🐾" style={{ bottom: '10%', left: '20%', animationDelay: '1.5s' }} />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-6xl animate-bounce-slow">🐾</span>
            </div>
          </div>
          <div className="space-y-3">
            <p className="text-stone-300 text-lg leading-relaxed">
              走在路上，<br/>你似乎感觉到有什么在看着你...
            </p>
            <p className="text-stone-500 text-sm">也许是命运的相遇</p>
          </div>
          <button
            onClick={generatePet}
            className="px-10 py-4 bg-amber-500/90 text-white rounded-2xl text-lg font-medium shadow-lg shadow-amber-500/20 hover:bg-amber-500 active:scale-95 transition-all"
          >
            四处看看
          </button>
        </div>
      </div>
    );
  }

  // ─── Step: Searching ─────────────────────────────────────
  if (step === 'searching') {
    return (
      <div className="h-dvh flex flex-col items-center justify-center bg-gradient-to-b from-amber-50 to-stone-100 p-6">
        <div className="text-center space-y-6">
          <div className="relative w-48 h-48 mx-auto">
            {/* Glow ripples */}
            <div className="absolute inset-0 rounded-full border border-amber-300/30 animate-ping" />
            <div className="absolute inset-4 rounded-full border border-amber-300/20 animate-ping" style={{ animationDelay: '0.7s' }} />
            {/* Mystery creature silhouette with live eyes */}
            <div className="absolute inset-0 flex items-center justify-center">
              <SearchingCreature />
            </div>
          </div>
          <p className="text-stone-500 text-sm animate-pulse">循着感觉寻找中...</p>
        </div>
      </div>
    );
  }

  // ─── Step: Encounter (scene text typing) ─────────────────
  if (step === 'encounter') {
    return (
      <div className="h-dvh flex flex-col items-center justify-center bg-gradient-to-b from-amber-50 to-stone-100 p-6">
        <div className="max-w-sm text-center space-y-8">
          <p className="text-stone-600 text-base leading-loose min-h-[4em]">
            {typedText}
            <span className="animate-pulse text-amber-500">|</span>
          </p>
        </div>
      </div>
    );
  }

  if (!candidate) return null;

  // ─── Step: Reveal (pet appears!) ─────────────────────────
  if (step === 'reveal') {
    return (
      <div className="h-dvh flex flex-col items-center justify-center bg-gradient-to-b from-amber-50 to-stone-200 p-6 pt-16 overflow-visible">
        <div className="text-center space-y-6 max-w-sm">
          {/* Pet reveal with glow */}
          <div className="relative animate-fade-in">
            {/* clean background, no glow */}
            <div className="relative flex justify-center">
              <div
                className="animate-bounce-slow"
                onPointerDown={() => setPetAnim('happy')}
                onPointerUp={() => setTimeout(() => setPetAnim('idle'), 2000)}
              >
                <AdoptPetRenderer
                  templateId={candidate.templateId}
                  animation={petAnim}
                  species={(candidate.species as PetSpecies) ?? 'cat'}
                  palette={candidate.appearance?.palette}
                  appearance={candidate.appearance}
                  size={180}
                />
              </div>
            </div>
          </div>

          {/* Story details — fade in staggered */}
          <div className="space-y-3">
            <p className="text-stone-700 text-base leading-relaxed animate-fade-in" style={{ animationDelay: '0.3s', animationFillMode: 'both' }}>
              {candidate.personality.description}
            </p>
            <p className="text-stone-500 text-sm italic animate-fade-in" style={{ animationDelay: '0.8s', animationFillMode: 'both' }}>
              {candidate.adoptionScene.backstory}
            </p>
            <p className="text-stone-400 text-xs animate-fade-in" style={{ animationDelay: '1.3s', animationFillMode: 'both' }}>
              「{candidate.adoptionScene.firstMemory}」
            </p>
            {candidate.speciesName && (
              <p className="text-amber-600/80 text-sm animate-fade-in" style={{ animationDelay: '1.6s', animationFillMode: 'both' }}>
                ✦ {candidate.speciesName}
              </p>
            )}
          </div>

          {/* Trait tags */}
          <div className="flex flex-wrap justify-center gap-2 animate-fade-in" style={{ animationDelay: '1.8s', animationFillMode: 'both' }}>
            {candidate.personality.traits.map((trait, i) => (
              <span key={i} className="text-xs bg-stone-200 text-stone-600 px-2.5 py-1 rounded-full">
                {trait}
              </span>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-4 justify-center animate-fade-in" style={{ animationDelay: '2.2s', animationFillMode: 'both' }}>
            <button
              onClick={handleKeep}
              className="px-8 py-3 bg-amber-500 text-white rounded-2xl font-medium shadow-lg shadow-amber-500/20 hover:bg-amber-600 active:scale-95 transition-all"
            >
              {t('keepButton')}
            </button>
            <button
              onClick={handleReroll}
              className="px-6 py-3 bg-stone-300 text-stone-700 rounded-2xl font-medium hover:bg-stone-400 active:scale-95 transition-all"
            >
              {t('nextButton')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Step: Naming ────────────────────────────────────────
  if (step === 'naming') {
    return (
      <div className="h-dvh flex flex-col items-center justify-center bg-gradient-to-b from-amber-50 to-stone-100 p-6">
        <div className="text-center space-y-8 max-w-sm w-full animate-fade-in">
          <div className="flex justify-center">
            <div className="animate-bounce-slow">
              <AdoptPetRenderer
                templateId={candidate.templateId}
                animation={petAnim}
                species={(candidate.species as PetSpecies) ?? 'cat'}
                palette={candidate.appearance?.palette}
                appearance={candidate.appearance}
                size={160}
              />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold text-stone-700">{t('namingTitle')}</h2>
            <p className="text-stone-400 text-sm">给它一个名字，让故事开始</p>
          </div>

          <input
            type="text"
            value={petName}
            onChange={(e) => setPetName(e.target.value)}
            placeholder={t('namingPlaceholder')}
            className="w-full px-4 py-3 rounded-xl border border-stone-200 text-center text-lg focus:border-amber-300 focus:ring-2 focus:ring-amber-100 focus:outline-none transition-colors bg-white/80"
            maxLength={20}
            autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter' && petName.trim()) confirmAdopt(); }}
          />

          <div className="flex gap-3 justify-center">
            <button
              onClick={confirmAdopt}
              disabled={!petName.trim() || loading}
              className="px-8 py-3 bg-amber-500 text-white rounded-2xl font-medium shadow-lg shadow-amber-500/20 hover:bg-amber-600 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {loading ? '...' : t('confirmAdopt')}
            </button>
            <button
              onClick={() => { setStep('reveal'); setPetAnim('idle'); }}
              className="px-6 py-3 bg-stone-200 text-stone-600 rounded-2xl hover:bg-stone-300 transition-colors"
            >
              {t('back')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Step: Ceremony (adoption complete!) ─────────────────
  return (
    <div className="h-dvh flex flex-col items-center justify-center bg-gradient-to-b from-amber-100 to-rose-50 p-6 overflow-visible">
      <div className="text-center space-y-6 max-w-sm animate-fade-in">
        {/* Celebration particles */}
        <div className="relative">
          <CelebrationParticles />
          <div className="relative flex justify-center">
            <AdoptPetRenderer
              templateId={candidate.templateId}
              animation={petAnim}
              species={(candidate.species as PetSpecies) ?? 'cat'}
              palette={candidate.appearance?.palette}
              appearance={candidate.appearance}
              size={200}
            />
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-stone-700 animate-fade-in" style={{ animationDelay: '0.5s', animationFillMode: 'both' }}>
            欢迎回家，{petName}！
          </h2>
          <p className="text-stone-500 text-sm animate-fade-in" style={{ animationDelay: '1s', animationFillMode: 'both' }}>
            从此以后，一起创造美好的回忆吧 ✨
          </p>
        </div>
      </div>
    </div>
  );
}

function Particle({ emoji, style }: { emoji: string; style: React.CSSProperties }) {
  return (
    <span
      className="absolute text-xl animate-bounce-slow opacity-40"
      style={style}
    >
      {emoji}
    </span>
  );
}

function AdoptPetRenderer({
  templateId, animation, species, palette, appearance, size,
}: {
  templateId?: string;
  animation: string;
  species: PetSpecies;
  palette?: { primary: string; secondary: string; accent: string };
  appearance?: PetAppearanceConfig;
  size: number;
}) {
  if (templateId) {
    const config = getAdoptSpriteConfig(templateId);
    if (config) {
      const resolved = config.animations[animation] ? animation : 'idle';
      return (
        <SpriteAnimator
          config={config}
          animation={resolved}
          size={size}
          className="drop-shadow-2xl"
        />
      );
    }
  }
  return (
    <PetSVG
      animation={animation as AnimationName}
      species={species}
      palette={palette}
      appearance={appearance}
      size={size}
    />
  );
}

function SearchingCreature() {
  const [look, setLook] = useState({ x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const el = svgRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.4;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const max = 6;
      const f = Math.min(1, dist / 250);
      setLook({ x: (dx / (dist || 1)) * max * f, y: (dy / (dist || 1)) * max * f * 0.6 });
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const [blink, setBlink] = useState(false);
  useEffect(() => {
    const loop = () => {
      const delay = 1500 + Math.random() * 2500;
      setTimeout(() => { setBlink(true); setTimeout(() => { setBlink(false); loop(); }, 120); }, delay);
    };
    loop();
  }, []);

  return (
    <svg ref={svgRef} viewBox="0 0 140 130" width="140" height="130" className="animate-bounce-slow">
      <defs>
        <radialGradient id="cheekGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fda4af" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#fda4af" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Soft round body */}
      <ellipse cx="70" cy="85" rx="38" ry="30" fill="#b8a88a" opacity="0.5" />
      {/* Round head */}
      <circle cx="70" cy="55" r="34" fill="#b8a88a" opacity="0.6" />
      {/* Rounded ears */}
      <ellipse cx="42" cy="28" rx="12" ry="16" fill="#b8a88a" opacity="0.55" transform="rotate(-15 42 28)" />
      <ellipse cx="98" cy="28" rx="12" ry="16" fill="#b8a88a" opacity="0.55" transform="rotate(15 98 28)" />
      <ellipse cx="42" cy="28" rx="7" ry="10" fill="#d4948a" opacity="0.45" transform="rotate(-15 42 28)" />
      <ellipse cx="98" cy="28" rx="7" ry="10" fill="#d4948a" opacity="0.45" transform="rotate(15 98 28)" />
      {/* Blush cheeks */}
      <circle cx="42" cy="62" r="8" fill="url(#cheekGlow)" />
      <circle cx="98" cy="62" r="8" fill="url(#cheekGlow)" />
      {/* Big cute eyes */}
      {blink ? (
        <>
          <path d="M50,55 Q57,50 64,55" stroke="#7c6f5e" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path d="M76,55 Q83,50 90,55" stroke="#7c6f5e" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          {/* Left eye */}
          <ellipse cx="57" cy="53" rx="10" ry="11" fill="#fff" opacity="0.9" />
          <ellipse cx={57 + look.x * 0.6} cy={54 + look.y * 0.5} rx="6" ry="7" fill="#4a3728" />
          <circle cx={55 + look.x * 0.3} cy={51 + look.y * 0.3} r="3" fill="#fff" opacity="0.9" />
          <circle cx={59 + look.x * 0.4} cy={56 + look.y * 0.3} r="1.5" fill="#fff" opacity="0.5" />
          {/* Right eye */}
          <ellipse cx="83" cy="53" rx="10" ry="11" fill="#fff" opacity="0.9" />
          <ellipse cx={83 + look.x * 0.6} cy={54 + look.y * 0.5} rx="6" ry="7" fill="#4a3728" />
          <circle cx={81 + look.x * 0.3} cy={51 + look.y * 0.3} r="3" fill="#fff" opacity="0.9" />
          <circle cx={85 + look.x * 0.4} cy={56 + look.y * 0.3} r="1.5" fill="#fff" opacity="0.5" />
        </>
      )}
      {/* Tiny nose */}
      <ellipse cx="70" cy="63" rx="3" ry="2" fill="#c4a882" opacity="0.5" />
      {/* Small smile */}
      <path d="M64,67 Q70,72 76,67" stroke="#c4a882" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.4" />
      {/* Sparkle near head */}
      <text x="108" y="30" fontSize="12" opacity="0.6">
        ✨
        <animate attributeName="opacity" values="0.3;0.7;0.3" dur="2s" repeatCount="indefinite" />
      </text>
    </svg>
  );
}

function CelebrationParticles() {
  const particles = ['✨', '🎉', '💛', '⭐', '🌟', '💫', '🎊', '✨'];
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {particles.map((emoji, i) => (
        <span
          key={i}
          className="absolute text-xl animate-bounce-slow"
          style={{
            left: `${10 + (i * 12) % 80}%`,
            top: `${5 + (i * 17) % 70}%`,
            animationDelay: `${i * 0.2}s`,
            animationDuration: `${1.5 + (i % 3) * 0.5}s`,
            opacity: 0.5 + (i % 3) * 0.15,
          }}
        >
          {emoji}
        </span>
      ))}
    </div>
  );
}
