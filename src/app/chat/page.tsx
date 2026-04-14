'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { usePetStore } from '@/stores/pet-store';
import PetDisplay from '@/components/pet/PetDisplay';

export default function ChatPage() {
  const router = useRouter();
  const { pet, setPet } = usePetStore();
  const [dialogue, setDialogue] = useState<string | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const [input, setInput] = useState('');
  const [petAnim, setPetAnim] = useState('idle');
  const [history, setHistory] = useState<Array<{ you: string; pet: string }>>([]);
  const [showHistory, setShowHistory] = useState(false);
  const historyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pet) router.push('/');
  }, [pet, router]);

  const inferAnimation = useCallback((text: string): string => {
    if (/开心|快乐|嘻|哈|玩|好棒/u.test(text)) return 'happy';
    if (/困|睡|哈欠|zzz/ui.test(text)) return 'sleep';
    if (/蹭|喜欢|抱|亲/u.test(text)) return 'nuzzle';
    if (/饿|吃|好吃|食/u.test(text)) return 'eat';
    if (/害羞|不好意思|脸红/u.test(text)) return 'shy';
    if (/伤心|难过|呜/u.test(text)) return 'sad';
    if (/走|跑|探索|出去/u.test(text)) return 'walk';
    if (/！|!|惊|吓|啊/u.test(text)) return 'jump_surprise';
    return 'idle';
  }, []);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => { abortRef.current?.abort(); };
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isThinking) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setInput('');
    setIsThinking(true);
    setDialogue(null);
    setPetAnim('idle');

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 'dev-user-001', message: text.trim() }),
        signal: controller.signal,
      });
      const data = await res.json();

      if (controller.signal.aborted) return;

      if (data.reply) {
        const reply = data.reply.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
        setPetAnim(inferAnimation(reply));
        setDialogue(reply);
        setHistory(prev => [...prev, { you: text.trim(), pet: reply }]);

        if (pet && data.stats) {
          setPet({ ...pet, stats: data.stats, mood: data.mood });
        }

        setTimeout(() => setPetAnim('idle'), 5000);
      } else if (data.error) {
        setDialogue(`*歪歪头* ...${data.error}`);
        setPetAnim('sad');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setDialogue('*打了个哈欠* ...信号不太好呢');
        setPetAnim('sad');
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsThinking(false);
      }
    }
  }, [isThinking, pet, setPet, inferAnimation]);

  useEffect(() => {
    if (showHistory && historyRef.current) {
      historyRef.current.scrollTop = historyRef.current.scrollHeight;
    }
  }, [showHistory, history]);

  if (!pet) return null;

  const quickPrompts = ['你在想什么？', '肚子饿不饿？', '今天过得怎么样？', '要不要出去玩？', '给我讲个故事吧'];

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 via-orange-50/30 to-stone-100 flex flex-col">
      {/* 顶栏 */}
      <div className="bg-white/60 backdrop-blur-sm border-b border-stone-200/50 px-4 py-3 flex items-center sticky top-0 z-40">
        <button onClick={() => router.push('/home')} className="text-stone-400 hover:text-stone-600 transition-colors text-sm">
          ← 返回
        </button>
        <div className="flex-1" />
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="text-stone-400 hover:text-stone-600 transition-colors text-xs"
        >
          {showHistory ? '关闭记录' : '对话记录'}
        </button>
      </div>

      {/* 历史记录侧边栏 */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/20" onClick={() => setShowHistory(false)} />
          <div className="relative ml-auto w-72 bg-white/95 backdrop-blur h-full shadow-xl overflow-hidden flex flex-col">
            <div className="p-4 border-b border-stone-100 flex items-center justify-between">
              <span className="text-sm font-medium text-stone-600">对话记录</span>
              <button onClick={() => setShowHistory(false)} className="text-stone-400 text-xs">关闭</button>
            </div>
            <div ref={historyRef} className="flex-1 overflow-y-auto p-3 space-y-3">
              {history.length === 0 && (
                <p className="text-stone-300 text-xs text-center mt-10">还没有对话记录</p>
              )}
              {history.map((h, i) => (
                <div key={i} className="space-y-1.5">
                  <p className="text-[11px] text-stone-400 text-right">你：{h.you}</p>
                  <p className="text-[11px] text-stone-600 bg-stone-50 rounded-lg p-2 leading-relaxed">{h.pet}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 主体区域 */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 pb-32">
        {/* 宠物 */}
        <div className="relative mb-4">
          <PetDisplay
            animation={petAnim}
            species={pet.species}
            palette={pet.appearance?.palette}
            size={180}
          />
        </div>

        {/* 名字 */}
        <p className="text-stone-400 text-xs mb-4">{pet.name}</p>

        {/* 对话气泡 */}
        <div className="w-full max-w-sm min-h-[80px] flex items-center justify-center">
          {isThinking ? (
            <div className="bg-white/80 backdrop-blur rounded-2xl px-6 py-4 shadow-sm">
              <div className="flex gap-1.5 items-center">
                <span className="w-2 h-2 bg-stone-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-stone-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-stone-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          ) : dialogue ? (
            <div className="bg-white/80 backdrop-blur rounded-2xl px-5 py-4 shadow-sm max-w-sm animate-[fade-in_0.3s_ease-out]">
              <p className="text-sm text-stone-700 leading-relaxed whitespace-pre-line">{dialogue}</p>
            </div>
          ) : (
            <div className="text-center">
              <p className="text-stone-300 text-xs mb-4">和 {pet.name} 说说话吧</p>
            </div>
          )}
        </div>

        {/* 快捷话题 */}
        {!dialogue && !isThinking && (
          <div className="flex flex-wrap justify-center gap-2 mt-4 max-w-sm animate-[fade-in_0.5s_ease-out]">
            {quickPrompts.map(q => (
              <button
                key={q}
                onClick={() => sendMessage(q)}
                className="bg-white/70 backdrop-blur text-stone-500 text-xs px-3.5 py-2 rounded-full shadow-sm hover:shadow hover:text-stone-700 hover:bg-white/90 transition-all active:scale-95"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {/* 说完话后的操作 */}
        {dialogue && !isThinking && (
          <div className="flex gap-2 mt-4 animate-[fade-in_0.3s_ease-out]">
            <button
              onClick={() => { setDialogue(null); setPetAnim('idle'); }}
              className="text-stone-400 text-xs px-3 py-1.5 rounded-full hover:bg-white/50 transition-all"
            >
              继续说
            </button>
          </div>
        )}
      </div>

      {/* 底部输入 */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-sm border-t border-stone-200/50 p-3">
        <div className="max-w-sm mx-auto flex gap-2">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') sendMessage(input); }}
            placeholder={`对 ${pet.name} 说…`}
            className="flex-1 bg-stone-100/80 rounded-full px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-amber-200 focus:bg-white transition-all placeholder:text-stone-300"
            disabled={isThinking}
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={isThinking || !input.trim()}
            className="bg-amber-400 hover:bg-amber-500 disabled:bg-stone-200 disabled:text-stone-400 text-white rounded-full w-10 h-10 flex items-center justify-center text-sm font-medium transition-colors active:scale-95"
          >
            ↑
          </button>
        </div>
      </div>
    </div>
  );
}
