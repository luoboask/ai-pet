'use client';

import { useState, useRef, useCallback } from 'react';
import { usePetStore } from '@/stores/pet-store';

interface SpriteGeneratorProps {
  onClose: () => void;
}

export default function SpriteGenerator({ onClose }: SpriteGeneratorProps) {
  const { pet } = usePetStore();
  const [mode, setMode] = useState<'menu' | 'upload' | 'generate'>('menu');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = useCallback(async (file: File) => {
    if (!pet) return;
    setLoading(true);
    setStatus('Processing sprite sheet...');

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('species', pet.species);
      formData.append('gridCols', '5');
      formData.append('gridRows', '5');

      const res = await fetch('/api/sprites/upload', { method: 'POST', body: formData });
      const data = await res.json();

      if (data.success) {
        setStatus(`Done! ${data.data.frameCount} frames processed.`);
        setTimeout(() => window.location.reload(), 1500);
      } else {
        setStatus(`Error: ${data.error}`);
      }
    } catch (err) {
      setStatus(`Error: ${err instanceof Error ? err.message : 'Upload failed'}`);
    } finally {
      setLoading(false);
    }
  }, [pet]);

  const handleGenerate = useCallback(async () => {
    if (!pet) return;
    setLoading(true);
    setMode('generate');
    setStatus('Generating sprites via AI... (this may take 1-3 minutes)');

    try {
      const res = await fetch('/api/sprites/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          petName: pet.name,
          species: pet.species,
          personality: pet.personality?.traits ?? [],
          appearance: pet.appearance?.palette,
          style: 'pixel',
        }),
      });
      const data = await res.json();

      if (data.success) {
        setStatus(`Done! ${data.data.frameCount} frames generated.`);
        setTimeout(() => window.location.reload(), 1500);
      } else {
        setStatus(`Error: ${data.error}`);
      }
    } catch (err) {
      setStatus(`Error: ${err instanceof Error ? err.message : 'Generation failed'}`);
    } finally {
      setLoading(false);
    }
  }, [pet]);

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="bg-white rounded-2xl p-5 mx-4 shadow-xl max-w-sm w-full"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-stone-700">Sprite Customization</h3>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 text-lg">&times;</button>
        </div>

        {mode === 'menu' && (
          <div className="space-y-3">
            <button
              onClick={handleGenerate}
              disabled={loading}
              className="w-full flex items-center gap-3 p-3 rounded-xl bg-linear-to-r from-violet-50 to-purple-50 hover:from-violet-100 hover:to-purple-100 transition-colors text-left"
            >
              <span className="text-2xl">🤖</span>
              <div>
                <p className="text-sm font-medium text-stone-700">AI Auto-Generate</p>
                <p className="text-xs text-stone-400">Generate sprite sheet from pet description</p>
              </div>
            </button>

            <button
              onClick={() => { setMode('upload'); fileRef.current?.click(); }}
              disabled={loading}
              className="w-full flex items-center gap-3 p-3 rounded-xl bg-linear-to-r from-amber-50 to-orange-50 hover:from-amber-100 hover:to-orange-100 transition-colors text-left"
            >
              <span className="text-2xl">📤</span>
              <div>
                <p className="text-sm font-medium text-stone-700">Upload Sprite Sheet</p>
                <p className="text-xs text-stone-400">Upload a Gemini/AI-generated sprite sheet</p>
              </div>
            </button>
          </div>
        )}

        {status && (
          <div className={`mt-4 p-3 rounded-xl text-sm ${
            status.startsWith('Error') ? 'bg-red-50 text-red-600' :
            status.startsWith('Done') ? 'bg-green-50 text-green-600' :
            'bg-blue-50 text-blue-600'
          }`}>
            {loading && <span className="inline-block animate-spin mr-2">&#9696;</span>}
            {status}
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={e => {
            const file = e.target.files?.[0];
            if (file) handleUpload(file);
          }}
        />
      </div>
    </div>
  );
}
