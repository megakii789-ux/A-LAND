import '../../InteractiveGames/StorybookPanels.css';
import React, { useState, useRef, useEffect } from 'react';
import {
  Award,
  X,
  Volume2,
  Lock,
  Footprints
} from 'lucide-react';
import { useOptionalApp } from '../../../context/AppContext';
import { MedalRecord } from '../../../types';
import { sounds } from '../../../utils/sound';
import { speechNarrator } from '../../../utils/speech';
import { Interactive3DMedalToken } from '../../common/Interactive3DMedalToken';
import { ANIMAL_COMPANIONS } from '../../../domain/personalization';
import { buildOffscreenPactItems, loadStampedPactIds, toggleStampedPactId } from '../../../domain/companions/companionEchoHelper';
import { useModalReliability, renderStorybookPageFooter } from '../../common/StorybookPageDeck';
import { useReducedMotionFlag } from '../../common/StorybookStageShell';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const MedalsModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const app = useOptionalApp();
  const reducedMotion = useReducedMotionFlag();
  const [filterType, setFilterType] = useState<'all' | 'sun' | 'rain'>('all');
  const [selectedMedal, setSelectedMedal] = useState<MedalRecord | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [deckPage, setDeckPage] = useState<0 | 1>(0);
  const canPersist = Boolean(app?.saveLocal) && !Boolean(app?.isDemoMode);
  const [stampedIds, setStampedIds] = useState(() => loadStampedPactIds(canPersist));
  useEffect(() => {
    setStampedIds(loadStampedPactIds(canPersist));
    const wipe = () => setStampedIds([]);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('qy:caregiver-storage-wiped', wipe);
    return () => { if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') window.removeEventListener('qy:caregiver-storage-wiped', wipe); };
  }, [canPersist, isOpen]);
  useEffect(() => {
    if (!isOpen) setDeckPage(0);
  }, [isOpen]);
  const changePage = (page: 0 | 1) => {
    if (page === deckPage) return;
    speechNarrator.stop();
    if (!app?.isMuted) sounds.playPaperFold?.();
    setDeckPage(page);
  };
  const close = () => { speechNarrator.stop(); setDeckPage(0); onClose(); };

  useModalReliability({
    isOpen: isOpen && Boolean(app),
    onClose: close,
    scrollRef,
    pageKey: `${deckPage}-${filterType}-${selectedMedal?.id ?? 'overview'}`
  });

  if (!isOpen || !app) return null;
  const { medals } = app;
  const companion = ANIMAL_COMPANIONS[app.personalization?.companionId || 'guoguo_squirrel'] || ANIMAL_COMPANIONS.guoguo_squirrel;
  const pactItems = buildOffscreenPactItems(app.completedLeaves ?? [], medals);

  const filteredMedals = medals.filter(m => {
    if (filterType === 'all') return true;
    return m.type === filterType;
  });

  const sunCount = medals.filter(m => m.type === 'sun' && m.unlocked).length;
  const rainCount = medals.filter(m => m.type === 'rain' && m.unlocked).length;
  const activeSelectedMedal = selectedMedal ?? medals.find(m => m.unlocked) ?? medals[0] ?? null;

  const handleSpeakMedal = (medal: MedalRecord) => {
    if (app.isMuted) return;
    const unlockedText = `你获得了${medal.type === 'sun' ? '阳光徽章' : '雨滴徽章'}：${medal.title}。${medal.description}。${companion.name}对你说：${medal.meaning}。离屏小任务：${medal.offscreenAction}`;
    const text = medal.unlocked ? unlockedText : `这枚徽章还没有点亮：${medal.title}。${companion.name}陪你慢慢探索，不用着急。`;
    speechNarrator.speak(text, undefined, undefined, { speakerId: companion.id, sceneId: 'starlight_medals' });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="晴雨印记徽章馆"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-book-surface fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/55 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
    >
      <div
        data-reduced-motion={reducedMotion ? 'true' : 'false'}
        className="qy-book-cover qy-storybook-parchment qy-paper-cream qy-3d-book-stack qy-landscape-scroll-modal bg-[var(--qy-ochre-bg)]/95 border-2 border-[var(--qy-ochre-border)] rounded-[32px] max-w-2xl w-full shadow-[var(--qy-shadow-lift-3)] relative my-auto animate-in zoom-in-95 duration-200 motion-reduce:animate-none text-[var(--qy-pebble-ink)] max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Header (Anchored) */}
        <div className="shrink-0 px-4 pt-4 pb-3 sm:px-7 sm:pt-6 border-b border-[var(--qy-ochre-border)]/45 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="qy-3d-standee w-12 h-12 rounded-2xl bg-[#F8F0DF] border border-[#CFA66B] text-[var(--qy-ochre-ink)] flex items-center justify-center shadow-inner shrink-0">
              <Award className="w-6 h-6 text-[#A66E2E]" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-black text-[var(--qy-pebble-ink)]">
                  晴雨印记徽章馆
                </h3>
                <span className="text-xs bg-[var(--qy-ochre-bg)]/80 text-[var(--qy-ochre-ink)] px-2.5 py-0.5 rounded-full font-bold">
                  阳光与雨滴的脚印
                </span>
              </div>
              <p className="text-xs text-[var(--qy-pebble-ink)] mt-0.5">
                没有竞争与排名。阳光记录你的思考行动，雨滴赞美你接纳情绪的真实勇气！
              </p>
            </div>
          </div>
          <button
            onClick={close}
            className="qy-3d-clay-pill motion-reduce:transition-none min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none text-[var(--qy-pebble-ink)] qy-glass-wood p-2 rounded-full hover:bg-[var(--qy-ochre-bg)] shrink-0 cursor-pointer flex items-center justify-center"
            aria-label="关闭徽章馆"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div ref={scrollRef} className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto px-4 sm:px-7 pt-4 pb-6">

        <div className="flex gap-2 mb-4">
          <button
            type="button"
            data-testid="medals-tab-wall-btn"
            aria-pressed={deckPage === 0}
            onClick={() => changePage(0)}
            className={`qy-3d-wood-tile flex-1 min-h-[56px] min-w-[56px] rounded-xl p-2 font-bold text-sm border-2 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none ${deckPage === 0 ? 'bg-[var(--qy-ochre-bg)] border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)]' : 'qy-glass-wood border-[var(--qy-pebble-border)]'}`}
          >
            晴雨徽章墙
          </button>
          <button
            type="button"
            data-testid="medals-tab-pacts-btn"
            aria-pressed={deckPage === 1}
            onClick={() => changePage(1)}
            className={`qy-3d-wood-tile flex-1 min-h-[56px] min-w-[56px] rounded-xl p-2 font-bold text-sm border-2 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none ${deckPage === 1 ? 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]' : 'qy-glass-wood border-[var(--qy-pebble-border)]'}`}
          >
            现实小约定
          </button>
        </div>
        {deckPage === 0 ? <div>
        {/* Counter Summary Bar */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="bg-[var(--qy-paper-cream-0)] p-3.5 rounded-2xl border-2 border-[var(--qy-ochre-border)] shadow-xs flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--qy-ochre-bg)] flex items-center justify-center text-xl">
                ☀️
              </div>
              <div>
                <span className="text-xs font-bold text-[var(--qy-pebble-ink)] block">阳光勋章</span>
                <span className="text-xs text-[var(--qy-pebble-ink)]">照亮想法与行动</span>
              </div>
            </div>
            <span className="text-lg font-black text-[var(--qy-ochre-ink)]">
              {sunCount} 枚
            </span>
          </div>

          <div className="bg-[var(--qy-paper-cream-0)] p-3.5 rounded-2xl border-2 border-[var(--qy-twilight-border)] shadow-xs flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--qy-twilight-bg)] flex items-center justify-center text-xl">
                💧
              </div>
              <div>
                <span className="text-xs font-bold text-[var(--qy-pebble-ink)] block">雨滴勋章</span>
                <span className="text-xs text-[var(--qy-pebble-ink)]">诚实接纳与温柔陪伴</span>
              </div>
            </div>
            <span className="text-lg font-black text-[var(--qy-twilight-ink)]">
              {rainCount} 枚
            </span>
          </div>
        </div>

        {/* Filter Tabs - min-h-[56px] */}
        <div className="flex gap-2 p-1.5 bg-[var(--qy-ochre-bg)]/70 rounded-2xl mb-5 text-sm sm:text-base font-black">
          <button
            onClick={() => {
              sounds.playWoodLatch?.();
              setFilterType('all');
            }}
            className={`qy-3d-wood-tile motion-reduce:transition-none min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none flex-1 min-h-[56px] py-2 rounded-xl cursor-pointer ${
              filterType === 'all'
                ? 'bg-[var(--qy-paper-cream-0)] text-[var(--qy-pebble-ink)] border border-[var(--qy-ochre-border)]'
                : 'bg-[var(--qy-paper-cream-1)]/70 text-[var(--qy-pebble-ink)]/80 hover:bg-[var(--qy-paper-cream-0)]/85'
            }`}
            aria-label="查看全部徽章"
          >
            全部 ({medals.length})
          </button>

          <button
            onClick={() => {
              sounds.playWoodLatch?.();
              setFilterType('sun');
            }}
            className={`qy-3d-wood-tile motion-reduce:transition-none min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none flex-1 min-h-[56px] py-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer ${
              filterType === 'sun'
                ? 'bg-[var(--qy-ochre-ink)] text-[var(--qy-paper-cream-0)]'
                : 'bg-[var(--qy-paper-cream-1)]/70 text-[var(--qy-ochre-ink)] hover:bg-[var(--qy-paper-cream-0)]/85'
            }`}
            aria-label="查看阳光勋章"
          >
            <span>☀️ 阳光 ({sunCount})</span>
          </button>

          <button
            onClick={() => {
              sounds.playWoodLatch?.();
              setFilterType('rain');
            }}
            className={`qy-3d-wood-tile motion-reduce:transition-none min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none flex-1 min-h-[56px] py-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer ${
              filterType === 'rain'
                ? 'bg-[var(--qy-twilight-ink)] text-[var(--qy-paper-cream-0)]'
                : 'bg-[var(--qy-paper-cream-1)]/70 text-[var(--qy-twilight-ink)] hover:bg-[var(--qy-paper-cream-0)]/85'
            }`}
            aria-label="查看雨滴勋章"
          >
            <span>💧 雨滴 ({rainCount})</span>
          </button>
        </div>

        {/* Medals Grid - >=56px/80px touch cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {filteredMedals.map((m) => {
            const isSun = m.type === 'sun';
            return (
              <button
                key={m.id}
                onClick={() => {
                  sounds.playWoodClack?.();
                  setSelectedMedal(m);
                  if (!m.unlocked) {
                    handleSpeakMedal(m);
                  }
                }}
                className={`qy-3d-wood-tile motion-reduce:transition-none min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none min-h-[118px] p-3.5 rounded-3xl border-2 flex flex-col justify-between text-center cursor-pointer ${
                  m.unlocked
                    ? isSun
                      ? 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-ochre-border)]'
                      : 'bg-[var(--qy-paper-cream-0)] border-[var(--qy-twilight-border)]'
                    : 'bg-[var(--qy-pebble-bg)]/75 border-[var(--qy-pebble-border)] opacity-85'
                } ${activeSelectedMedal?.id === m.id ? 'ring-2 ring-[#CFA66B]' : ''}`}
                aria-label={`${m.title}：${m.unlocked ? '已点亮' : '待探索'}`}
              >
                <div>
                  <div className="qy-3d-standee w-12 h-12 mx-auto my-1 rounded-full flex items-center justify-center bg-[#F8F0DF]/70 border border-[#CBBBA0]/80">
                    {m.unlocked ? (
                      <span className="text-2xl">{m.emoji}</span>
                    ) : (
                      <Lock className="w-5 h-5 text-[#6C6359]" aria-hidden="true" />
                    )}
                  </div>
                  <h4 className="text-base font-black text-[var(--qy-pebble-ink)] mt-1">
                    {m.title}
                  </h4>
                  <p className="text-xs text-[var(--qy-pebble-ink)] mt-1 line-clamp-2 leading-snug font-medium">
                    {m.unlocked ? m.description : '在探索中发现它'}
                  </p>
                </div>

                <div className="mt-2 pt-2 border-t border-[var(--qy-pebble-border)] flex items-center justify-center text-xs font-bold">
                  {m.unlocked ? (
                    <span className={isSun ? 'text-[var(--qy-ochre-ink)]' : 'text-[var(--qy-twilight-ink)]'}>
                      ✓ 已点亮 · 点击看
                    </span>
                  ) : (
                    <span className="text-[var(--qy-pebble-ink)]">待解锁</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Details Card Showcase (always visible 3D interactive showcase for activeSelectedMedal) */}
        {activeSelectedMedal ? (
          <div className="mt-5 p-5 qy-glass-wood qy-3d-book-stack rounded-3xl border-2 border-[var(--qy-ochre-border)] shadow-lg animate-in fade-in motion-reduce:animate-none space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-4xl">{activeSelectedMedal.emoji}</span>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-xl font-black text-[var(--qy-pebble-ink)]">
                      {activeSelectedMedal.title}
                    </h4>
                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                      activeSelectedMedal.type === 'sun'
                        ? 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)]'
                        : 'bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)]'
                    }`}>
                      {activeSelectedMedal.type === 'sun' ? '☀️ 阳光勋章' : '💧 雨滴勋章'}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base text-[var(--qy-pebble-ink)] mt-1 font-medium">
                    {activeSelectedMedal.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => handleSpeakMedal(activeSelectedMedal)}
                  className="qy-3d-clay-pill motion-reduce:transition-none focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none p-2 rounded-xl bg-[var(--qy-paper-cream-0)] text-[var(--qy-ochre-ink)] hover:bg-[var(--qy-ochre-bg)] border border-[var(--qy-ochre-border)]/70 min-w-[56px] min-h-[56px] flex items-center justify-center cursor-pointer"
                  title={`朗读${companion.name}的话`}
                  aria-label={`朗读${companion.name}的话`}
                >
                  <Volume2 className="w-5 h-5" />
                </button>
                {selectedMedal ? (
                  <button
                    onClick={() => setSelectedMedal(null)}
                    className="qy-3d-clay-pill focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none p-2 bg-[var(--qy-paper-cream-0)] text-[var(--qy-pebble-ink)] hover:bg-[var(--qy-pebble-bg)] border border-[var(--qy-pebble-border)]/70 rounded-xl min-w-[56px] min-h-[56px] flex items-center justify-center cursor-pointer"
                    title="收起详情"
                    aria-label="收起详情"
                  >
                    ✕
                  </button>
                ) : null}
              </div>
            </div>

            {/* 3D 物理触感印记展示台 (.qy-3d-diorama-stage + .qy-3d-diorama-plane) */}
            <div
              data-testid="medal-3d-token-showcase"
              data-3d-stage="true"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              className="qy-3d-diorama-stage touch-pan-y relative overflow-hidden rounded-2xl border-2 border-[var(--qy-ochre-border)]/80 bg-[var(--qy-paper-cream-0)]/95 p-4"
            >
              <div className="qy-3d-diorama-plane relative flex flex-col items-center justify-center space-y-2">
                <div
                  aria-hidden="true"
                  className="qy-3d-backdrop pointer-events-none absolute inset-0 rounded-[inherit] bg-radial from-[#F8F0DF]/75 via-[#F3EEE3]/45 to-transparent"
                />
                <span className="qy-3d-foreground relative z-10 text-xs font-black text-[#6C6359]">
                  ✨ 点击或拖动徽章可翻转把玩
                </span>
                <div className="qy-3d-standee relative z-10 py-1">
                  <Interactive3DMedalToken
                    frontIcon={activeSelectedMedal.emoji}
                    frontTitle={activeSelectedMedal.title}
                    frontSubtitle={activeSelectedMedal.type === 'sun' ? '☀️ 阳光思考印记' : '💧 雨滴接纳印记'}
                    backDescription={activeSelectedMedal.meaning}
                    backAffirmation={activeSelectedMedal.offscreenAction}
                    size="md"
                    variant={activeSelectedMedal.type === 'sun' ? 'gold' : 'sky'}
                    isUnlocked={activeSelectedMedal.unlocked}
                    interactiveInspect={true}
                  />
                </div>
                <div
                  aria-hidden="true"
                  className="qy-3d-foreground w-40 h-2.5 rounded-full bg-linear-to-r from-transparent via-[#9A7B5C]/30 to-transparent"
                />
              </div>
            </div>

            <div className="p-4 bg-[var(--qy-ochre-bg)] rounded-2xl border border-[var(--qy-ochre-border)] text-sm sm:text-base text-[var(--qy-pebble-ink)] space-y-1">
              <span className="font-black text-[var(--qy-ochre-ink)] block">🌿 {companion.name}悄悄话：</span>
              <p className="leading-relaxed font-medium">{activeSelectedMedal.meaning}</p>
            </div>

            <div className="p-4 bg-[var(--qy-moss-bg)] rounded-2xl border border-[var(--qy-moss-border)] text-sm sm:text-base text-[var(--qy-moss-ink)] flex items-start gap-2.5">
              <Footprints className="w-5 h-5 text-[var(--qy-moss-ink)] shrink-0 mt-0.5" />
              <div>
                <strong className="block font-black text-[var(--qy-moss-ink)]">离屏生活小尝试：</strong>
                <p className="font-medium mt-0.5">{activeSelectedMedal.offscreenAction}</p>
              </div>
            </div>
          </div>
        ) : null}

        </div> : (
          <section data-testid="medals-offscreen-pact-deck" className="space-y-3 mb-5">
            <h4 className="text-lg font-black text-[var(--qy-moss-ink)]">现实小约定</h4>
            <p className="text-sm">{companion.name}陪你挑一个想在现实里试试的小动作。想试就试，不盖章也没关系。</p>
            {pactItems.length === 0 ? (
              <p data-testid="medals-pacts-empty" className="qy-glass-wood rounded-2xl p-4 text-sm">这里还没有小约定。等你探索完一片故事叶子，或者点亮一枚徽章，再来看看吧。</p>
            ) : pactItems.map((item) => {
              const stamped = stampedIds.includes(item.id);
              return (
                <article key={item.id} className="qy-glass-wood rounded-2xl p-4 space-y-2 border border-[var(--qy-moss-border)]">
                  <h5 className="text-base font-bold">{item.icon} {item.title}</h5>
                  <p className="text-sm leading-relaxed">{item.actionText}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-label={`听${companion.name}读${item.title}`}
                      className="qy-3d-clay-pill qy-glass-wood rounded-xl px-3 min-h-[56px] min-w-[56px] flex items-center justify-center cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                      onClick={() => {
                        if (!app.isMuted) speechNarrator.speak(item.actionText, undefined, undefined, { speakerId: companion.id, sceneId: 'starlight_medals' });
                      }}
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      data-testid={`pact-stamp-btn-${item.id}`}
                      aria-pressed={stamped}
                      className={`qy-3d-clay-pill flex-1 min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none rounded-xl p-3 text-sm font-bold border-2 cursor-pointer ${stamped ? 'bg-[#DCEBD9] text-[var(--qy-moss-ink)] border-[#3B6E4C]' : 'bg-[var(--qy-moss-bg)] hover:bg-[#DCEBD9] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)]'}`}
                      onClick={() => {
                        setStampedIds(toggleStampedPactId(item.id, canPersist));
                        if (!app.isMuted) sounds.playPaperFold?.();
                      }}
                    >
                      {stamped ? '已盖上小树叶印章 🌿' : '我今天去现实里试一试'}
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}
        {renderStorybookPageFooter({ pageIndex: deckPage, pageCount: 2, onPrev: () => changePage(0), onNext: () => changePage(1), prevAriaLabel: '上一页 · 晴雨徽章墙', nextAriaLabel: '下一页 · 现实小约定', pageDotLabels: ['第 1 页：晴雨徽章墙', '第 2 页：现实小约定'] })}
        <div className="mt-5 pt-3 border-t border-[var(--qy-ochre-border)] text-center text-xs text-[var(--qy-pebble-ink)] font-medium">
          🌱 每一天你的感受都被温柔接纳，每一个小行动都是你在认真长大。
        </div>
        </div>
      </div>
    </div>
  );
};
