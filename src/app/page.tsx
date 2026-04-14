'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    async function checkPet() {
      try {
        const res = await fetch('/api/pet?userId=dev-user-001');
        const data = await res.json();
        if (data.pet) {
          router.replace('/home');
        } else {
          router.replace('/adopt');
        }
      } catch {
        router.replace('/adopt');
      }
    }
    checkPet();
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-100">
      <div className="text-center space-y-4">
        <div className="text-4xl">🐾</div>
        <p className="text-stone-400 animate-pulse">加载中...</p>
      </div>
    </div>
  );
}
