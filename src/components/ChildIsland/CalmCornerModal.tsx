import React, { useState, useEffect, useRef } from 'react';
import {
  Wind,
  Palette,
  Users,
  X,
  Heart,
  CheckCircle2
} from 'lucide-react';
import { sounds } from '../../utils/sound';
import { speechNarrator } from '../../utils/speech';
import {
  useModalReliability,
  renderStorybookPageFooter,
  DEFAULT_STORYBOOK_FALLBACK_PORTRAIT
} from '../common/StorybookPageDeck';
import { useReducedMotionFlag } from '../common/StorybookStageShell';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onRequestHug: () => void;
}

const CALM_CORNER_TABS = ['breathe', 'colors', 'adult'] as const;

export const CalmCornerModal: React.FC<Props> = ({ isOpen, onClose, onRequestHug }) => {
  const [calmTab, setCalmTab] = useState<'breathe' | 'colors' | 'adult'>('breathe');
  const [breathePhase, setBreathePhase] = useState<'inhale' | 'exhale'>('inhale');
  const [foundColors, setFoundColors] = useState<{ red: boolean; yellow: boolean; green: boolean }>({
    red: false,
    yellow: false,
    green: false
  });
  const [pinwheelSpinCount, setPinwheelSpinCount] = useState<number>(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotionFlag();

  useModalReliability({
    isOpen,
    onClose,
    scrollRef,
    pageKey: calmTab
  });

  useEffect(() => {
    if (!isOpen || calmTab !== 'breathe') return;

    const interval = setInterval(() => {
      setBreathePhase((prev) => {
        const next = prev === 'inhale' ? 'exhale' : 'inhale';
        const isInhale = next === 'inhale';
        const isSpeechActive =
          typeof speechNarrator.getSpeaking === 'function' ? speechNarrator.getSpeaking() : false;
        if (typeof sounds.playBreatheCoexisting === 'function') {
          sounds.playBreatheCoexisting(isInhale, isSpeechActive);
        } else {
          sounds.playBreathe(isInhale, isSpeechActive ? { duckFactor: 0.35, intensity: 0.9 } : undefined);
        }
        return next;
      });
    }, 4000);

    return () => clearInterval(interval);
  }, [isOpen, calmTab]);

  if (!isOpen) return null;

  const pageIndex = CALM_CORNER_TABS.indexOf(calmTab);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="绿草平静角"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-book-surface fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/55 backdrop-blur-sm p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        className="qy-paper-cream qy-landscape-scroll-modal border-2 border-[var(--qy-moss-border)] rounded-[32px] max-w-xl w-full shadow-[var(--qy-shadow-lift-3)] relative my-auto animate-in zoom-in-95 duration-200 text-[var(--qy-ink)] flex flex-col max-h-[92dvh] overflow-hidden"
      >
        {/* Header: Row 1 (Icon + Title + Close), Row 2 (Full-width Badge + Subtitle) */}
        <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3 border-b border-[var(--qy-moss-border)]/35 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-11 h-11 rounded-2xl bg-[var(--qy-moss-bg)] border border-[var(--qy-moss-border)] flex items-center justify-center text-[var(--qy-moss-ink)] shadow-inner shrink-0">
                <Wind className="w-5 h-5" />
              </div>
              <h3 className="text-[17px] sm:text-xl leading-snug font-bold text-[var(--qy-ink)] min-w-0 flex-1">
                绿草平静角
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="qy-3d-clay-pill w-14 h-14 min-w-[56px] min-h-[56px] shrink-0 focus-visible:ring-4 text-[var(--qy-pebble-ink)] hover:text-[var(--qy-ink)] p-2 rounded-full qy-glass-wood hover:bg-[var(--qy-moss-bg)] flex items-center justify-center cursor-pointer"
              aria-label="离开平静角"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] px-2.5 py-0.5 rounded-full font-bold shrink-0">
              无压力 · 随时可停
            </span>
            <p className="text-xs sm:text-sm text-[var(--qy-ink-muted)] leading-snug">
              深吸一口气，让心里的浪花慢慢平息
            </p>
          </div>
        </div>

        <div ref={scrollRef} className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 pb-6 space-y-5">

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-2 p-1.5 bg-[var(--qy-moss-bg)]/80 border border-[var(--qy-moss-border)]/70 rounded-2xl">
          <button
            type="button"
            onClick={() => {
              sounds.playWoodLatch?.();
              setCalmTab('breathe');
            }}
            className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] py-2 px-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              calmTab === 'breathe'
                ? 'bg-[var(--qy-paper-cream-0)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] ring-2 ring-[var(--qy-moss-border)]/45'
                : 'text-[var(--qy-pebble-ink)] hover:text-[var(--qy-ink)]'
            }`}
          >
            <Wind className="w-4 h-4 shrink-0" />
            <span>呼吸伙伴</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playWoodLatch?.();
              setCalmTab('colors');
            }}
            className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] py-2 px-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              calmTab === 'colors'
                ? 'bg-[var(--qy-paper-cream-0)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] ring-2 ring-[var(--qy-moss-border)]/45'
                : 'text-[var(--qy-pebble-ink)] hover:text-[var(--qy-ink)]'
            }`}
          >
            <Palette className="w-4 h-4 shrink-0" />
            <span>找三种颜色</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playWoodLatch?.();
              setCalmTab('adult');
            }}
            className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] py-2 px-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              calmTab === 'adult'
                ? 'bg-[var(--qy-paper-cream-0)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] ring-2 ring-[var(--qy-moss-border)]/45'
                : 'text-[var(--qy-pebble-ink)] hover:text-[var(--qy-ink)]'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>和大人一起做</span>
          </button>
        </div>

        {/* TAB 1: 呼吸伙伴 */}
        {calmTab === 'breathe' && (
          <div className="qy-page-turn-enter text-center py-3 space-y-5">
            <div
              data-3d-stage="true"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              className="qy-3d-diorama-stage touch-pan-y rounded-[28px] overflow-hidden bg-[var(--qy-moss-bg)]/45 border border-[var(--qy-moss-border)]/60 py-5 px-4"
            >
              <div className="qy-3d-diorama-plane relative w-52 h-52 mx-auto flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className={`qy-3d-backdrop absolute inset-0 rounded-full border border-[var(--qy-moss-border)]/45 transition-all duration-[4000ms] ease-in-out motion-reduce:transition-none ${
                    breathePhase === 'inhale'
                      ? 'scale-112 opacity-85'
                      : 'scale-92 opacity-50'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`qy-3d-midground absolute inset-2 rounded-full border-2 border-dashed transition-all duration-[4000ms] ease-in-out motion-reduce:transition-none ${
                    breathePhase === 'inhale'
                      ? 'scale-110 border-[#3B6E4C]/55 opacity-90'
                      : 'scale-95 border-[#8EB296]/40 opacity-60'
                  }`}
                />
                <div
                  className={`qy-3d-foreground w-36 h-36 rounded-full flex flex-col items-center justify-center transition-all duration-[4000ms] ease-in-out motion-reduce:transition-none border-2 shadow-lg ${
                    breathePhase === 'inhale'
                      ? 'scale-125 bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)]'
                      : 'scale-90 bg-[var(--qy-paper-cream-1)] border-[var(--qy-pebble-border)]'
                  }`}
                >
                  <span className="qy-3d-standee text-3xl mb-1">{breathePhase === 'inhale' ? '🐻' : '😴'}</span>
                  <span className="text-sm font-bold text-[var(--qy-moss-ink)] tracking-wider">
                    {breathePhase === 'inhale' ? '慢慢吸气...' : '缓缓呼气...'}
                  </span>
                  <span className="text-xs text-[var(--qy-moss-ink)] font-medium mt-0.5">肚子像气球</span>
                </div>
              </div>
            </div>

            <div className="max-w-xs mx-auto grid grid-cols-2 gap-2" aria-hidden="true">
              <div
                className={`rounded-full py-1 px-3 text-xs font-bold border transition-colors motion-reduce:transition-none ${
                  breathePhase === 'inhale'
                    ? 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]'
                    : 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)]'
                }`}
              >
                吸气 · 肚子鼓起
              </div>
              <div
                className={`rounded-full py-1 px-3 text-xs font-bold border transition-colors motion-reduce:transition-none ${
                  breathePhase === 'exhale'
                    ? 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]'
                    : 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)]'
                }`}
              >
                呼气 · 慢慢吹散
              </div>
            </div>

            <p className="qy-reading-body text-[var(--qy-pebble-ink)] max-w-sm mx-auto">
              跟随小熊的肚子慢慢呼吸。吸气时鼓起来，呼气时轻轻吹走烦恼。
            </p>

            <div
              data-testid="calm-pinwheel-toy"
              data-spin-step={pinwheelSpinCount}
              className="qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border border-[var(--qy-moss-border)] flex flex-col sm:flex-row items-center justify-between gap-3 text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-16 h-16 rounded-2xl border flex items-center justify-center p-1.5 shrink-0 transition-colors motion-reduce:transition-none ${
                    pinwheelSpinCount > 0
                      ? 'bg-[#F8F0DF] border-[#CFA66B] ring-2 ring-[#CFA66B]/45'
                      : 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-moss-border)]'
                  }`}
                >
                  <img
                    src="/visual-v2/storybook-v4/props/calm_rainbow_pinwheel.webp"
                    alt="七彩木柄吹气小风车"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallbackApplied === 'true') return;
                      img.dataset.fallbackApplied = 'true';
                      img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                    }}
                    style={reducedMotion ? undefined : { transform: `rotate(${pinwheelSpinCount * 144}deg)` }}
                    className="qy-3d-standee w-12 h-12 object-contain transition-transform duration-1000 ease-out motion-reduce:transition-none"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--qy-moss-ink)]">七彩木柄吹气小风车</div>
                  <p className="text-xs text-[var(--qy-pebble-ink)] mt-0.5">
                    {pinwheelSpinCount > 0
                      ? '小风车乘着长呼气慢慢转起来啦，肩膀松一松。'
                      : '呼气的时候点一下，吹转木柄小风车'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="calm-pinwheel-blow-btn"
                aria-label="轻轻吹一口气转风车"
                onClick={() => {
                  sounds.playPinwheelSpin?.();
                  setPinwheelSpinCount((prev) => prev + 1);
                }}
                className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-4 py-2.5 rounded-2xl bg-[var(--qy-moss-bg)] hover:bg-[#DCEBD9] border border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] text-xs sm:text-sm font-bold cursor-pointer shrink-0 flex items-center justify-center gap-1.5"
              >
                <Wind className="w-4 h-4 shrink-0" />
                <span>轻轻吹一口气转风车</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: 找三种颜色 (Grounding 接地技术) */}
        {calmTab === 'colors' && (
          <div className="qy-page-turn-enter py-2 space-y-4">
            <div className="qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border border-[var(--qy-moss-border)]">
              <p className="qy-reading-body font-medium text-[var(--qy-pebble-ink)]">
                把眼睛拉回房间里，找一找身边能看见的三种颜色：
              </p>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  sounds.playBell();
                  sounds.playWaterSplash?.();
                  setFoundColors((prev) => ({ ...prev, red: !prev.red }));
                }}
                className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] w-full p-3.5 rounded-2xl border-2 flex items-center justify-between cursor-pointer ${
                  foundColors.red
                    ? 'bg-[var(--qy-hibiscus-bg)] border-[var(--qy-hibiscus-border)] text-[var(--qy-hibiscus-ink)] ring-2 ring-[var(--qy-hibiscus-border)]/45'
                    : 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-5 h-5 rounded-full bg-[#C96A5B] inline-block shrink-0" />
                  <span className="text-sm font-bold">1. 找到一件红色的东西（点一下）</span>
                </div>
                {foundColors.red && <CheckCircle2 className="w-5 h-5 text-[var(--qy-hibiscus-ink)] shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  sounds.playBell();
                  sounds.playWaterSplash?.();
                  setFoundColors((prev) => ({ ...prev, yellow: !prev.yellow }));
                }}
                className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] w-full p-3.5 rounded-2xl border-2 flex items-center justify-between cursor-pointer ${
                  foundColors.yellow
                    ? 'bg-[var(--qy-ochre-bg)] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] ring-2 ring-[var(--qy-ochre-border)]/45'
                    : 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-5 h-5 rounded-full bg-[#D59C4B] inline-block shrink-0" />
                  <span className="text-sm font-bold">2. 找到一件黄色的东西（点一下）</span>
                </div>
                {foundColors.yellow && <CheckCircle2 className="w-5 h-5 text-[var(--qy-ochre-ink)] shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  sounds.playBell();
                  sounds.playWaterSplash?.();
                  setFoundColors((prev) => ({ ...prev, green: !prev.green }));
                }}
                className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] w-full p-3.5 rounded-2xl border-2 flex items-center justify-between cursor-pointer ${
                  foundColors.green
                    ? 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] ring-2 ring-[var(--qy-moss-border)]/45'
                    : 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-5 h-5 rounded-full bg-[#3B6E4C] inline-block shrink-0" />
                  <span className="text-sm font-bold">3. 找到一件绿色的东西（点一下）</span>
                </div>
                {foundColors.green && <CheckCircle2 className="w-5 h-5 text-[var(--qy-moss-ink)] shrink-0" />}
              </button>
            </div>

            <div
              data-testid="calm-pebble-balance-stack"
              className="qy-3d-book-stack flex items-center justify-center gap-3 p-3 rounded-2xl bg-[var(--qy-paper-cream-0)] border border-[var(--qy-pebble-border)]"
            >
              <svg viewBox="0 0 92 44" aria-hidden="true" className="w-22 h-10 shrink-0">
                <ellipse cx="46" cy="39" rx="34" ry="4" fill="#D9CFC0" />
                <ellipse
                  cx="46"
                  cy="33"
                  rx="22"
                  ry="6"
                  fill={foundColors.red ? '#C96A5B' : '#E7DCD0'}
                  stroke="#8E4337"
                  strokeWidth="1.2"
                />
                <ellipse
                  cx="46"
                  cy="22"
                  rx="16"
                  ry="5"
                  fill={foundColors.yellow ? '#D59C4B' : '#E7DCD0'}
                  stroke="#8C6239"
                  strokeWidth="1.2"
                />
                <ellipse
                  cx="46"
                  cy="12"
                  rx="11"
                  ry="4.2"
                  fill={foundColors.green ? '#3B6E4C' : '#E7DCD0'}
                  stroke="#254A33"
                  strokeWidth="1.2"
                />
              </svg>
              <span className="text-xs font-bold text-[var(--qy-pebble-ink)]">
                {[foundColors.red, foundColors.yellow, foundColors.green].some(Boolean)
                  ? '小鹅卵石正稳稳叠好，注意力慢慢回到安全的房间里啦。'
                  : '点选找到的颜色，把三颗小石子稳稳叠起来'}
              </span>
            </div>

            {foundColors.red && foundColors.yellow && foundColors.green ? (
              <div className="p-3 bg-[var(--qy-moss-bg)] border border-[var(--qy-moss-border)] rounded-2xl text-center text-xs sm:text-sm font-bold text-[var(--qy-moss-ink)] animate-in fade-in">
                🌿 你把注意力带回身边的真实世界啦！身体感觉松一点了吗？
              </div>
            ) : null}
          </div>
        )}

        {/* TAB 3: 和大人一起做 */}
        {calmTab === 'adult' && (
          <div className="qy-page-turn-enter py-2 space-y-4">
            <div className="qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border border-[var(--qy-moss-border)] space-y-3">
              <h4 className="qy-reading-lead font-bold text-[var(--qy-moss-ink)] flex items-center gap-2">
                <span>给身旁大人的共同调节卡</span>
              </h4>
              <ul className="text-sm text-[var(--qy-pebble-ink)] space-y-2 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-[var(--qy-moss-ink)] font-bold">•</span>
                  <span><strong>触觉锚定：</strong>把手轻轻放在孩子后背或肩膀上，一起慢慢呼吸。</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[var(--qy-moss-ink)] font-bold">•</span>
                  <span><strong>镜映肯定：</strong>温和地说：“我知道你现在不容易，我在这里陪着你。”</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[var(--qy-moss-ink)] font-bold">•</span>
                  <span><strong>喝一口温水：</strong>慢慢咽下一小口温水，帮身体自然放松。</span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {renderStorybookPageFooter({
          pageIndex,
          pageCount: CALM_CORNER_TABS.length,
          onPrev: () => {
            sounds.playClick();
            setCalmTab(CALM_CORNER_TABS[Math.max(0, pageIndex - 1)]);
          },
          onNext: () => {
            sounds.playClick();
            setCalmTab(CALM_CORNER_TABS[Math.min(CALM_CORNER_TABS.length - 1, pageIndex + 1)]);
          },
          prevAriaLabel: '上一页 · 平静角',
          nextAriaLabel: '下一页 · 平静角',
          pageDotLabels: ['第 1 页：呼吸伙伴', '第 2 页：找三种颜色', '第 3 页：和大人一起做']
        })}

        {/* Bottom actions */}
        <div className="pt-3 border-t border-[var(--qy-moss-border)]/50 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => {
              sounds.playWarmHug?.();
              onRequestHug();
              onClose();
            }}
            className="qy-3d-wood-tile min-h-[56px] min-w-[56px] flex-1 py-3 px-4 bg-[#B85F52] hover:bg-[#9E4E42] text-[#FAF7F0] font-bold rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Heart className="w-4 h-4 fill-[#FAF7F0]" />
            <span>去找一个你信任的大人抱一抱</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="qy-3d-clay-pill min-h-[56px] min-w-[56px] py-3 px-5 bg-[var(--qy-paper-cream-0)] border border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] hover:bg-[var(--qy-moss-bg)] font-bold rounded-2xl text-sm cursor-pointer"
          >
            我准备好返回小岛了
          </button>
        </div>
        </div>
      </div>
    </div>
  );
};
