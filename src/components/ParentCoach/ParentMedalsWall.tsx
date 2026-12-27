import React, { useState, useEffect, useRef } from 'react';
import {
  Award,
  ShieldCheck,
  Compass,
  Scale,
  Boxes,
  Heart,
  ListChecks,
  Sparkles,
  Lightbulb,
  CheckCircle2,
  Lock,
  ArrowRight,
  Info,
  Check,
  BookOpen
} from 'lucide-react';
import { ParentMedal, ParentMedalPosture } from '../../types';
import { Interactive3DCard } from '../common/Interactive3DCard';
import { Interactive3DMedalToken } from '../common/Interactive3DMedalToken';

interface Props {
  medals: ParentMedal[];
  onManualUnlock?: (medalId: string) => void;
  onNavigateTab?: (tab: 'observe' | 'pocketTips' | 'consistency' | 'huginbox') => void;
}

export const ParentMedalsWall: React.FC<Props> = ({
  medals,
  onManualUnlock,
  onNavigateTab
}) => {
  const [filter, setFilter] = useState<'all' | ParentMedalPosture>('all');
  const [selectedMedalId, setSelectedMedalId] = useState<string | null>(null);
  const [justCelebratedId, setJustCelebratedId] = useState<string | null>(null);
  const celebrateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (celebrateTimerRef.current !== null) {
        clearTimeout(celebrateTimerRef.current);
        celebrateTimerRef.current = null;
      }
    };
  }, []);

  const unlockedCount = medals.filter((m) => m.unlocked).length;
  const totalCount = medals.length;

  const filteredMedals = medals.filter((m) => {
    if (filter === 'all') return true;
    return m.posture === filter;
  });

  const selectedMedal = medals.find((m) => m.id === selectedMedalId) || medals[0];

  const getThemeStyles = (theme: ParentMedal['badgeTheme'], unlocked: boolean) => {
    if (!unlocked) {
      return {
        cardBg: 'bg-[#F6F3EC] border-[#DFD6C5] opacity-80',
        badgeBg: 'bg-[#EAE3D5] text-[#6C6359] border-[#DFD6C5]',
        badgeBorder: 'border-[#DFD6C5]',
        textColor: 'text-[#6C6359]',
        highlightText: 'text-[#5B5248]',
        glow: ''
      };
    }
    switch (theme) {
      case 'sky':
        return {
          cardBg: 'bg-[#FFFCF7] border-[var(--qy-twilight-border)] hover:border-[var(--qy-twilight-ink)]',
          badgeBg: 'bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] border-[var(--qy-twilight-border)]',
          badgeBorder: 'border-[var(--qy-twilight-border)]',
          textColor: 'text-[var(--qy-twilight-ink)]',
          highlightText: 'text-[var(--qy-twilight-ink)]',
          glow: ''
        };
      case 'emerald':
        return {
          cardBg: 'bg-[#FFFCF7] border-[var(--qy-moss-border)] hover:border-[var(--qy-moss-ink)]',
          badgeBg: 'bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)]',
          badgeBorder: 'border-[var(--qy-moss-border)]',
          textColor: 'text-[var(--qy-moss-ink)]',
          highlightText: 'text-[var(--qy-moss-ink)]',
          glow: ''
        };
      case 'amber':
        return {
          cardBg: 'bg-[#FFFCF7] border-[var(--qy-ochre-border)] hover:border-[var(--qy-ochre-ink)]',
          badgeBg: 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border-[var(--qy-ochre-border)]',
          badgeBorder: 'border-[var(--qy-ochre-border)]',
          textColor: 'text-[var(--qy-ochre-ink)]',
          highlightText: 'text-[var(--qy-ochre-ink)]',
          glow: ''
        };
      case 'rose':
        return {
          cardBg: 'bg-[#FFFCF7] border-[var(--qy-hibiscus-border)] hover:border-[var(--qy-hibiscus-ink)]',
          badgeBg: 'bg-[var(--qy-hibiscus-bg)] text-[var(--qy-hibiscus-ink)] border-[var(--qy-hibiscus-border)]',
          badgeBorder: 'border-[var(--qy-hibiscus-border)]',
          textColor: 'text-[var(--qy-hibiscus-ink)]',
          highlightText: 'text-[var(--qy-hibiscus-ink)]',
          glow: ''
        };
      case 'indigo':
        return {
          cardBg: 'bg-[#FFFCF7] border-[var(--qy-moonlit-border)] hover:border-[var(--qy-moonlit-ink)]',
          badgeBg: 'bg-[var(--qy-moonlit-bg)] text-[var(--qy-moonlit-ink)] border-[var(--qy-moonlit-border)]',
          badgeBorder: 'border-[var(--qy-moonlit-border)]',
          textColor: 'text-[var(--qy-moonlit-ink)]',
          highlightText: 'text-[var(--qy-moonlit-ink)]',
          glow: ''
        };
      case 'purple':
      default:
        return {
          cardBg: 'bg-[#FFFCF7] border-[var(--qy-moonlit-border)] hover:border-[var(--qy-moonlit-ink)]',
          badgeBg: 'bg-[var(--qy-moonlit-bg)] text-[var(--qy-moonlit-ink)] border-[var(--qy-moonlit-border)]',
          badgeBorder: 'border-[var(--qy-moonlit-border)]',
          textColor: 'text-[var(--qy-moonlit-ink)]',
          highlightText: 'text-[var(--qy-moonlit-ink)]',
          glow: ''
        };
    }
  };

  const handleCelebrateManual = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (onManualUnlock) {
      onManualUnlock(id);
    }
    setJustCelebratedId(id);
    if (celebrateTimerRef.current !== null) {
      clearTimeout(celebrateTimerRef.current);
    }
    celebrateTimerRef.current = setTimeout(() => {
      celebrateTimerRef.current = null;
      setJustCelebratedId(null);
    }, 2800);
  };

  return (
    <div className="space-y-6">
      {/* 顶部荣誉墙介绍横幅 */}
      <div className="bg-linear-to-r from-[var(--qy-ochre-bg)]/80 via-[#F6F3EC] to-[var(--qy-ochre-bg)]/60 border-2 border-[var(--qy-ochre-border)] p-5 sm:p-6 rounded-3xl shadow-xs">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black uppercase tracking-wider text-[var(--qy-ochre-ink)] bg-[var(--qy-ochre-bg)] border border-[var(--qy-ochre-border)] px-3 py-1 rounded-full">
                🏅 养育勋章 · 成长印章墙
              </span>
              <span className="text-xs text-[#5B5248] font-medium">
                见证父母从情绪反应走向科学脚手架
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#2A2622]">
              每一次温和而坚定的引导，都是刻在孩子心里的安全锚
            </h2>
            <p className="text-sm text-[#4A433B] font-medium leading-relaxed max-w-3xl">
              这里不设打卡积分，不设家长排名。每一枚勋章代表一个具体的<strong>心理学成长里程碑</strong>。
              当你在生活里帮孩子区分了一次事实、翻转了一次双面币、给了一个自主小选择，你就稳稳地拓宽了孩子的心理弹性。
            </p>
          </div>

          <div className="bg-[#FFFCF7] p-4 rounded-2xl border border-[#CFA66B] shadow-2xs shrink-0 text-center space-y-1 min-w-[160px]">
            <span className="text-xs text-[#6C6359] font-bold block">亲子思考成长里程碑</span>
            <div className="text-2xl sm:text-3xl font-black text-[#5A3F1B]">
              {unlockedCount} <span className="text-sm font-medium text-[#6C6359]">/ {totalCount}</span>
            </div>
            <div className="w-full bg-[#EFECE5] h-2 rounded-full overflow-hidden mt-1">
              <div
                className="bg-[#C2813B] h-full transition-all duration-500"
                style={{ width: `${Math.round((unlockedCount / totalCount) * 100)}%` }}
              />
            </div>
            <span className="text-xs text-[#5A3F1B] font-medium block pt-0.5">
              已点亮 {Math.round((unlockedCount / totalCount) * 100)}% 思考姿态
            </span>
          </div>
        </div>
      </div>

      {/* 筛选标签栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FFFCF7] p-2.5 rounded-2xl border border-[#DFD6C5] shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => {
              setFilter('all');
            }}
            className={`min-h-[56px] min-w-[56px] px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
              filter === 'all'
                ? 'bg-[#2A2622] text-[#FFFCF7] shadow-xs'
                : 'text-[#5B5248] hover:text-[#2A2622] hover:bg-[#F6F3EC]'
            }`}
          >
            全部印章 ({totalCount})
          </button>

          <button
            onClick={() => {
              setFilter('fen');
            }}
            className={`min-h-[56px] min-w-[56px] px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center gap-1.5 cursor-pointer ${
              filter === 'fen'
                ? 'bg-[#3A6D8C] text-[#FFFCF7] shadow-xs'
                : 'text-[#234358] hover:bg-[#EAF1F5]'
            }`}
          >
            <Boxes className="w-4 h-4" />
            <span>分 · 事实锚定</span>
          </button>

          <button
            onClick={() => {
              setFilter('tong');
            }}
            className={`min-h-[56px] min-w-[56px] px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center gap-1.5 cursor-pointer ${
              filter === 'tong'
                ? 'bg-[#3B6E4C] text-[#FFFCF7] shadow-xs'
                : 'text-[#254A33] hover:bg-[#EBF2EA]'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>通 · 双面视角</span>
          </button>

          <button
            onClick={() => {
              setFilter('ze');
            }}
            className={`min-h-[56px] min-w-[56px] px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center gap-1.5 cursor-pointer ${
              filter === 'ze'
                ? 'bg-[var(--qy-ochre-ink)] text-[#FFFCF7] shadow-xs'
                : 'text-[var(--qy-ochre-ink)] hover:bg-[var(--qy-ochre-bg)]'
            }`}
          >
            <Scale className="w-4 h-4" />
            <span>择 · 赋能自主</span>
          </button>

          <button
            onClick={() => {
              setFilter('presence');
            }}
            className={`min-h-[56px] min-w-[56px] px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center gap-1.5 cursor-pointer ${
              filter === 'presence'
                ? 'bg-[var(--qy-hibiscus-ink)] text-[#FFFCF7] shadow-xs'
                : 'text-[var(--qy-hibiscus-ink)] hover:bg-[var(--qy-hibiscus-bg)]'
            }`}
          >
            <Heart className="w-4 h-4" />
            <span>土 · 温暖在场</span>
          </button>
        </div>

        <span className="text-xs text-[#5B5248] font-medium px-2">
          点击任意勋章查看心理学原理与落地引导法
        </span>
      </div>

      {/* 勋章卡片网格 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {filteredMedals.map((medal) => {
          const styles = getThemeStyles(medal.badgeTheme, medal.unlocked);
          const isSelected = selectedMedalId === medal.id;
          const isJustCelebrated = justCelebratedId === medal.id;

          return (
            <Interactive3DCard
              key={medal.id}
              maxTilt={7}
              perspective={900}
              onClick={() => {
                setSelectedMedalId(medal.id);
              }}
              className={`p-5 rounded-3xl border-2 transition-all cursor-pointer flex flex-col justify-between space-y-4 shadow-sm hover:shadow-xl ${styles.cardBg} ${
                isSelected ? 'ring-3 ring-[var(--qy-ochre-border)] ring-offset-2' : ''
              }`}
            >
              <div className="space-y-3">
                {/* 顶栏：姿态标签 + 解锁状态 */}
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-black px-2.5 py-0.5 rounded-full border ${styles.badgeBg}`}
                  >
                    {medal.postureLabel}
                  </span>
                  {medal.unlocked ? (
                    <span className="text-xs font-bold text-[var(--qy-moss-ink)] flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[var(--qy-moss-ink)]" />
                      <span>{medal.unlockedAt || '已点亮'}</span>
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-[#6C6359] flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5 text-[#6C6359]" />
                      <span>待达成</span>
                    </span>
                  )}
                </div>

                {/* 勋章大图标与标题 */}
                <div className="flex items-center gap-3 pt-1">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shadow-inner border-2 shrink-0 ${
                      medal.unlocked
                        ? 'bg-[#FFFCF7] border-[var(--qy-ochre-border)]'
                        : 'bg-[#F6F3EC] border-[#DFD6C5] grayscale opacity-60'
                    }`}
                  >
                    {medal.emoji}
                  </div>
                  <div>
                    <h3 className={`text-base font-black ${medal.unlocked ? 'text-[#2A2622]' : 'text-[#5B5248]'}`}>
                      {medal.title}
                    </h3>
                    <p className="text-xs text-[#6C6359] font-medium line-clamp-1 mt-0.5">
                      {medal.triggerDescription}
                    </p>
                  </div>
                </div>

                {/* 获得条件说明 */}
                <div className="p-3 bg-[#F6F3EC] rounded-xl border border-[#DFD6C5] text-sm text-[#5B5248] font-medium leading-relaxed">
                  <span className="font-bold text-[#2A2622] block text-xs mb-0.5">达成路径：</span>
                  <span className="leading-relaxed">{medal.criteriaHint}</span>
                </div>
              </div>

              {/* 卡片底栏操作 */}
              <div className="pt-2 border-t border-[#DFD6C5]/70 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMedalId(medal.id);
                  }}
                  className="text-xs font-bold text-[#5B5248] hover:text-[#2A2622] flex items-center gap-1"
                >
                  <span>心理学解读</span>
                  <ArrowRight className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={(e) => handleCelebrateManual(medal.id, e)}
                  className={`min-h-[56px] min-w-[56px] px-3 py-1.5 rounded-xl text-xs font-black transition-all active:scale-[0.97] motion-reduce:transition-none flex items-center gap-1 cursor-pointer ${
                    isJustCelebrated
                      ? 'bg-[var(--qy-moss-ink)] text-[#FFFCF7]'
                      : medal.unlocked
                      ? 'bg-[var(--qy-ochre-bg)] hover:opacity-90 text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)]'
                      : 'bg-[#EFECE5] hover:bg-[#DFD6C5] text-[#2A2622]'
                  }`}
                  title="标记今天我已在真实生活中引导过这项姿态"
                >
                  {isJustCelebrated ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>已记录今天！</span>
                    </>
                  ) : (
                    <>
                      <Award className="w-3 h-3" />
                      <span>今日已践行</span>
                    </>
                  )}
                </button>
              </div>
            </Interactive3DCard>
          );
        })}
      </div>

      {/* 选中勋章的深度心理学与实操解读弹窗/看板 */}
      {selectedMedal && (
        <div className="overflow-hidden bg-[#FFFCF7] rounded-3xl border-2 border-[var(--qy-ochre-border)] p-5 sm:p-7 shadow-sm space-y-4 animate-in fade-in duration-200 motion-reduce:animate-none">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-[#DFD6C5]/70 pb-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl p-2 bg-[var(--qy-ochre-bg)] rounded-2xl border border-[var(--qy-ochre-border)]">
                {selectedMedal.emoji}
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg sm:text-xl font-black text-[#2A2622]">
                    {selectedMedal.title}
                  </h3>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)]">
                    {selectedMedal.postureLabel}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#5B5248] font-medium mt-0.5">
                  {selectedMedal.triggerDescription}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {onNavigateTab && (
                <button
                  onClick={() => {
                    if (selectedMedal.posture === 'fen' || selectedMedal.posture === 'tong' || selectedMedal.posture === 'ze') {
                      onNavigateTab('observe');
                    } else if (selectedMedal.posture === 'presence') {
                      onNavigateTab('huginbox');
                    } else if (selectedMedal.posture === 'consistency') {
                      onNavigateTab('consistency');
                    } else {
                      onNavigateTab('pocketTips');
                    }
                  }}
                  className="px-4 py-2 bg-[#2A2622] hover:opacity-90 text-[#FFFCF7] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-opacity shadow-xs cursor-pointer"
                >
                  <span>直达对应功能实操</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* 3D 实体勋章触感观察台 */}
          <div className="py-2.5 flex flex-col items-center justify-center bg-[#F6F3EC] rounded-2xl border border-[#DFD6C5] p-3">
            <Interactive3DMedalToken
              frontIcon={selectedMedal.emoji}
              frontTitle={selectedMedal.title}
              frontSubtitle={`🏅 ${selectedMedal.postureLabel}`}
              backDescription={selectedMedal.triggerDescription}
              backAffirmation={selectedMedal.practicalParentTip}
              size="md"
              variant={
                selectedMedal.badgeTheme === 'emerald'
                  ? 'emerald'
                  : selectedMedal.badgeTheme === 'sky'
                  ? 'sky'
                  : selectedMedal.badgeTheme === 'rose'
                  ? 'rose'
                  : 'gold'
              }
              isUnlocked={selectedMedal.unlocked}
              interactiveInspect={true}
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4 pt-1">
            {/* 发展心理学机制 */}
            <div className="p-4 bg-[var(--qy-twilight-bg)]/80 rounded-2xl border border-[var(--qy-twilight-border)] space-y-2">
              <span className="text-xs font-black text-[var(--qy-twilight-ink)] flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-[var(--qy-twilight-ink)]" />
                <span>背后的儿童认知与大脑发育规律：</span>
              </span>
              <p className="text-xs sm:text-sm text-[#4A433B] font-medium leading-relaxed">
                {selectedMedal.developmentalSignificance}
              </p>
            </div>

            {/* 现实养育落地动作 */}
            <div className="p-4 bg-[var(--qy-moss-bg)]/80 rounded-2xl border border-[var(--qy-moss-border)] space-y-2">
              <span className="text-xs font-black text-[var(--qy-moss-ink)] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[var(--qy-moss-ink)]" />
                <span>家长带走一个现实落地动作：</span>
              </span>
              <p className="text-xs sm:text-sm text-[#4A433B] font-medium leading-relaxed">
                {selectedMedal.practicalParentTip}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
