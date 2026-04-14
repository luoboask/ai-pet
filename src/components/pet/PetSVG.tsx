'use client';

import { useState, useEffect, useRef } from 'react';
import type { AnimationName, PetSpecies, PetStage, Mood, PetAppearanceConfig } from '@/types/pet';
import './pet-animations.css';

interface PetSVGProps {
  animation: AnimationName;
  species?: PetSpecies;
  palette?: { primary: string; secondary: string; accent: string };
  appearance?: PetAppearanceConfig;
  size?: number;
  className?: string;
  stage?: PetStage;
  isSick?: boolean;
  careQuality?: 'excellent' | 'good' | 'poor';
  mood?: Mood;
}

const DEFAULT_PALETTES: Record<string, { primary: string; secondary: string; accent: string }> = {
  cat: { primary: '#F5B971', secondary: '#FDE8C8', accent: '#FF9E80' },
  dog: { primary: '#C6935A', secondary: '#F0DFC0', accent: '#8B5E3C' },
  ai_original: { primary: '#B8A9E8', secondary: '#E8DFF5', accent: '#7C6BC4' },
};

interface StageConfig {
  headScale: number;
  bodyScale: number;
  headY: number;
  legScale: number;
  decoration: 'none' | 'bow' | 'scarf' | 'crown';
}

const STAGE_CONFIGS: Record<PetStage, StageConfig> = {
  BABY:  { headScale: 1.15, bodyScale: 0.8, headY: -4, legScale: 0.75, decoration: 'none' },
  CHILD: { headScale: 1.05, bodyScale: 0.9, headY: -2, legScale: 0.85, decoration: 'bow' },
  TEEN:  { headScale: 1.0, bodyScale: 0.95, headY: 0, legScale: 0.95, decoration: 'scarf' },
  ADULT: { headScale: 0.95, bodyScale: 1.05, headY: 2, legScale: 1.0, decoration: 'crown' },
};

export default function PetSVG({
  animation,
  species = 'cat',
  palette,
  appearance,
  size = 160,
  className = '',
  stage = 'BABY',
  isSick = false,
  careQuality = 'good',
  mood,
}: PetSVGProps) {
  const colors = palette ?? appearance?.palette ?? DEFAULT_PALETTES[species] ?? DEFAULT_PALETTES.cat;
  const effectiveAnim = isSick ? 'sick' : (animation === 'idle' && mood ? getMoodIdleAnim(mood) : animation);
  const expr = getExpression(effectiveAnim, appearance?.eyes);
  const bodyClass = isSick ? 'pet-anim-sick' : getBodyAnimation(animation);
  const isSleeping = animation === 'sleep';
  const isHappy = !isSick && (animation === 'happy' || animation === 'happy_squint' || animation === 'nuzzle');
  const earType = appearance?.ears ?? (species === 'dog' ? 'floppy' : 'pointed');
  const tailType = appearance?.tail ?? (species === 'dog' ? 'curly' : 'fluffy');
  const bodyShape = appearance?.bodyShape ?? 'medium';
  const extras = appearance?.extras ?? (species !== 'dog' ? ['whiskers'] : []);
  const stageConfig = STAGE_CONFIGS[stage] ?? STAGE_CONFIGS.BABY;
  const [blinking, setBlinking] = useState(false);
  const [microAnim, setMicroAnim] = useState<'none' | 'ear-twitch' | 'head-tilt' | 'tail-wag'>('none');
  const [eyeLook, setEyeLook] = useState({ x: 0, y: 0 });
  const blinkTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const microTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);

  // Faster, more natural blinking
  useEffect(() => {
    if (isSleeping || expr.happyEyes) return;

    const scheduleBlink = () => {
      const delay = 1200 + Math.random() * 2500;
      blinkTimer.current = setTimeout(() => {
        setBlinking(true);
        const doubleBlinkChance = Math.random() < 0.3;
        setTimeout(() => {
          setBlinking(false);
          if (doubleBlinkChance) {
            setTimeout(() => {
              setBlinking(true);
              setTimeout(() => { setBlinking(false); scheduleBlink(); }, 100);
            }, 200);
          } else {
            scheduleBlink();
          }
        }, 120);
      }, delay);
    };
    scheduleBlink();
    return () => clearTimeout(blinkTimer.current);
  }, [isSleeping, expr.happyEyes]);

  // Eye tracking — pupils follow cursor/finger
  useEffect(() => {
    if (isSleeping) return;
    const onMove = (e: PointerEvent | MouseEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.4;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const maxShift = 5;
      const factor = Math.min(1, dist / 300);
      setEyeLook({
        x: (dx / (dist || 1)) * maxShift * factor,
        y: (dy / (dist || 1)) * maxShift * factor * 0.6,
      });
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [isSleeping]);

  // Random micro-animations when idle
  useEffect(() => {
    if (animation !== 'idle' || isSick || isSleeping) return;

    const microAnims: typeof microAnim[] = ['ear-twitch', 'head-tilt', 'tail-wag'];
    const scheduleMicro = () => {
      const delay = 3000 + Math.random() * 5000;
      microTimer.current = setTimeout(() => {
        const chosen = microAnims[Math.floor(Math.random() * microAnims.length)];
        setMicroAnim(chosen);
        setTimeout(() => { setMicroAnim('none'); scheduleMicro(); }, 600);
      }, delay);
    };
    scheduleMicro();
    return () => clearTimeout(microTimer.current);
  }, [animation, isSick, isSleeping]);

  const bs = stageConfig.bodyScale * getBodyShapeScale(bodyShape);
  const ls = stageConfig.legScale;
  const bodyRX = 40 * bs * (bodyShape === 'small_round' ? 0.85 : bodyShape === 'tall_slim' ? 0.9 : bodyShape === 'fluffy' ? 1.12 : 1);
  const bodyRY = 34 * bs * (bodyShape === 'small_round' ? 1.05 : bodyShape === 'tall_slim' ? 1.15 : bodyShape === 'fluffy' ? 1.05 : 1);

  return (
    <div
      ref={containerRef}
      className={`pet-svg-container ${bodyClass} ${className}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 200 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* 粒子特效 */}
        {isHappy && (
          <g className="pet-particles">
            <text x="40" y="40" fontSize="14" className="particle p1">✦</text>
            <text x="155" y="35" fontSize="12" className="particle p2">♥</text>
            <text x="25" y="70" fontSize="10" className="particle p3">✧</text>
            <text x="168" y="65" fontSize="13" className="particle p4">✦</text>
            <text x="90" y="20" fontSize="11" className="particle p5">♥</text>
          </g>
        )}

        {/* 生病特效 */}
        {isSick && (
          <g className="pet-sick-fx">
            <text x="135" y="55" fontSize="14" className="sick-sweat s1">💦</text>
            <text x="52" y="60" fontSize="10" className="sick-sweat s2">💦</text>
            <ellipse cx="100" cy="88" rx="56" ry="56" fill="#90C870" opacity="0.08" />
          </g>
        )}

        {/* Extras: glow aura */}
        {extras.includes('glow') && (
          <ellipse cx="100" cy="140" rx={50 * bs} ry={50 * bs} fill={colors.accent} opacity="0.1">
            <animate attributeName="opacity" values="0.05;0.15;0.05" dur="3s" repeatCount="indefinite" />
          </ellipse>
        )}

        {/* 影子 */}
        <ellipse cx="100" cy="210" rx={38 * bs} ry="8" fill="rgba(0,0,0,0.08)" className="pet-shadow" />

        {/* 尾巴 — driven by appearance.tail */}
        <g className="pet-tail" style={microAnim === 'tail-wag' ? { transformOrigin: '142px 158px', animation: 'tail-micro-wag 0.3s ease-in-out 2' } : undefined}>
          {renderTail(tailType, colors)}
        </g>

        {/* 身体 */}
        <g className="pet-body">
          <ellipse cx="100" cy="168" rx={bodyRX} ry={bodyRY} fill={colors.primary} />
          <ellipse cx="100" cy="173" rx={bodyRX * 0.75} ry={bodyRY * 0.7} fill={colors.secondary} />
          {/* Extras: spots overlay */}
          {extras.includes('spots') && (
            <g opacity="0.25">
              <circle cx={100 - bodyRX * 0.4} cy={168 - bodyRY * 0.2} r={bodyRX * 0.12} fill={colors.accent} />
              <circle cx={100 + bodyRX * 0.3} cy={168 + bodyRY * 0.15} r={bodyRX * 0.1} fill={colors.accent} />
              <circle cx={100 - bodyRX * 0.1} cy={168 + bodyRY * 0.3} r={bodyRX * 0.08} fill={colors.accent} />
            </g>
          )}
          {/* Extras: stripes overlay */}
          {extras.includes('stripes') && (
            <g opacity="0.18" stroke={colors.accent} strokeWidth="2.5" strokeLinecap="round">
              <line x1={100 - bodyRX * 0.5} y1={164} x2={100 - bodyRX * 0.2} y2={158} />
              <line x1={100 - bodyRX * 0.15} y1={166} x2={100 + bodyRX * 0.15} y2={160} />
              <line x1={100 + bodyRX * 0.2} y1={164} x2={100 + bodyRX * 0.5} y2={158} />
            </g>
          )}

          {/* 前腿 */}
          <g className="pet-legs">
            <g className="pet-leg-left">
              <ellipse cx={100 - 24 * bs} cy="194" rx={11 * ls} ry={14 * ls} fill={colors.primary} />
              <ellipse cx={100 - 24 * bs} cy="200" rx={9 * ls} ry={7 * ls} fill={colors.secondary} />
              <ellipse cx={100 - 24 * bs} cy="203" rx={5 * ls} ry={3 * ls} fill="#FFB0B8" opacity="0.6" />
            </g>
            <g className="pet-leg-right">
              <ellipse cx={100 + 24 * bs} cy="194" rx={11 * ls} ry={14 * ls} fill={colors.primary} />
              <ellipse cx={100 + 24 * bs} cy="200" rx={9 * ls} ry={7 * ls} fill={colors.secondary} />
              <ellipse cx={100 + 24 * bs} cy="203" rx={5 * ls} ry={3 * ls} fill="#FFB0B8" opacity="0.6" />
            </g>
          </g>
        </g>

        {/* Extras: wings */}
        {extras.includes('wings') && (
          <g opacity="0.6">
            <path d={`M${100 - bodyRX - 5} 155 Q${100 - bodyRX - 28} 130 ${100 - bodyRX - 10} 118`} stroke={colors.accent} strokeWidth="2" fill={colors.accent} fillOpacity="0.2" />
            <path d={`M${100 + bodyRX + 5} 155 Q${100 + bodyRX + 28} 130 ${100 + bodyRX + 10} 118`} stroke={colors.accent} strokeWidth="2" fill={colors.accent} fillOpacity="0.2" />
          </g>
        )}

        {/* 头部 */}
        <g className="pet-head" transform={`translate(0, ${stageConfig.headY}) scale(${stageConfig.headScale})`}
          style={microAnim === 'head-tilt' ? { transformOrigin: '100px 90px', animation: 'head-micro-tilt 0.5s ease-in-out' } : { transformOrigin: '100px 90px' }}>
          {/* 耳朵 — driven by appearance.ears */}
          {renderEars(earType, colors, microAnim)}

          {/* 头部主体 */}
          <circle cx="100" cy="90" r="54" fill={colors.primary} />
          <ellipse cx="100" cy="102" rx="42" ry="35" fill={colors.secondary} />

          {/* === 眼睛系统 === */}
          {isSleeping ? (
            <g className="pet-eyes-sleep">
              <path d="M70 88 Q80 95 90 88" stroke="#5A4A3A" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              <path d="M110 88 Q120 95 130 88" stroke="#5A4A3A" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            </g>
          ) : blinking ? (
            <g>
              <path d="M70 87 L90 87" stroke="#5A4A3A" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M110 87 L130 87" stroke="#5A4A3A" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          ) : expr.happyEyes ? (
            <g className="pet-eyes-happy">
              <path d="M68 90 Q80 78 92 90" stroke={colors.primary} strokeWidth="16" strokeLinecap="round" fill={colors.primary} />
              <path d="M69 88 Q80 78 91 88" stroke="#5A4A3A" strokeWidth="2.8" strokeLinecap="round" fill="none" />
              <path d="M108 90 Q120 78 132 90" stroke={colors.primary} strokeWidth="16" strokeLinecap="round" fill={colors.primary} />
              <path d="M109 88 Q120 78 131 88" stroke="#5A4A3A" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            </g>
          ) : (
            <g className="pet-eyes">
              {/* 左眼 */}
              <ellipse cx="80" cy={expr.eyeY} rx={expr.eyeRX} ry={expr.eyeRY} fill="white" stroke="#E8E0D8" strokeWidth="0.5" />
              <ellipse cx={80 + expr.pupilOffset + eyeLook.x} cy={expr.eyeY + 1 + eyeLook.y} rx={expr.pupilRX} ry={expr.pupilRY} fill="#2A1F2D" className="pet-pupil" style={{ transition: 'cx 0.15s, cy 0.15s' }} />
              <circle cx={75 + expr.pupilOffset + eyeLook.x} cy={expr.eyeY - 4 + eyeLook.y} r={expr.highlightR} fill="white" />
              <circle cx={84 + expr.pupilOffset + eyeLook.x * 0.5} cy={expr.eyeY + 3 + eyeLook.y * 0.5} r="2" fill="white" opacity="0.6" />

              {/* 右眼 */}
              <ellipse cx="120" cy={expr.eyeY} rx={expr.eyeRX} ry={expr.eyeRY} fill="white" stroke="#E8E0D8" strokeWidth="0.5" />
              <ellipse cx={120 + expr.pupilOffset + eyeLook.x} cy={expr.eyeY + 1 + eyeLook.y} rx={expr.pupilRX} ry={expr.pupilRY} fill="#2A1F2D" className="pet-pupil" style={{ transition: 'cx 0.15s, cy 0.15s' }} />
              <circle cx={115 + expr.pupilOffset + eyeLook.x} cy={expr.eyeY - 4 + eyeLook.y} r={expr.highlightR} fill="white" />
              <circle cx={124 + expr.pupilOffset + eyeLook.x * 0.5} cy={expr.eyeY + 3 + eyeLook.y * 0.5} r="2" fill="white" opacity="0.6" />
            </g>
          )}

          {/* 腮红 */}
          <ellipse cx="60" cy="100" rx="10" ry="6" fill="#FFB0B8" opacity={isHappy ? "0.7" : "0.4"} className="pet-blush" />
          <ellipse cx="140" cy="100" rx="10" ry="6" fill="#FFB0B8" opacity={isHappy ? "0.7" : "0.4"} className="pet-blush" />

          {/* 鼻子 */}
          <path d="M97 102 L100 106 L103 102 Z" fill="#FF8A9A" className="pet-nose" />

          {/* 嘴巴 */}
          {expr.mouthOpen ? (
            <g className="pet-mouth-open">
              <ellipse cx="100" cy="114" rx="8" ry="6" fill="#FF7085" />
              <ellipse cx="100" cy="111" rx="8" ry="4" fill={colors.secondary} />
              <ellipse cx="100" cy="116" rx="4" ry="2.5" fill="#FF5070" />
            </g>
          ) : expr.sadMouth ? (
            <path d="M92 112 Q100 107 108 112" stroke="#9A7A6A" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          ) : (
            <g>
              <line x1="100" y1="106" x2="100" y2="109" stroke="#9A7A6A" strokeWidth="1.2" strokeLinecap="round" />
              <path d="M93 110 Q97 114 100 109" stroke="#9A7A6A" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              <path d="M100 109 Q103 114 107 110" stroke="#9A7A6A" strokeWidth="1.5" strokeLinecap="round" fill="none" />
            </g>
          )}

          {/* 胡须 — driven by extras */}
          {extras.includes('whiskers') && (
            <g className="pet-whiskers">
              <line x1="58" y1="95" x2="28" y2="90" stroke="#B0A090" strokeWidth="1" className="whisker wl1" />
              <line x1="56" y1="102" x2="24" y2="103" stroke="#B0A090" strokeWidth="1" className="whisker wl2" />
              <line x1="57" y1="108" x2="26" y2="114" stroke="#B0A090" strokeWidth="1" className="whisker wl3" />
              <line x1="142" y1="95" x2="172" y2="90" stroke="#B0A090" strokeWidth="1" className="whisker wr1" />
              <line x1="144" y1="102" x2="176" y2="103" stroke="#B0A090" strokeWidth="1" className="whisker wr2" />
              <line x1="143" y1="108" x2="174" y2="114" stroke="#B0A090" strokeWidth="1" className="whisker wr3" />
            </g>
          )}

          {/* 成长阶段装饰 — careQuality 影响外观华丽度 */}
          {stageConfig.decoration === 'bow' && (
            <g className="pet-decoration-bow">
              <circle cx="145" cy="58" r={careQuality === 'excellent' ? 6 : 5} fill={careQuality === 'poor' ? '#C4A5A5' : '#FF8AAE'} />
              <path d="M135 54 Q140 58 135 62" fill={careQuality === 'poor' ? '#C4A5A5' : '#FF8AAE'} />
              <path d="M155 54 Q150 58 155 62" fill={careQuality === 'poor' ? '#C4A5A5' : '#FF8AAE'} />
              {careQuality === 'excellent' && <circle cx="145" cy="58" r="2" fill="#FFD700" opacity="0.8"><animate attributeName="opacity" values="0.4;1;0.4" dur="1.5s" repeatCount="indefinite" /></circle>}
            </g>
          )}
          {stageConfig.decoration === 'scarf' && (
            <g className="pet-decoration-scarf">
              <path d="M58 128 Q100 140 142 128 Q140 136 100 144 Q60 136 58 128 Z"
                fill={careQuality === 'excellent' ? '#FFD700' : careQuality === 'poor' ? '#8A8A8A' : '#5B9BD5'} opacity="0.85" />
              <path d="M108 138 L115 155 L105 155 Z"
                fill={careQuality === 'excellent' ? '#FFC000' : careQuality === 'poor' ? '#7A7A7A' : '#5B9BD5'} opacity="0.7" />
              {careQuality === 'excellent' && <>
                <circle cx="80" cy="133" r="2" fill="#fff" opacity="0.7"><animate attributeName="opacity" values="0.3;0.9;0.3" dur="2s" repeatCount="indefinite" /></circle>
                <circle cx="120" cy="133" r="2" fill="#fff" opacity="0.7"><animate attributeName="opacity" values="0.3;0.9;0.3" dur="2s" begin="0.6s" repeatCount="indefinite" /></circle>
              </>}
            </g>
          )}
          {stageConfig.decoration === 'crown' && (
            <g className="pet-decoration-crown">
              {careQuality === 'excellent' ? (<>
                <path d="M74 38 L80 22 L90 32 L100 18 L110 32 L120 22 L126 38 Z" fill="#FFD700" />
                <path d="M74 38 L126 38 L124 44 L76 44 Z" fill="#FFC000" />
                <circle cx="100" cy="28" r="3.5" fill="#FF4444"><animate attributeName="r" values="3;4;3" dur="2s" repeatCount="indefinite" /></circle>
                <circle cx="85" cy="32" r="2.5" fill="#44DDFF"><animate attributeName="opacity" values="0.6;1;0.6" dur="1.5s" repeatCount="indefinite" /></circle>
                <circle cx="115" cy="32" r="2.5" fill="#44DDFF"><animate attributeName="opacity" values="0.6;1;0.6" dur="1.5s" begin="0.5s" repeatCount="indefinite" /></circle>
                {/* sparkle particles */}
                <text x="68" y="20" fontSize="8" opacity="0.6"><animate attributeName="opacity" values="0;0.8;0" dur="2s" repeatCount="indefinite" />✦</text>
                <text x="128" y="24" fontSize="6" opacity="0.4"><animate attributeName="opacity" values="0;0.6;0" dur="2.5s" begin="0.7s" repeatCount="indefinite" />✦</text>
              </>) : careQuality === 'poor' ? (<>
                <path d="M78 40 L82 28 L92 34 L100 24 L108 34 L118 28 L122 40 Z" fill="#B0B0B0" />
                <path d="M78 40 L122 40 L120 44 L80 44 Z" fill="#999" />
              </>) : (<>
                <path d="M74 38 L80 22 L90 32 L100 18 L110 32 L120 22 L126 38 Z" fill="#FFD700" />
                <path d="M74 38 L126 38 L124 44 L76 44 Z" fill="#FFC000" />
                <circle cx="100" cy="28" r="3" fill="#FF6B6B" />
                <circle cx="85" cy="32" r="2" fill="#7ECBFF" />
                <circle cx="115" cy="32" r="2" fill="#7ECBFF" />
              </>)}
            </g>
          )}

          {/* 生病脸色 */}
          {isSick && (
            <g>
              <ellipse cx="100" cy="90" rx="54" ry="54" fill="#98D888" opacity="0.12" />
              <path d="M87 112 Q93 115 100 112 Q107 115 113 112" stroke="#7A9A6A" strokeWidth="1.5" strokeLinecap="round" fill="none" />
            </g>
          )}
        </g>

        {/* 睡觉 Zzz */}
        {isSleeping && (
          <g className="pet-zzz">
            <text x="142" y="58" fontSize="16" fill="#9A8A7A" fontFamily="serif" fontWeight="bold" className="zzz z1">Z</text>
            <text x="154" y="40" fontSize="13" fill="#9A8A7A" fontFamily="serif" fontWeight="bold" className="zzz z2">z</text>
            <text x="163" y="26" fontSize="10" fill="#9A8A7A" fontFamily="serif" fontWeight="bold" className="zzz z3">z</text>
          </g>
        )}

        {/* 吃东西 */}
        {animation === 'eat' && (
          <g className="pet-food">
            <ellipse cx="100" cy="125" rx="8" ry="6" fill="#FF6B6B" />
            <circle cx="95" cy="122" r="2.5" fill="#FFE066" />
            <circle cx="106" cy="121" r="2" fill="#FFE066" />
            <circle cx="100" cy="120" r="1.5" fill="#90D080" />
          </g>
        )}

        {/* 走路灰尘 */}
        {animation === 'walk' && (
          <g className="pet-dust">
            <circle cx="70" cy="208" r="3" fill="#D0C8C0" className="dust d1" />
            <circle cx="80" cy="210" r="2" fill="#D0C8C0" className="dust d2" />
            <circle cx="130" cy="208" r="2.5" fill="#D0C8C0" className="dust d3" />
          </g>
        )}

        {/* 受伤心碎 */}
        {animation === 'sad' && (
          <g className="pet-sad-drops">
            <text x="68" y="78" fontSize="8" className="sad-drop sd1" fill="#7AC0E8">💧</text>
            <text x="128" y="80" fontSize="7" className="sad-drop sd2" fill="#7AC0E8">💧</text>
          </g>
        )}
      </svg>
    </div>
  );
}

function getBodyShapeScale(shape: string): number {
  switch (shape) {
    case 'small_round': return 0.85;
    case 'tall_slim': return 1.05;
    case 'fluffy': return 1.1;
    default: return 1;
  }
}

function renderTail(type: string, colors: { primary: string; accent: string }) {
  switch (type) {
    case 'curly':
      return <path d="M140 158 Q165 140 155 118 Q148 105 155 95 Q158 88 152 92" stroke={colors.primary} strokeWidth="8" strokeLinecap="round" fill="none" />;
    case 'thin':
      return <path d="M142 158 Q162 140 160 110 Q159 100 155 98" stroke={colors.primary} strokeWidth="4" strokeLinecap="round" fill="none" />;
    case 'star':
      return (<>
        <path d="M142 158 Q165 135 162 108" stroke={colors.primary} strokeWidth="6" strokeLinecap="round" fill="none" />
        <polygon points="162,108 156,98 162,92 168,98" fill={colors.accent} />
      </>);
    case 'flame':
      return (<>
        <path d="M142 158 Q162 138 158 115" stroke={colors.primary} strokeWidth="7" strokeLinecap="round" fill="none" />
        <ellipse cx="158" cy="108" rx="8" ry="10" fill="#FF6B3D" opacity="0.8">
          <animate attributeName="ry" values="10;12;10" dur="0.8s" repeatCount="indefinite" />
        </ellipse>
        <ellipse cx="158" cy="105" rx="4" ry="6" fill="#FFAA33" opacity="0.9" />
      </>);
    case 'fluffy':
    default:
      return <path d="M142 158 Q172 135 168 102 Q166 88 158 96" stroke={colors.primary} strokeWidth="8" strokeLinecap="round" fill="none" />;
  }
}

function renderEars(type: string, colors: { primary: string }, microAnim: string) {
  const earAnimStyle = microAnim === 'ear-twitch' ? { transformOrigin: '58px 48px', animation: 'ear-micro-twitch 0.3s ease-in-out 2' } : undefined;
  switch (type) {
    case 'floppy':
      return (
        <g className="pet-ears-floppy">
          <g className="pet-ear-left" style={microAnim === 'ear-twitch' ? { transformOrigin: '58px 72px', animation: 'ear-micro-twitch 0.3s ease-in-out 2' } : undefined}>
            <ellipse cx="58" cy="72" rx="17" ry="24" fill={colors.primary} transform="rotate(-20 58 72)" />
            <ellipse cx="58" cy="76" rx="11" ry="16" fill="#FFB0B8" transform="rotate(-20 58 76)" />
          </g>
          <g className="pet-ear-right">
            <ellipse cx="142" cy="72" rx="17" ry="24" fill={colors.primary} transform="rotate(20 142 72)" />
            <ellipse cx="142" cy="76" rx="11" ry="16" fill="#FFB0B8" transform="rotate(20 142 76)" />
          </g>
        </g>
      );
    case 'round':
      return (
        <>
          <g className="pet-ear-left" style={earAnimStyle}>
            <ellipse cx="62" cy="52" rx="16" ry="18" fill={colors.primary} />
            <ellipse cx="62" cy="54" rx="10" ry="12" fill="#FFB0B8" />
          </g>
          <g className="pet-ear-right">
            <ellipse cx="138" cy="52" rx="16" ry="18" fill={colors.primary} />
            <ellipse cx="138" cy="54" rx="10" ry="12" fill="#FFB0B8" />
          </g>
        </>
      );
    case 'long':
      return (
        <>
          <g className="pet-ear-left" style={earAnimStyle}>
            <ellipse cx="54" cy="52" rx="12" ry="30" fill={colors.primary} transform="rotate(-10 54 52)" />
            <ellipse cx="54" cy="55" rx="7" ry="22" fill="#FFB0B8" transform="rotate(-10 54 55)" />
          </g>
          <g className="pet-ear-right">
            <ellipse cx="146" cy="52" rx="12" ry="30" fill={colors.primary} transform="rotate(10 146 52)" />
            <ellipse cx="146" cy="55" rx="7" ry="22" fill="#FFB0B8" transform="rotate(10 146 55)" />
          </g>
        </>
      );
    case 'horns':
      return (
        <>
          <g className="pet-ear-left" style={earAnimStyle}>
            <path d="M65 68 Q55 35 48 22" stroke={colors.primary} strokeWidth="7" strokeLinecap="round" fill="none" />
          </g>
          <g className="pet-ear-right">
            <path d="M135 68 Q145 35 152 22" stroke={colors.primary} strokeWidth="7" strokeLinecap="round" fill="none" />
          </g>
        </>
      );
    case 'pointed':
    default:
      return (
        <>
          <g className="pet-ear-left" style={earAnimStyle}>
            <polygon points="58,72 44,24 84,60" fill={colors.primary} />
            <polygon points="60,66 50,34 78,60" fill="#FFB0B8" />
          </g>
          <g className="pet-ear-right">
            <polygon points="142,72 156,24 116,60" fill={colors.primary} />
            <polygon points="140,66 150,34 122,60" fill="#FFB0B8" />
          </g>
        </>
      );
  }
}

interface Expression {
  eyeY: number;
  eyeRX: number;
  eyeRY: number;
  pupilRX: number;
  pupilRY: number;
  pupilOffset: number;
  highlightR: number;
  happyEyes: boolean;
  mouthOpen: boolean;
  sadMouth: boolean;
}

function getMoodIdleAnim(mood: Mood): AnimationName {
  switch (mood) {
    case 'hungry': return 'sad';
    case 'sad': return 'sad';
    case 'sick': return 'sick';
    case 'sleepy':
    case 'tired': return 'stretch';
    case 'happy':
    case 'excited': return 'happy';
    case 'curious': return 'explore_out';
    default: return 'idle';
  }
}

function getExpression(animation: AnimationName, eyeType?: string): Expression {
  const eyeScale = eyeType === 'big_sparkle' ? { rx: 14, ry: 16, pRX: 8, pRY: 9, h: 4.5 }
    : eyeType === 'narrow' ? { rx: 10, ry: 10, pRX: 6, pRY: 6, h: 2.5 }
    : eyeType === 'sleepy' ? { rx: 11, ry: 10, pRX: 6, pRY: 7, h: 3 }
    : { rx: 12, ry: 14, pRX: 7, pRY: 8, h: 3.5 };
  const base: Expression = {
    eyeY: 86, eyeRX: eyeScale.rx, eyeRY: eyeScale.ry,
    pupilRX: eyeScale.pRX, pupilRY: eyeScale.pRY, pupilOffset: 0,
    highlightR: eyeScale.h,
    happyEyes: false, mouthOpen: false, sadMouth: false,
  };

  switch (animation) {
    case 'happy':
    case 'happy_squint':
    case 'nuzzle':
    case 'purr':
      return { ...base, happyEyes: true };
    case 'eat':
      return { ...base, eyeRY: 11, eyeRX: 10, mouthOpen: true };
    case 'sad':
      return { ...base, eyeY: 89, eyeRY: 11, eyeRX: 10, pupilRY: 6, pupilRX: 6, sadMouth: true };
    case 'sick':
      return { ...base, eyeY: 89, eyeRY: 9, eyeRX: 9, pupilRY: 5, pupilRX: 5, sadMouth: true, highlightR: 2 };
    case 'walk':
    case 'explore_out':
      return { ...base, pupilOffset: 4, eyeRY: 13 };
    case 'explore_back':
      return { ...base, pupilOffset: -4, eyeRY: 13 };
    case 'jump_surprise':
    case 'dizzy':
      return { ...base, eyeRX: 14, eyeRY: 16, pupilRX: 5, pupilRY: 5, highlightR: 4.5 };
    case 'shy':
      return { ...base, eyeRY: 10, pupilOffset: 2 };
    case 'stretch':
      return { ...base, eyeRY: 10, eyeRX: 10 };
    default:
      return base;
  }
}

function getBodyAnimation(animation: AnimationName): string {
  switch (animation) {
    case 'idle': return 'pet-anim-breathe';
    case 'happy':
    case 'happy_squint': return 'pet-anim-bounce';
    case 'nuzzle':
    case 'purr': return 'pet-anim-nuzzle';
    case 'sleep': return 'pet-anim-sleep';
    case 'eat': return 'pet-anim-eat';
    case 'walk':
    case 'explore_out': return 'pet-anim-walk';
    case 'explore_back': return 'pet-anim-trot';
    case 'sad': return 'pet-anim-sad';
    case 'sick': return 'pet-anim-sick';
    case 'jump_surprise': return 'pet-anim-jump';
    case 'wiggle':
    case 'roll_over': return 'pet-anim-wiggle';
    case 'stretch': return 'pet-anim-stretch';
    case 'shy': return 'pet-anim-shy';
    default: return 'pet-anim-breathe';
  }
}
