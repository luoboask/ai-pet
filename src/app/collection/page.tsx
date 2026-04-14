'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { usePetStore } from '@/stores/pet-store';
interface CollectionItem {
  id: string;
  name: string;
  type: string;
  description: string;
  rarity: string;
  icon: string | null;
  createdAt: string;
  exploration: { destination: string; departedAt: string };
}

interface CollectionStats {
  total: number;
  common: number;
  uncommon: number;
  rare: number;
  legendary: number;
}

export default function CollectionPage() {
  const t = useTranslations();
  const router = useRouter();
  const { pet } = usePetStore();
  const [items, setItems] = useState<CollectionItem[]>([]);
  const [stats, setStats] = useState<CollectionStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');

  useEffect(() => {
    if (!pet) {
      router.push('/home');
      return;
    }
    fetchCollection();
  }, [pet, router]);

  const fetchCollection = async () => {
    try {
      const res = await fetch('/api/collection?userId=dev-user-001');
      const data = await res.json();
      setItems(data.discoveries ?? []);
      setStats(data.stats ?? null);
    } catch {
      console.error('加载失败');
    } finally {
      setLoading(false);
    }
  };

  if (!pet) return null;

  const filtered = filter === 'all' ? items : items.filter(i => i.rarity === filter);

  const rarityColors: Record<string, string> = {
    common: 'bg-stone-100 text-stone-600 border-stone-200',
    uncommon: 'bg-green-50 text-green-700 border-green-200',
    rare: 'bg-blue-50 text-blue-700 border-blue-200',
    legendary: 'bg-amber-50 text-amber-700 border-amber-200',
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-violet-50 to-stone-100">
      {/* 顶栏 */}
      <div className="bg-white/80 backdrop-blur border-b border-stone-200 px-4 py-3 flex items-center gap-3 sticky top-0 z-40">
        <button onClick={() => router.push('/home')} className="text-stone-400 hover:text-stone-600 transition-colors">
          ← {t('common.back')}
        </button>
        <h1 className="flex-1 text-center text-sm font-medium text-stone-700">{t('explore.collectionTitle')}</h1>
        <div className="w-10" />
      </div>

      <div className="max-w-md mx-auto p-4 space-y-4">
        {/* 统计 */}
        {stats && (
          <div className="bg-white rounded-2xl shadow-sm p-4">
            <div className="grid grid-cols-5 gap-2 text-center">
              <StatBadge label="全部" count={stats.total} color="text-stone-600" />
              <StatBadge label={t('explore.rarity.common')} count={stats.common} color="text-stone-500" />
              <StatBadge label={t('explore.rarity.uncommon')} count={stats.uncommon} color="text-green-600" />
              <StatBadge label={t('explore.rarity.rare')} count={stats.rare} color="text-blue-600" />
              <StatBadge label={t('explore.rarity.legendary')} count={stats.legendary} color="text-amber-600" />
            </div>
          </div>
        )}

        {/* 筛选 */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {['all', 'common', 'uncommon', 'rare', 'legendary'].map(r => (
            <button
              key={r}
              onClick={() => setFilter(r)}
              className={`text-xs px-3 py-1.5 rounded-full whitespace-nowrap transition-colors ${
                filter === r ? 'bg-stone-700 text-white' : 'bg-white text-stone-500 hover:bg-stone-100'
              }`}
            >
              {r === 'all' ? '全部' : t(`explore.rarity.${r}`)}
            </button>
          ))}
        </div>

        {/* 列表 */}
        {loading ? (
          <p className="text-center text-stone-400 text-sm animate-pulse py-10">{t('common.loading')}</p>
        ) : filtered.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-4xl mb-3">📦</p>
            <p className="text-stone-400 text-sm">还没有收藏品，去探索吧！</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(item => (
              <div key={item.id} className={`rounded-2xl border p-4 ${rarityColors[item.rarity] ?? rarityColors.common}`}>
                <div className="flex items-start gap-3">
                  <span className="text-3xl">{item.icon ?? '❓'}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-sm">{item.name}</span>
                      <span className="text-[10px] opacity-70">{t(`explore.rarity.${item.rarity}`)}</span>
                    </div>
                    <p className="text-xs opacity-80 mb-2">{item.description}</p>
                    <p className="text-[10px] opacity-50">
                      发现于 {item.exploration.destination} · {new Date(item.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatBadge({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <div>
      <p className={`text-lg font-bold ${color}`}>{count}</p>
      <p className="text-[10px] text-stone-400">{label}</p>
    </div>
  );
}
