'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { usePetStore } from '@/stores/pet-store';
import PetDisplay from '@/components/pet/PetDisplay';
import type { ExplorationReport, Discovery } from '@/types/pet';

interface ExplorationData {
  id: string;
  destination: string;
  duration: number;
  status: string;
  departedAt: string;
}

export default function ExplorePage() {
  const t = useTranslations();
  const router = useRouter();
  const { pet, setPet } = usePetStore();
  const [exploration, setExploration] = useState<ExplorationData | null>(null);
  const [report, setReport] = useState<ExplorationReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(-1);
  const countdownInitialized = useRef(false);

  useEffect(() => {
    if (!pet) router.push('/home');
  }, [pet, router]);

  // 倒计时
  useEffect(() => {
    if (!exploration || exploration.status !== 'IN_PROGRESS') return;

    const departedAt = new Date(exploration.departedAt).getTime();
    const durationMs = exploration.duration * 60 * 1000;
    const endTime = departedAt + durationMs;

    const remaining = Math.max(0, endTime - Date.now());
    setCountdown(Math.ceil(remaining / 1000));
    countdownInitialized.current = true;

    const timer = setInterval(() => {
      const r = Math.max(0, endTime - Date.now());
      setCountdown(Math.ceil(r / 1000));
      if (r <= 0) clearInterval(timer);
    }, 1000);

    return () => clearInterval(timer);
  }, [exploration]);

  const startExplore = async () => {
    setLoading(true);
    setReport(null);
    try {
      const res = await fetch('/api/explore/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 'dev-user-001' }),
      });
      const data = await res.json();
      if (data.exploration) {
        setExploration(data.exploration);
      } else {
        alert(data.error);
      }
    } catch {
      alert('出发失败');
    } finally {
      setLoading(false);
    }
  };

  const completeExplore = useCallback(async () => {
    if (!exploration) return;
    setLoading(true);
    try {
      const res = await fetch('/api/explore/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 'dev-user-001', explorationId: exploration.id }),
      });
      const data = await res.json();
      if (data.report) {
        setReport(data.report);
        setExploration({ ...exploration, status: 'COMPLETED' });
        if (pet && data.stats) {
          setPet({ ...pet, stats: data.stats, mood: data.mood });
        }
      }
    } catch {
      alert('获取报告失败');
    } finally {
      setLoading(false);
    }
  }, [exploration, pet, setPet]);

  // 自动完成 — only after countdown has been properly initialized
  useEffect(() => {
    if (countdownInitialized.current && countdown === 0 && exploration?.status === 'IN_PROGRESS') {
      completeExplore();
    }
  }, [countdown, exploration, completeExplore]);

  if (!pet) return null;

  const canExplore = pet.stats.energy >= 20;

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 to-stone-100">
      {/* 顶栏 */}
      <div className="bg-white/80 backdrop-blur border-b border-stone-200 px-4 py-3 flex items-center gap-3 sticky top-0 z-40">
        <button onClick={() => router.push('/home')} className="text-stone-400 hover:text-stone-600 transition-colors">
          ← {t('common.back')}
        </button>
        <h1 className="flex-1 text-center text-sm font-medium text-stone-700">{t('explore.title')}</h1>
        <button onClick={() => router.push('/collection')} className="text-stone-400 hover:text-stone-600 text-xs">
          📦 {t('actions.collection')}
        </button>
      </div>

      <div className="max-w-md mx-auto p-4 space-y-4">
        {/* 出发按钮 */}
        {!exploration && (
          <div className="bg-white rounded-2xl shadow-sm p-6 text-center">
            <div className="text-6xl mb-4">🗺️</div>
            <p className="text-stone-600 mb-4 text-sm">
              让 {pet.name} 出去探索吧！它会带回有趣的发现~
            </p>
            {!canExplore && (
              <p className="text-red-400 text-xs mb-3">体力不足（需要20以上），让它休息一下吧</p>
            )}
            <button
              onClick={startExplore}
              disabled={loading || !canExplore}
              className="bg-emerald-500 hover:bg-emerald-600 disabled:bg-stone-300 text-white rounded-full px-8 py-3 font-medium transition-colors"
            >
              {loading ? '准备中...' : t('explore.depart')}
            </button>
          </div>
        )}

        {/* 探索中 */}
        {exploration?.status === 'IN_PROGRESS' && countdown > 0 && (
          <div className="bg-white rounded-2xl shadow-sm p-6 text-center">
            <div className="flex justify-center mb-3">
              <PetDisplay
                animation="walk"
                species={pet.species}
                palette={pet.appearance?.palette}
                appearance={pet.appearance}
                size={120}
                stage={pet.stage}
                mood={pet.mood}
              />
            </div>
            <p className="text-stone-700 font-medium mb-1">{pet.name} {t('explore.inProgress')}</p>
            <p className="text-stone-400 text-sm mb-4">
              {t('explore.destination', { destination: exploration.destination })}
            </p>
            <div className="bg-stone-100 rounded-full h-2 mb-2 overflow-hidden">
              <div
                className="bg-emerald-400 h-full rounded-full transition-all duration-1000"
                style={{ width: `${Math.max(0, 100 - (countdown / (exploration.duration * 60)) * 100)}%` }}
              />
            </div>
            <p className="text-xs text-stone-400">
              还剩 {Math.floor(countdown / 60)}:{(countdown % 60).toString().padStart(2, '0')}
            </p>
          </div>
        )}

        {/* 探索报告 */}
        {report && (
          <div className="space-y-4 animate-[fade-in_0.5s_ease-out]">
            <div className="bg-white rounded-2xl shadow-sm p-5">
              <h2 className="text-stone-700 font-medium mb-2">
                {t('explore.returnedTitle', { name: pet.name })}
              </h2>
              <p className="text-xs text-stone-400 mb-3">
                {t('explore.destination', { destination: report.destination })} · {report.duration}分钟
              </p>
              <div className="text-sm text-stone-600 leading-relaxed whitespace-pre-line">
                {report.story}
              </div>
            </div>

            {/* 发现物 */}
            {report.discoveries.length > 0 && (
              <div className="bg-white rounded-2xl shadow-sm p-5">
                <h3 className="text-stone-700 font-medium mb-3">{t('explore.discoveryTitle')}</h3>
                <div className="space-y-3">
                  {report.discoveries.map((disc, i) => (
                    <DiscoveryCard key={i} discovery={disc} />
                  ))}
                </div>
              </div>
            )}

            {/* 再次探索 */}
            <div className="text-center">
              <button
                onClick={() => { setExploration(null); setReport(null); setCountdown(-1); countdownInitialized.current = false; }}
                className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-full px-6 py-2.5 text-sm font-medium transition-colors"
              >
                再次探索
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DiscoveryCard({ discovery }: { discovery: Discovery }) {
  const t = useTranslations();
  const rarityColors: Record<string, string> = {
    common: 'bg-stone-100 text-stone-600',
    uncommon: 'bg-green-100 text-green-700',
    rare: 'bg-blue-100 text-blue-700',
    legendary: 'bg-amber-100 text-amber-700',
  };

  return (
    <div className="flex items-start gap-3 p-3 bg-stone-50 rounded-xl">
      <span className="text-2xl">{discovery.icon ?? '❓'}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-stone-700">{discovery.name}</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${rarityColors[discovery.rarity] ?? rarityColors.common}`}>
            {t(`explore.rarity.${discovery.rarity}`)}
          </span>
        </div>
        <p className="text-xs text-stone-500 mt-0.5">{discovery.description}</p>
      </div>
    </div>
  );
}
