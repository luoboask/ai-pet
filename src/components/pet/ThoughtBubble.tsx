'use client';

interface ThoughtBubbleProps {
  text: string | null;
}

export default function ThoughtBubble({ text }: ThoughtBubbleProps) {
  if (!text) return null;

  const isLong = text.length > 20;

  return (
    <div className={`absolute -top-4 left-1/2 -translate-x-1/2 -translate-y-full animate-[fade-in_0.3s_ease-out] z-10 ${
      isLong ? 'w-56' : ''
    }`}>
      <div className={`bg-white/95 backdrop-blur rounded-2xl px-4 py-2.5 shadow-lg text-stone-700 relative border border-stone-100 ${
        isLong ? 'text-xs leading-relaxed whitespace-pre-line' : 'text-sm whitespace-nowrap'
      }`}>
        {text}
        <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white/95 rotate-45 border-r border-b border-stone-100" />
      </div>
    </div>
  );
}
