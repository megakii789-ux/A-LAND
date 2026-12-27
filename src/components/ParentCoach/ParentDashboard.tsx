import React, { useState, useEffect, useRef } from 'react';
import {
  ClipboardCheck,
  BookOpen,
  Sparkles,
  ListChecks,
  Activity,
  ShieldAlert,
  Heart,
  PhoneCall,
  CheckCircle2,
  Info,
  Calendar,
  AlertTriangle,
  Users,
  Award,
  ArrowRight,
  HardDrive,
  FileText,
  Copy,
  ShieldCheck,
  KeyRound
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { INITIAL_PARENT_SCRIPTS, INITIAL_WEEKLY_LESSONS, INITIAL_LEAF_SCENARIOS } from '../../data/mockData';
import { PrivacyDeclarationModal } from '../Privacy/PrivacyDeclarationModal';
import { ParentGateModal } from '../ParentGateModal';
import { WeeklyReportView } from './WeeklyReportView';
import { generateLocalWeeklyReport, calculateWeeklyMetrics } from '../../services/weeklyReportService';
import { WeeklyReportData } from '../../types';
import { CaregiverHugInbox } from './CaregiverHugInbox';
import { GrowthObservationLog } from './GrowthObservationLog';
import { ParentingPocketTips } from './ParentingPocketTips';
import { ParentMedalsWall } from './ParentMedalsWall';
import { CognitiveDevelopmentEncyclopedia } from './CognitiveDevelopmentEncyclopedia';
import { ContentAuditConsole } from './ContentAuditConsole';
import { INITIAL_PARENT_MEDALS, calculateParentMedals } from '../../data/parentMedalsData';
import { OffscreenRelayCard } from './OffscreenRelayCard';
import {
  CAREGIVER_WIPE_EVENT,
  loadCaregiverPrefs,
  saveCaregiverPrefs,
  loadCaregiverWindDownSetting,
  saveCaregiverWindDownSetting,
  loadManualParentMedalIds,
  saveManualParentMedalId,
} from '../../domain/caregiver/caregiverPersistence';
import type { CaregiverPersistedPrefs, WindDownSetting } from '../../domain/caregiver/caregiverPersistence';
import {
  getChildSessionExperienceMetrics,
  getPlaytestExperienceMetrics,
} from '../../domain/cognitive/productExperienceMetrics';
import { useReducedMotionFlag } from '../common/StorybookStageShell';

export const ParentDashboard: React.FC = () => {
  const {
    parentObservations,
    incrementSelfInitiated,
    presenceTier,
    setPresenceTier,
    activeHugNotice,
    acknowledgeHug,
    completedLeaves,
    todayWeather,
    weatherHistory,
    hugEvents,
    medals,
    hasLegacySensitiveData,
    clearLegacySensitiveStorage,
    saveLocal,
    isDemoMode
  } = useApp();
  const reducedMotion = useReducedMotionFlag();
  const canPersistCaregiver = Boolean(saveLocal) && !Boolean(isDemoMode);

  const [activeTab, setActiveTab] = useState<'pocketTips' | 'medals' | 'huginbox' | 'observe' | 'scripts' | 'lessons' | 'consistency' | 'report' | 'insights' | 'safety' | 'audit'>('report');
  const [selectedScriptId, setSelectedScriptId] = useState<string>('script-reunite');
  // The domain owns the current session snapshot; only user actions write it.
  const [, refreshCaregiver] = useState(0);
  const prefs = loadCaregiverPrefs(canPersistCaregiver, Boolean(isDemoMode));
  const windDownSetting = loadCaregiverWindDownSetting(canPersistCaregiver, Boolean(isDemoMode));
  const manualMedalIds = loadManualParentMedalIds(canPersistCaregiver, Boolean(isDemoMode));
  const updateCaregiverPrefs = (update: (current: CaregiverPersistedPrefs) => CaregiverPersistedPrefs) => {
    const current = loadCaregiverPrefs(canPersistCaregiver, Boolean(isDemoMode));
    saveCaregiverPrefs(update(current), canPersistCaregiver, Boolean(isDemoMode));
    refreshCaregiver(value => value + 1);
  };
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    const refresh = () => refreshCaregiver(value => value + 1);
    window.addEventListener(CAREGIVER_WIPE_EVENT, refresh);
    return () => {
      if (typeof window.removeEventListener === 'function') {
        window.removeEventListener(CAREGIVER_WIPE_EVENT, refresh);
      }
    };
  }, []);

  const openPocketTips = () => {
    updateCaregiverPrefs(current => ({ ...current, hasUsedPocketTips: true }));
    setActiveTab('pocketTips');
  };
  const [isDriveOpen, setIsDriveOpen] = useState<boolean>(false);
  const [isChangePasscodeOpen, setIsChangePasscodeOpen] = useState<boolean>(false);
  const [observeFeedback, setObserveFeedback] = useState<string | null>(null);
  const observeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (observeTimerRef.current !== null) {
        clearTimeout(observeTimerRef.current);
        observeTimerRef.current = null;
      }
    };
  }, []);

  const handleMarkSelfInitiated = (obsId: string, dimension: string, currentCount: number) => {
    incrementSelfInitiated(obsId);
    setObserveFeedback(`已记录「${dimension}」自发运用 +1（累计 ${currentCount + 1} 次）—— 小岛界面提示会随实际熟练度逐步淡出。`);
    if (observeTimerRef.current !== null) {
      clearTimeout(observeTimerRef.current);
    }
    observeTimerRef.current = setTimeout(() => {
      observeTimerRef.current = null;
      setObserveFeedback(null);
    }, 3500);
  };

  useEffect(() => {
    if (typeof window === 'undefined' || window.innerWidth >= 1024) return;
    const activeEl = tabListRef.current?.querySelector('button[aria-selected="true"]');
    if (activeEl && typeof (activeEl as HTMLElement).scrollIntoView === 'function') {
      (activeEl as HTMLElement).scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [activeTab, reducedMotion]);

  // Weekly Report State
  const [weeklyReport, setWeeklyReport] = useState<WeeklyReportData>(() =>
    generateLocalWeeklyReport({
      todayWeather,
      weatherHistory,
      parentObservations,
      completedLeaves,
      medals,
      hugCount: hugEvents.length
    })
  );
  const [isGeneratingReport, setIsGeneratingReport] = useState<boolean>(false);
  const [isAiPowered] = useState<boolean>(false);

  // SEC-07: 基于端侧客观行为记录生成科学周报反馈，严禁上传儿童观察数据调用 AI 心理推断
  const handleGenerateReport = async () => {
    setIsGeneratingReport(true);

    const localReport = generateLocalWeeklyReport({
      todayWeather,
      weatherHistory,
      parentObservations,
      completedLeaves,
      medals,
      hugCount: hugEvents.length
    });

    setWeeklyReport(localReport);
    setIsGeneratingReport(false);
  };

  // Re-sync local report when data changes
  useEffect(() => {
    setWeeklyReport(
      generateLocalWeeklyReport({
        todayWeather,
        weatherHistory,
        parentObservations,
        completedLeaves,
        medals,
        hugCount: hugEvents.length
      })
    );
  }, [todayWeather, weatherHistory, parentObservations, completedLeaves, medals, hugEvents]);

  // Consistency checklist states are derived from the sanitized stored IDs.
  const consistencyItems = [
    { id: '1', title: '睡前流程一致', desc: '在家里或长辈处睡前都保持温和绘本或道晚安' },
    { id: '2', title: '屏幕时间上限一致', desc: '每天屏幕娱乐不超过20分钟' },
    { id: '3', title: '核心安全底线一致', desc: '不打人、身体隐私保护、有不适必告知大人' },
    { id: '4', title: '不让孩子当传话筒', desc: '大人的日程与开销由大人在手机上直接沟通' },
    { id: '5', title: '出行安心物交接', desc: '心爱玩偶与书包随孩子日常外出或小住安心携带' }
  ].map(item => ({ ...item, checked: prefs.consistencyCheckedIds.includes(item.id) }));

  const toggleConsistencyItem = (id: string) => {
    updateCaregiverPrefs(current => ({
      ...current,
      consistencyCheckedIds: current.consistencyCheckedIds.includes(id)
        ? current.consistencyCheckedIds.filter(value => value !== id)
        : [...current.consistencyCheckedIds, id],
    }));
  };

  // The catalog has legacy pre-unlocked defaults. Evaluate from locked templates plus explicit manual confirmations.
  const parentMedals = calculateParentMedals(
    INITIAL_PARENT_MEDALS.map(medal => ({
      ...medal,
      unlocked: manualMedalIds.includes(medal.id),
      unlockedAt: manualMedalIds.includes(medal.id) ? '今日践行点亮' : undefined,
    })),
    {
      parentObservations,
      consistencyItemsCheckedCount: consistencyItems.filter(item => item.checked).length,
      hugCount: hugEvents.length,
      hasUsedPocketTips: prefs.hasUsedPocketTips,
    }
  );

  const handleManualUnlockMedal = (medalId: string) => {
    if (!INITIAL_PARENT_MEDALS.some(medal => medal.id === medalId)) return;
    saveManualParentMedalId(medalId, canPersistCaregiver, Boolean(isDemoMode));
    refreshCaregiver(value => value + 1);
  };

  const windDownOptions: { setting: WindDownSetting; label: string }[] = [
    { setting: '15', label: '15 分钟' }, { setting: '20', label: '20 分钟' },
    { setting: '30', label: '30 分钟' }, { setting: 'off', label: '关闭提醒' },
  ];
  const windDownSelector = (
    <section data-testid="parent-wind-down-selector" className="qy-3d-book-stack bg-[#FFFCF7] border border-[#DFD6C5] rounded-3xl p-4 sm:p-6 space-y-3">
      <h3 className="text-base font-bold text-[#2A2622]">温柔收心护眼小夜灯设置</h3>
      <p className="text-sm text-[#5B5248] leading-relaxed">小夜灯只在前台探索一段时间后温柔提醒，不锁屏、不催促；孩子仍可选择把这页玩完再休息。</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="收心提醒时长">
        {windDownOptions.map(({ setting, label }) => (
          <button key={setting} type="button" data-testid={`wind-down-opt-${setting}`} aria-pressed={windDownSetting === setting}
            onClick={() => {
              saveCaregiverWindDownSetting(setting, canPersistCaregiver, Boolean(isDemoMode));
              refreshCaregiver(value => value + 1);
            }}
            className={`qy-3d-wood-tile min-h-[48px] rounded-xl border px-2 py-2 text-sm font-bold cursor-pointer motion-reduce:transition-none ${
              windDownSetting === setting
                ? 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]'
                : 'bg-[#F6F3EC] border-[#DFD6C5] text-[#5B5248]'
            }`}>
            {label}
          </button>
        ))}
      </div>
      <p className="text-xs text-[#6C6359]">只有家长已授权本地保存时才跨刷新保留设置；未授权时仅在当前页面会话生效。</p>
    </section>
  );

  const currentScript = INITIAL_PARENT_SCRIPTS.find(s => s.id === selectedScriptId) || INITIAL_PARENT_SCRIPTS[0];

  return (
    <div
      data-testid="parent-dashboard-root"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-viewport-min-h qy-safe-bottom bg-[#F6F3EC] text-[#2A2622] p-3 sm:p-5 lg:p-6"
    >
      <div className="max-w-6xl mx-auto space-y-4 sm:space-y-5">

        {/* Top Hug Notice (if child clicked hug button) */}
        {activeHugNotice && (
          <div className="bg-[#B85F52] text-[#FFFCF7] p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xl border border-[#8E4337]/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 animate-in slide-in-from-top-4 duration-300">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#FFFCF7]/20 flex items-center justify-center shrink-0">
                <Heart className="w-5 h-5 fill-[#FFFCF7]" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold">孩子刚刚按下了“抱抱键”！</h4>
                <p className="text-xs text-[#F6ECE8]">
                  没有其他负面信息，孩子今晚需要一个长长的拥抱。请在身旁给孩子一个温暖坚定的拥抱。
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={() => {
                  setActiveTab('huginbox');
                }}
                className="px-4 py-2 bg-[#8E4337] hover:bg-[#6D342B] text-[#FFFCF7] rounded-xl text-xs font-bold shrink-0 transition-colors shadow-xs cursor-pointer"
              >
                查看响应选项
              </button>
              <button
                onClick={() => {
                  acknowledgeHug();
                }}
                className="px-4 py-2 bg-[#FFFCF7] text-[#6D342B] hover:bg-[#F6ECE8] rounded-xl text-xs font-bold shrink-0 transition-colors shadow-sm cursor-pointer"
              >
                已收到提醒
              </button>
            </div>
          </div>
        )}

        {/* Header: Caregiver Coach identity (Editorial Linen Card with subtle .qy-3d-book-stack) */}
        <div className="qy-3d-book-stack bg-[#FFFCF7] p-3.5 sm:p-5 md:p-6 rounded-2xl sm:rounded-3xl border border-[#DFD6C5] flex flex-col md:flex-row items-start md:items-center justify-between gap-3 sm:gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#5A3F1B] bg-[#F8F0DF] px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full border border-[#CFA66B]">
                家长与照顾者端 · 养育教练
              </span>
              <span className="text-xs text-[#6C6359] hidden sm:inline">
                基于 New Beginnings 循证方案与儿童发展科学
              </span>
            </div>
            <h1 className="text-base sm:text-xl md:text-2xl font-black text-[#2A2622] mt-1 leading-snug">
              真正的杠杆在大人：少把孩子夹在中间，多一点温暖与一致
            </h1>
            <p className="text-xs text-[#5B5248] mt-0.5 hidden sm:block">
              这里不是监视后台，而是行动脚本库与行为观察卡。尊重每位照护者与不同家庭生活节奏的中立与独立。
            </p>
          </div>

          {/* 顶栏控制：成人在场模式 */}
          <div className="bg-[#F6F3EC] p-2.5 rounded-2xl border border-[#DFD6C5] shrink-0 w-full md:w-auto">
            <span className="text-xs font-bold text-[#6C6359] block mb-1.5">
              成人在场模式设置：
            </span>
            <div className="grid grid-cols-3 sm:flex gap-1.5">
              {[
                { tier: 'A' as const, label: 'A 独立探索', desc: '天气与轻故事' },
                { tier: 'B' as const, label: 'B 先看后放行', desc: '进阶工具' },
                { tier: 'C' as const, label: 'C 必须共玩', desc: '涉及家庭复杂安排' }
              ].map(t => (
                <button
                  key={t.tier}
                  onClick={() => {
                    setPresenceTier(t.tier);
                  }}
                  className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center whitespace-nowrap ${
                    presenceTier === t.tier
                      ? 'bg-[#C2813B] text-[#FFFCF7] shadow-xs'
                      : 'bg-[#FFFCF7] text-[#5B5248] border border-[#DFD6C5] hover:bg-[#EFE8D9]'
                  }`}
                  title={t.desc}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* SEC-05: 历史本地敏感数据隔离与清理指示 */}
        {hasLegacySensitiveData && (
          <div className="bg-[#F8F0DF] border border-[#CFA66B] rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#5A3F1B]">
            <div className="space-y-0.5">
              <span className="font-bold flex items-center gap-1.5 text-[#5A3F1B]">
                <ShieldAlert className="w-4 h-4 text-[#C2813B]" />
                <span>检测到历史版本留存的端侧敏感数据缓存</span>
              </span>
              <p className="text-[#5B5248]">
                新版晴雨小岛严格遵循数据最小化原则，儿童自由表达、想念与情绪记录仅保存在内存态，绝不持久化。您可以一键安全清理历史敏感缓存。
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                clearLegacySensitiveStorage();
              }}
              className="px-3.5 py-2 bg-[#C2813B] hover:bg-[#AA6F2F] text-[#FFFCF7] font-bold rounded-xl shrink-0 transition-colors cursor-pointer"
            >
              一键清理旧版敏感缓存
            </button>
          </div>
        )}

        {/* Navigation Tabs: lg(1024px+) wraps cleanly with 3 visual groups; <1024px scrolls horizontally with active auto-center + edge fade */}
        <div className="w-full max-w-full">
          <div className="relative overflow-hidden rounded-2xl">
            <div
              ref={tabListRef}
              role="tablist"
              aria-label="家长教练功能模块导航"
              className="flex lg:flex-wrap items-center gap-1.5 sm:gap-2 overflow-x-auto overscroll-x-contain lg:overflow-x-visible scrollbar-none py-1.5 px-1.5 bg-[#EAE3D5]/80 border border-[#DFD6C5] rounded-2xl touch-pan-x"
            >
            <span className="hidden lg:inline-flex items-center px-2 py-1 text-xs font-black text-[#254A33] bg-[#EBF2EA] border border-[#8EB296]/70 rounded-lg shrink-0">
              每日必看
            </span>

            <button
              role="tab"
              aria-selected={activeTab === 'report'}
              onClick={() => {
                setActiveTab('report');
              }}
              className={`qy-3d-clay-pill shrink-0 min-w-max min-h-[44px] py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'report'
                  ? 'bg-[#3B6E4C] text-[#FFFCF7]'
                  : 'text-[#254A33] hover:text-[#1D3B28] bg-[#FFFCF7]/80 hover:bg-[#FFFCF7]'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>周报分析与养育建议</span>
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'huginbox'}
              onClick={() => {
                setActiveTab('huginbox');
              }}
              className={`qy-3d-clay-pill shrink-0 min-w-max min-h-[44px] py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'huginbox'
                  ? 'bg-[#B85F52] text-[#FFFCF7]'
                  : 'text-[#8E4337] hover:text-[#6D342B] bg-[#F6ECE8]/80 hover:bg-[#F6ECE8]'
              }`}
            >
              <Heart className="w-4 h-4 fill-current" />
              <span>抱抱收件箱与自省</span>
              {activeHugNotice && (
                <span className="w-2 h-2 rounded-full bg-[#F0D59B] animate-ping" />
              )}
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'observe'}
              onClick={() => {
                setActiveTab('observe');
              }}
              className={`qy-3d-clay-pill shrink-0 min-w-max min-h-[44px] py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'observe'
                  ? 'bg-[#FFFCF7] text-[#2A2622] border border-[#DFD6C5]'
                  : 'text-[#5B5248] hover:text-[#2A2622] bg-[#FFFCF7]/75 hover:bg-[#FFFCF7]'
              }`}
            >
              <ClipboardCheck className="w-4 h-4 text-[#3B6E4C]" />
              <span>行为观察卡（驱动工具淡出）</span>
            </button>

            <span aria-hidden="true" className="hidden lg:inline-block w-px h-6 bg-[#CBBBA0] mx-0.5 shrink-0" />
            <span className="hidden lg:inline-flex items-center px-2 py-1 text-xs font-black text-[#5A3F1B] bg-[#F8F0DF] border border-[#CFA66B]/70 rounded-lg shrink-0">
              陪伴工具
            </span>

            <button
              role="tab"
              aria-selected={activeTab === 'pocketTips'}
              onClick={() => {
                openPocketTips();
              }}
              className={`qy-3d-clay-pill shrink-0 min-w-max min-h-[44px] py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'pocketTips'
                  ? 'bg-[#C2813B] text-[#FFFCF7]'
                  : 'text-[#463E35] hover:text-[#2A2622] bg-[#FFFCF7]/80 hover:bg-[#FFFCF7]'
              }`}
              aria-label="打开养育小锦囊"
            >
              <Sparkles className="w-4 h-4 text-current fill-current" />
              <span>养育小锦囊</span>
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'scripts'}
              onClick={() => {
                setActiveTab('scripts');
              }}
              className={`qy-3d-clay-pill shrink-0 min-w-max min-h-[44px] py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'scripts'
                  ? 'bg-[#FFFCF7] text-[#2A2622] border border-[#DFD6C5]'
                  : 'text-[#5B5248] hover:text-[#2A2622] bg-[#FFFCF7]/75 hover:bg-[#FFFCF7]'
              }`}
            >
              <BookOpen className="w-4 h-4 text-[#C2813B]" />
              <span>{INITIAL_PARENT_SCRIPTS.length}大日常脚本库</span>
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'lessons'}
              onClick={() => {
                setActiveTab('lessons');
              }}
              className={`qy-3d-clay-pill shrink-0 min-w-max min-h-[44px] py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'lessons'
                  ? 'bg-[#FFFCF7] text-[#2A2622] border border-[#DFD6C5]'
                  : 'text-[#5B5248] hover:text-[#2A2622] bg-[#FFFCF7]/75 hover:bg-[#FFFCF7]'
              }`}
            >
              <Sparkles className="w-4 h-4 text-[#3A6D8C]" />
              <span>微课与特别时光</span>
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'consistency'}
              onClick={() => {
                setActiveTab('consistency');
              }}
              className={`qy-3d-clay-pill shrink-0 min-w-max min-h-[44px] py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'consistency'
                  ? 'bg-[#FFFCF7] text-[#2A2622] border border-[#DFD6C5]'
                  : 'text-[#5B5248] hover:text-[#2A2622] bg-[#FFFCF7]/75 hover:bg-[#FFFCF7]'
              }`}
            >
              <ListChecks className="w-4 h-4 text-[#4A5580]" />
              <span>一致性清单</span>
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'medals'}
              onClick={() => {
                setActiveTab('medals');
              }}
              className={`qy-3d-clay-pill shrink-0 min-w-max min-h-[44px] py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'medals'
                  ? 'bg-[#C2813B] text-[#FFFCF7]'
                  : 'text-[#5A3F1B] hover:text-[#2A2622] bg-[#F8F0DF]/80 hover:bg-[#F8F0DF]'
              }`}
              aria-label="打开养育勋章墙"
            >
              <Award className="w-4 h-4 text-current fill-current" />
              <span>养育勋章 ({parentMedals.filter(m => m.unlocked).length})</span>
            </button>

            <span aria-hidden="true" className="hidden lg:inline-block w-px h-6 bg-[#CBBBA0] mx-0.5 shrink-0" />
            <span className="hidden lg:inline-flex items-center px-2 py-1 text-xs font-black text-[#2C365C] bg-[var(--qy-moonlit-bg)] border border-[var(--qy-moonlit-border)] rounded-lg shrink-0">
              进阶洞察与设置
            </span>

            <button
              role="tab"
              aria-selected={activeTab === 'insights'}
              onClick={() => {
                setActiveTab('insights');
              }}
              className={`qy-3d-clay-pill shrink-0 min-w-max min-h-[44px] py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'insights'
                  ? 'bg-[#FFFCF7] text-[#2A2622] border border-[#DFD6C5]'
                  : 'text-[#5B5248] hover:text-[#2A2622] bg-[#FFFCF7]/75 hover:bg-[#FFFCF7]'
              }`}
            >
              <Activity className="w-4 h-4 text-[#3B6E4C]" />
              <span>趋势信号看板</span>
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'safety'}
              onClick={() => {
                setActiveTab('safety');
              }}
              className={`qy-3d-clay-pill shrink-0 min-w-max min-h-[44px] py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'safety'
                  ? 'bg-[#FFFCF7] text-[#8E4337] border border-[#C98E80]'
                  : 'text-[#B85F52] hover:text-[#6D342B] bg-[#FFFCF7]/75 hover:bg-[#FFFCF7]'
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              <span>安全与危机热线</span>
            </button>

            <button
              role="tab"
              data-testid="tab-content-audit"
              aria-selected={activeTab === 'audit'}
              onClick={() => {
                setActiveTab('audit');
              }}
              className={`qy-3d-clay-pill shrink-0 min-w-max min-h-[44px] py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'audit'
                  ? 'bg-[#FFFCF7] text-[#2C365C] border border-[#96A1C7]'
                  : 'text-[#4A5580] hover:text-[#2C365C] bg-[#FFFCF7]/75 hover:bg-[#FFFCF7]'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-[#4A5580]" />
              <span>内容安全审核台</span>
            </button>
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none lg:hidden absolute right-0 top-0 bottom-0 w-8 bg-linear-to-l from-[#EAE3D5] to-transparent rounded-r-2xl"
            />
          </div>
          <p className="lg:hidden text-xs font-semibold text-[#6C6359] text-right mt-1 px-1">
            ← 左右滑动切换（每日必看 · 陪伴工具 · 进阶洞察）→
          </p>
        </div>

        {/* ================= ACTIVE TAB PANEL ================= */}
        <div role="tabpanel" aria-label="当前功能面板" className="w-full qy-3d-book-stack rounded-3xl">
          {/* ================= TAB 0: 养育小锦囊 (PARENTING POCKET TIPS) + 认知发展小百科 ================= */}
          {activeTab === 'pocketTips' && (
            <div className="space-y-6">
              <ParentingPocketTips todayWeather={todayWeather} />
              <CognitiveDevelopmentEncyclopedia initialExpanded={false} />
            </div>
          )}

        {/* ================= TAB: 养育勋章成长印章 (PARENT MEDALS WALL) ================= */}
        {activeTab === 'medals' && (
          <ParentMedalsWall
            medals={parentMedals}
            onManualUnlock={handleManualUnlockMedal}
            onNavigateTab={(tab) => {
              if (tab === 'observe') setActiveTab('observe');
              else if (tab === 'pocketTips') openPocketTips();
              else if (tab === 'consistency') setActiveTab('consistency');
              else if (tab === 'huginbox') setActiveTab('huginbox');
            }}
          />
        )}

        {/* ================= TAB 0: 抱抱收件箱与私密自省 (HUG INBOX) ================= */}
        {activeTab === 'huginbox' && (
          <CaregiverHugInbox />
        )}

        {/* ================= TAB 0: 周报分析与个性化建议 (WEEKLY REPORT) ================= */}
        {activeTab === 'report' && (
          <div className="space-y-5">
            <WeeklyReportView
              report={weeklyReport}
              isLoading={isGeneratingReport}
              onRefresh={handleGenerateReport}
              isAiPowered={isAiPowered}
            />
            {windDownSelector}
            <OffscreenRelayCard completedLeaves={Boolean(isDemoMode) ? [] : completedLeaves} medals={Boolean(isDemoMode) ? [] : medals} />
          </div>
        )}

        {/* ================= TAB 1: 行为观察卡 (OBSERVATIONS) ================= */}
        {activeTab === 'observe' && (
          <div className="space-y-4">
            <div className="bg-[var(--qy-moss-bg)]/80 border border-[var(--qy-moss-border)] rounded-3xl p-5">
              <h3 className="text-base font-bold text-[var(--qy-moss-ink)] flex items-center gap-2">
                <span>观察卡：看行为，不考工具名字</span>
              </h3>
              <p className="text-sm text-[var(--qy-moss-ink)] mt-1.5 leading-relaxed">
                不要去问孩子“这是哪件工具”。我们只观察在日常真实生活里，孩子的话和做法有没有改变。
                如果孩子在日常生活里自己用出了思考方法，点击<strong>“这次他自己想到了”</strong>，系统将把小工具的界面提示逐步淡出，撤掉脚手架！
              </p>
            </div>

            {observeFeedback && (
              <div
                role="status"
                aria-live="polite"
                data-testid="parent-observe-feedback"
                className="p-3.5 rounded-2xl bg-[var(--qy-moss-bg)] border-2 border-[var(--qy-moss-border)] text-sm font-bold text-[var(--qy-moss-ink)] flex items-center gap-2 shadow-2xs animate-in fade-in duration-200"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{observeFeedback}</span>
              </div>
            )}

            <div className="space-y-3">
              {parentObservations.map((obs) => (
                <div
                  key={obs.id}
                  className="bg-[#FFFCF7] p-5 rounded-3xl border border-[#DFD6C5] shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 max-w-2xl">
                    <span className="text-xs font-bold text-[var(--qy-ochre-ink)] uppercase tracking-wide">
                      维度：{obs.dimension}
                    </span>
                    <div className="text-sm text-[#6C6359] leading-relaxed">
                      过去常见：<del>{obs.oldBehavior}</del>
                    </div>
                    <div className="text-sm font-bold text-[#2A2622] flex items-center gap-1.5 leading-relaxed">
                      <span className="text-[var(--qy-moss-ink)] shrink-0">目标行为变化：</span>
                      <span>{obs.targetBehavior}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 w-full md:w-auto justify-between md:justify-end">
                    <div className="text-right">
                      <span className="text-xs text-[#6C6359] block">自发运用次数</span>
                      <span className="text-base font-extrabold text-[var(--qy-moss-ink)]">
                        {obs.selfInitiatedCount} 次
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleMarkSelfInitiated(obs.id, obs.dimension, obs.selfInitiatedCount)}
                      className="qy-3d-wood-tile min-h-[48px] px-4 py-2.5 bg-[var(--qy-moss-ink)] hover:opacity-95 text-[#FFFCF7] rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Award className="w-4 h-4" />
                      一键标记：这次他自己想到了！
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB 2: 日常脚本库 (SCRIPTS) ================= */}
        {activeTab === 'scripts' && (
          <div className="grid md:grid-cols-12 gap-5">
            {/* Left list of 7 scenarios */}
            <div className="md:col-span-5 space-y-2">
              <span className="text-xs font-bold text-[#6C6359] uppercase tracking-wider block mb-1">
                选择高频困扰场景：
              </span>
              {INITIAL_PARENT_SCRIPTS.map((script) => (
                <button
                  key={script.id}
                  onClick={() => {
                    setSelectedScriptId(script.id);
                  }}
                  className={`qy-3d-wood-tile w-full p-3.5 rounded-2xl border text-left cursor-pointer ${
                    selectedScriptId === script.id
                      ? 'bg-[var(--qy-ochre-bg)] border-[var(--qy-ochre-border)]'
                      : 'bg-[#FFFCF7] border-[#DFD6C5] hover:border-[var(--qy-ochre-border)]'
                  }`}
                >
                  <span className="text-xs font-bold text-[var(--qy-ochre-ink)] block">
                    {script.category}
                  </span>
                  <div className="text-xs font-bold text-[#2A2622] mt-0.5">
                    {script.title}
                  </div>
                </button>
              ))}
            </div>

            {/* Right detail: 可以说 / 不要说 / 为什么 */}
            <div className="md:col-span-7 bg-[#FFFCF7] p-5 sm:p-6 rounded-3xl border border-[#DFD6C5] shadow-xs space-y-5">
              <div>
                <span className="text-xs font-bold text-[var(--qy-ochre-ink)] bg-[var(--qy-ochre-bg)] px-2.5 py-1 rounded-full border border-[var(--qy-ochre-border)]">
                  {currentScript.category}
                </span>
                <h3 className="text-lg font-bold text-[#2A2622] mt-2">
                  {currentScript.title}
                </h3>
                <p className="text-xs text-[#6C6359] mt-1">
                  场景：{currentScript.scenario}
                </p>
              </div>

              {/* 可以说 */}
              <div className="p-4 bg-[var(--qy-moss-bg)]/80 border border-[var(--qy-moss-border)] rounded-2xl space-y-2">
                <span className="text-xs font-bold text-[var(--qy-moss-ink)] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[var(--qy-moss-ink)]" />
                  可以说（示范话术）：
                </span>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#2A2622]">
                  {currentScript.canSay.map((say, idx) => (
                    <li key={idx} className="font-medium leading-relaxed pl-2 border-l-2 border-[var(--qy-moss-border)]">
                      {say}
                    </li>
                  ))}
                </ul>
              </div>

              {/* 不要说 */}
              <div className="p-4 bg-[var(--qy-hibiscus-bg)]/80 border border-[var(--qy-hibiscus-border)] rounded-2xl space-y-2">
                <span className="text-xs font-bold text-[var(--qy-hibiscus-ink)] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-[var(--qy-hibiscus-ink)]" />
                  不要说（常见雷区）：
                </span>
                <ul className="space-y-1.5 text-xs text-[#4A433B]">
                  {currentScript.shouldNotSay.map((notSay, idx) => (
                    <li key={idx} className="pl-2 border-l-2 border-[var(--qy-hibiscus-border)]">
                      {notSay}
                    </li>
                  ))}
                </ul>
              </div>

              {/* 为什么（发展心理学原理） */}
              <div className="p-3.5 bg-[#F6F3EC] rounded-2xl border border-[#DFD6C5] text-xs text-[#5B5248] space-y-1">
                <span className="font-bold text-[#2A2622] block">💡 发展科学原理：</span>
                <p className="leading-relaxed">{currentScript.why}</p>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: 每周微课与特别时光 ================= */}
        {activeTab === 'lessons' && (
          <div className="space-y-6">
            {/* 特别时光 (Special Time - PCIT) */}
            <div className="bg-[var(--qy-ochre-bg)]/75 border border-[var(--qy-ochre-border)] rounded-3xl p-5 sm:p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[var(--qy-ochre-ink)]" />
                  <h3 className="text-base font-bold text-[#2A2622]">
                    每周一次“特别时光”（10–15分钟高质陪伴）
                  </h3>
                </div>
                <span className="text-xs bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)] px-2.5 py-0.5 rounded-full font-bold">
                  PCIT 黄金技术
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#4A433B] leading-relaxed">
                这是每周最高性价比的关系修复工具。在这15分钟里：
                <strong>孩子主导游戏，大人不提问、不指导、不纠正，只描述和跟随！</strong>
              </p>
              <div className="grid sm:grid-cols-3 gap-2.5 pt-1 text-xs">
                <div className="bg-[#FFFCF7] p-3 rounded-2xl border border-[#DFD6C5]">
                  <span className="font-bold text-[var(--qy-moss-ink)] block mb-1">✓ 描述跟随：</span>
                  “你正在给小恐龙搭一座红色的高塔，这块积木放得好平稳。”
                </div>
                <div className="bg-[#FFFCF7] p-3 rounded-2xl border border-[#DFD6C5]">
                  <span className="font-bold text-[var(--qy-moss-ink)] block mb-1">✓ 积极赞赏：</span>
                  “你很耐心地一块块拼起来，真专注。”
                </div>
                <div className="bg-[#FFFCF7] p-3 rounded-2xl border border-[#DFD6C5]">
                  <span className="font-bold text-[var(--qy-hibiscus-ink)] block mb-1">✗ 忍住三件事：</span>
                  不问“这是什么恐龙？”、不指导“塔应该这么搭”、不纠正“搭歪了”。
                </div>
              </div>
            </div>

            <button type="button" data-testid="parent-weekly-action-toggle" aria-pressed={prefs.completedWeeklyAction}
              onClick={() => updateCaregiverPrefs(current => ({ ...current, completedWeeklyAction: !current.completedWeeklyAction }))}
              className="min-h-[48px] w-full bg-[#FFFCF7] border border-[#DFD6C5] rounded-2xl p-3 text-sm font-bold text-[#2A2622] text-left cursor-pointer">
              {prefs.completedWeeklyAction ? '已记录本周特别时光（点击取消）' : '记录本周已完成一次特别时光'}
            </button>

            {/* Weekly Lessons from New Beginnings */}
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-[#5B5248] uppercase tracking-wider">
                New Beginnings 核心微课系列：
              </h4>
              <div className="grid sm:grid-cols-2 gap-3.5">
                {INITIAL_WEEKLY_LESSONS.map((lesson) => (
                  <div
                    key={lesson.week}
                    className="bg-[#FFFCF7] p-5 rounded-3xl border border-[#DFD6C5] shadow-xs space-y-2 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-[var(--qy-twilight-ink)]">{lesson.pillar}</span>
                        <span className="text-[#6C6359]">{lesson.duration}</span>
                      </div>
                      <h5 className="text-sm font-bold text-[#2A2622]">{lesson.title}</h5>
                      <p className="text-xs text-[#5B5248] mt-1 leading-relaxed">
                        {lesson.description}
                      </p>
                    </div>

                    <div className="p-3 bg-[var(--qy-ochre-bg)]/75 rounded-2xl border border-[var(--qy-ochre-border)] text-xs text-[var(--qy-ochre-ink)] font-medium mt-3">
                      🎯 {lesson.coreAction}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: 一致性清单与平行育儿 ================= */}
        {activeTab === 'consistency' && (
          <div className="space-y-5">
            <div className="bg-[#FFFCF7] p-5 sm:p-6 rounded-3xl border border-[#DFD6C5] shadow-xs space-y-4">
              <div>
                <h3 className="text-base font-bold text-[#2A2622]">
                  跨照护场景一致性核对清单
                </h3>
                <p className="text-xs text-[#6C6359] mt-1">
                  不需要所有事情都一模一样，但核心安全与睡前惯例的一致，能给6岁孩子极大的安全感
                </p>
              </div>

              <div className="space-y-2.5">
                {consistencyItems.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    data-testid={`parent-consistency-item-${item.id}`}
                    aria-pressed={item.checked}
                    onClick={() => toggleConsistencyItem(item.id)}
                    className="qy-3d-wood-tile w-full text-left min-h-[48px] p-3.5 rounded-2xl border border-[#DFD6C5] hover:border-[var(--qy-moonlit-border)] flex items-center justify-between gap-3 cursor-pointer bg-[#F6F3EC]"
                  >
                    <div>
                      <span className="text-xs font-bold text-[#2A2622] block">{item.title}</span>
                      <span className="text-xs text-[#6C6359]">{item.desc}</span>
                    </div>
                    <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-colors ${
                      item.checked ? 'bg-[var(--qy-moonlit-ink)] border-[var(--qy-moonlit-ink)] text-[#FFFCF7]' : 'border-[#C6B9A3] bg-[#FFFCF7]'
                    }`}>
                      {item.checked && <CheckCircle2 className="w-4 h-4" />}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {windDownSelector}
            <OffscreenRelayCard completedLeaves={Boolean(isDemoMode) ? [] : completedLeaves} medals={Boolean(isDemoMode) ? [] : medals} />

            {/* Parallel Parenting template for high-conflict situations */}
            <div className="bg-[#F6F3EC] border border-[#DFD6C5] rounded-3xl p-5 space-y-3">
              <span className="text-xs font-bold text-[var(--qy-moonlit-ink)] uppercase tracking-wide">
                🛡️ 照护人沟通冲突时的平行育儿模板（BIFF 原则）：
              </span>
              <p className="text-xs text-[#5B5248] leading-relaxed">
                若双方照护人或分住父母之间沟通存在张力，遵循 <strong>BIFF 沟通法</strong>（简短 Brief、信息性 Informative、友好 Friendly、坚定 Firm）：
                仅使用书面文字、仅沟通孩子的接送与就医事实，不发表个人评论，不延伸过去的恩怨。
              </p>
              <div className="p-3 bg-[#FFFCF7] rounded-2xl border border-[#DFD6C5] text-xs text-[#4A433B]">
                <strong>示范模板：</strong>“孩子已带齐下周画具，周五下午4:30按时在校门口接送。周三需要带水彩笔已装在背包侧袋。祝顺利。”
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 5: 趋势信号看板 & 成长观察日志 ================= */}
        {activeTab === 'insights' && (
          <div className="space-y-5">
            <GrowthObservationLog />

            <div className="bg-[#FFFCF7] p-5 sm:p-6 rounded-3xl border border-[#DFD6C5] shadow-xs space-y-4">
              <div>
                <h3 className="text-base font-bold text-[#2A2622]">
                  总体信号与支持提示
                </h3>
                <p className="text-xs text-[#6C6359] mt-1">
                  只展示情绪词汇与平静办法的运用趋势；绝不展示孩子的私密语音、秘密抽屉涂画与原话。
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div className="p-4 bg-[var(--qy-twilight-bg)]/80 rounded-2xl border border-[var(--qy-twilight-border)] text-center">
                  <span className="text-xs text-[var(--qy-twilight-ink)] block">最近天气记录</span>
                  <span className="text-2xl font-black text-[var(--qy-twilight-ink)] mt-1 block">
                    {todayWeather?.primary === 'sunny'
                      ? '☀️ 晴天'
                      : todayWeather?.primary === 'stormy'
                      ? '⛈️ 雷雨'
                      : todayWeather?.primary === 'rainy'
                      ? '🌧️ 雨天'
                      : todayWeather?.primary === 'foggy'
                      ? '🌫️ 雾天'
                      : todayWeather?.primary === 'opt_out'
                      ? '🌿 自主保留（未选择）'
                      : '⛅ 阴天/多云'}
                  </span>
                  <span className="text-xs text-[var(--qy-twilight-ink)] mt-1 block">
                    {todayWeather?.primary === 'opt_out' ? '自主选择探索节奏' : `强度感受：${todayWeather?.intensity || 3} 级`}
                  </span>
                </div>

                <div className="p-4 bg-[var(--qy-moss-bg)]/80 rounded-2xl border border-[var(--qy-moss-border)] text-center">
                  <span className="text-xs text-[var(--qy-moss-ink)] block">已完成叶片探索</span>
                  <span className="text-2xl font-black text-[var(--qy-moss-ink)] mt-1 block">
                    {completedLeaves.length} / {INITIAL_LEAF_SCENARIOS.length} 片
                  </span>
                  <span className="text-xs text-[var(--qy-moss-ink)] mt-1 block">多角度观察、规则与边界</span>
                </div>

                <div className="p-4 bg-[var(--qy-ochre-bg)]/80 rounded-2xl border border-[var(--qy-ochre-border)] text-center">
                  <span className="text-xs text-[var(--qy-ochre-ink)] block">自主运用思考工具</span>
                  <span className="text-2xl font-black text-[var(--qy-ochre-ink)] mt-1 block">
                    {parentObservations.reduce((acc, cur) => acc + cur.selfInitiatedCount, 0)} 次
                  </span>
                  <span className="text-xs text-[var(--qy-ochre-ink)] mt-1 block">正在自发驱动脚手架淡出</span>
                </div>
              </div>

              {(() => {
                const expMetrics = getChildSessionExperienceMetrics();
                const playtestMetrics = getPlaytestExperienceMetrics();
                const hasData = Boolean(
                  expMetrics.lastUpdatedAt !== null ||
                    expMetrics.completedDetectiveCaseIds.length > 0 ||
                    expMetrics.completedFriendHomeScenarioIds.length > 0 ||
                    expMetrics.pausedFriendHomeScenarioIds.length > 0 ||
                    expMetrics.completedStoryLeafIds.length > 0 ||
                    expMetrics.storyGroveTransferAttempts.length > 0 ||
                    expMetrics.exploredTransitionSliceIds.length > 0 ||
                    expMetrics.pausedTransitionSliceIds.length > 0 ||
                    expMetrics.totalCluesClassified > 0 ||
                    expMetrics.hypothesisRevisionCount > 0 ||
                    expMetrics.completedTransferScenarioIds.length > 0
                );
                const hasPlaytestData = Boolean(
                  playtestMetrics.lastUpdatedAt !== null ||
                    playtestMetrics.completedDetectiveCaseIds.length > 0 ||
                    playtestMetrics.exploredTransitionSliceIds.length > 0 ||
                    playtestMetrics.totalCluesClassified > 0 ||
                    playtestMetrics.hypothesisRevisionCount > 0 ||
                    playtestMetrics.completedTransferScenarioIds.length > 0
                );
                const accuracyPct =
                  expMetrics.totalCluesClassified > 0
                    ? Math.round((expMetrics.firstTryCorrectClassifications / expMetrics.totalCluesClassified) * 100)
                    : 0;
                return (
                  <div
                    data-testid="parent-cognitive-process-metrics"
                    className="p-4 bg-[var(--qy-moonlit-bg)]/75 rounded-2xl border border-[var(--qy-moonlit-border)] space-y-2.5"
                  >
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <span className="text-sm font-black text-[var(--qy-moonlit-ink)] block">
                          🔍 六层思考过程行为记录（儿童探索客观计数）
                        </span>
                        <span className="text-xs sm:text-sm text-[#5B5248] leading-relaxed block mt-0.5">
                          记录孩子在探险游戏与故事林中“分清事实、修正判断、表达边界”的真实尝试，自动隔离成人内测数据。
                        </span>
                      </div>
                      <span className="text-xs font-bold bg-[var(--qy-moonlit-bg)] text-[var(--qy-moonlit-ink)] border border-[var(--qy-moonlit-border)] px-2.5 py-0.5 rounded-full">
                        不记录私密原话 · 已隔离成人内测数据
                      </span>
                    </div>
                    {!hasData ? (
                      <div
                        data-testid="parent-cognitive-process-empty"
                        className="p-3 bg-[#FFFCF7] rounded-xl border border-[#DFD6C5] text-xs text-[#6C6359] text-center font-medium"
                      >
                        尚无记录（待孩子在正式儿童会话中开始探索后自动生成客观计数）
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-center">
                        <div className="p-2.5 bg-[#FFFCF7] rounded-xl border border-[#DFD6C5]">
                          <span className="text-xs text-[#6C6359] block">已完成侦探案件</span>
                          <span className="text-base font-black text-[var(--qy-moonlit-ink)]">
                            {expMetrics.completedDetectiveCaseIds.length} 起
                          </span>
                        </div>
                        <div className="p-2.5 bg-[#FFFCF7] rounded-xl border border-[#DFD6C5]">
                          <span className="text-xs text-[#6C6359] block">新证据后修正判断</span>
                          <span className="text-base font-black text-[var(--qy-moss-ink)]">
                            {expMetrics.hypothesisRevisionCount} 次
                          </span>
                        </div>
                        <div className="p-2.5 bg-[#FFFCF7] rounded-xl border border-[#DFD6C5]">
                          <span className="text-xs text-[#6C6359] block">事实/猜测首次分准</span>
                          <span className="text-base font-black text-[var(--qy-ochre-ink)]">
                            {expMetrics.totalCluesClassified > 0 ? `${accuracyPct}%` : '尚无记录'}
                          </span>
                        </div>
                        <div
                          data-testid="parent-friend-home-semantic-counts"
                          className="p-2.5 bg-[#FFFCF7] rounded-xl border border-[#DFD6C5]"
                        >
                          <span className="text-xs text-[#6C6359] block">社交边界（完成 / 暂停）</span>
                          <span className="text-base font-black text-[var(--qy-hibiscus-ink)]">
                            完成 {expMetrics.completedFriendHomeScenarioIds.length} 幕 / 主动暂停{' '}
                            {expMetrics.pausedFriendHomeScenarioIds.length} 次
                          </span>
                        </div>
                        <div
                          data-testid="parent-story-grove-transfer-counts"
                          className="p-2.5 bg-[#FFFCF7] rounded-xl border border-[#DFD6C5]"
                        >
                          <span className="text-xs text-[#6C6359] block">故事林探索与迁移</span>
                          <span className="text-base font-black text-[var(--qy-moss-ink)]">
                            {expMetrics.completedStoryLeafIds.length} 叶 /{' '}
                            {expMetrics.storyGroveTransferAttempts.filter((a) => a.isCompleted).length} 次迁移
                          </span>
                        </div>
                        <div
                          data-testid="parent-transition-bridge-counts"
                          className="p-2.5 bg-[#FFFCF7] rounded-xl border border-[#DFD6C5]"
                        >
                          <span className="text-xs text-[#6C6359] block">出行与小住情境（探索 / 暂停）</span>
                          <span className="text-base font-black text-[var(--qy-twilight-ink)]">
                            探索 {expMetrics.exploredTransitionSliceIds.length} 幕 / 主动暂停{' '}
                            {expMetrics.pausedTransitionSliceIds.length} 次
                          </span>
                        </div>
                      </div>
                    )}
                    {hasPlaytestData && (
                      <div
                        data-testid="parent-playtest-isolation-note"
                        className="px-3 py-1.5 bg-[var(--qy-ochre-bg)] border border-[var(--qy-ochre-border)] rounded-xl text-xs font-bold text-[var(--qy-ochre-ink)]"
                      >
                        🧪 本机同时存在成人内测试玩记录（已完成 {playtestMetrics.completedDetectiveCaseIds.length} 起案件），已自动与儿童会话成长记录隔离。
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="p-4 bg-[#F6F3EC] rounded-2xl border border-[#DFD6C5] text-sm text-[#5B5248] leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <strong>今晚建议行动：</strong>孩子今天身体感觉主要是“{todayWeather?.bodySensations.join('、') || '松松的'}”，
                  睡前花10分钟聊聊今天最开心的一件小事，给孩子一个温暖踏实的晚安拥抱。
                </div>
                <button
                  type="button"
                  onClick={openPocketTips}
                  className="qy-3d-wood-tile min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FFFCF7] hover:bg-[var(--qy-ochre-bg)] border border-[#DFD6C5] hover:border-[var(--qy-ochre-border)] text-xs sm:text-sm font-bold text-[#5A3F1B] shrink-0 cursor-pointer"
                >
                  查看小百科与话术 →
                </button>
              </div>

              {/* Privacy Protection and Local Data Card */}
              <div className="p-4 sm:p-5 bg-[var(--qy-moss-bg)]/75 rounded-2xl border border-[var(--qy-moss-border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[var(--qy-moss-bg)] border border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[#2A2622] flex items-center gap-1.5">
                      <span>儿童与家庭数据隐私安全承诺</span>
                      <span className="text-xs bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)] px-2 py-0.5 rounded-full font-bold">
                        本地安全 · 零云端上传
                      </span>
                    </h4>
                    <p className="text-xs text-[#5B5248] mt-0.5">
                      孩子的语音、画作与思考记录全程仅保存在当前设备本地，不上传任何外部服务器，完全守护家庭隐私。
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    data-testid="parent-change-passcode-btn"
                    onClick={() => setIsChangePasscodeOpen(true)}
                    className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-4 py-2.5 bg-[#FAF7F0] hover:bg-[#F2E5C9] text-[#5A3F1B] border border-[#CFA66B] rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>修改家长密码</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDriveOpen(true)}
                    className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-4 py-2.5 bg-[var(--qy-moss-ink)] hover:opacity-95 text-[#FFFCF7] rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>查看隐私声明与本地管理</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 6: 安全与危机热线 ================= */}
        {activeTab === 'safety' && (
          <div className="space-y-5">
            <div className="bg-[var(--qy-hibiscus-bg)]/75 border-2 border-[var(--qy-hibiscus-border)] rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-6 h-6 text-[var(--qy-hibiscus-ink)]" />
                <h3 className="text-base sm:text-lg font-bold text-[var(--qy-hibiscus-ink)]">
                  三级安全预警系统与专业支持通道
                </h3>
              </div>
              <p className="text-xs text-[var(--qy-hibiscus-ink)] leading-relaxed">
                本产品定位为健康与认知成长促进，不做临床诊断或治疗。遇到中重度困扰时，请及时联络专业医疗或心理援助热线。
              </p>

              {/* Three tiers overview */}
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 bg-[#FFFCF7] rounded-2xl border border-[var(--qy-moss-border)]">
                  <span className="font-bold text-[var(--qy-moss-ink)] block mb-1">🟢 绿级：日常波动</span>
                  <p className="text-[#5B5248] leading-relaxed">短暂的情绪起伏、想念或退行。继续陪伴与微课支持。</p>
                </div>

                <div className="p-3.5 bg-[#FFFCF7] rounded-2xl border border-[var(--qy-ochre-border)]">
                  <span className="font-bold text-[var(--qy-ochre-ink)] block mb-1">🟡 黄级：需关注信号</span>
                  <p className="text-[#5B5248] leading-relaxed">睡眠、食欲退行或攻击持续数周；反复自责。建议联络学校心理老师或儿童保健门诊。</p>
                </div>

                <div className="p-3.5 bg-[#FFFCF7] rounded-2xl border border-[var(--qy-hibiscus-border)]">
                  <span className="font-bold text-[var(--qy-hibiscus-ink)] block mb-1">🔴 红级：紧急干预</span>
                  <p className="text-[#5B5248] leading-relaxed">表达自伤想消失、家暴或虐待威胁。立即启动保护并拨打专业热线。</p>
                </div>
              </div>

              {/* Emergency Hotlines */}
              <div className="p-4 bg-[#FFFCF7] rounded-2xl border border-[var(--qy-hibiscus-border)] space-y-2">
                <span className="text-xs font-bold text-[#2A2622] block">全国权威心理援助与求助通道：</span>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#F6F3EC] border border-[#DFD6C5] flex items-center justify-between">
                    <div>
                      <strong className="text-xs text-[var(--qy-hibiscus-ink)] block">12356 全国统一心理援助热线</strong>
                      <span className="text-xs text-[#6C6359]">24小时免费心理辅导</span>
                    </div>
                    <a
                      href="tel:12356"
                      className="min-h-[44px] flex items-center px-3.5 py-1.5 bg-[var(--qy-hibiscus-ink)] text-[#FFFCF7] rounded-lg text-xs font-bold"
                    >
                      拨打
                    </a>
                  </div>

                  <div className="p-3 rounded-xl bg-[#F6F3EC] border border-[#DFD6C5] flex items-center justify-between">
                    <div>
                      <strong className="text-xs text-[var(--qy-twilight-ink)] block">12355 青少年服务热线</strong>
                      <span className="text-xs text-[#6C6359]">共青团青少年心理与法律援助</span>
                    </div>
                    <a
                      href="tel:12355"
                      className="min-h-[44px] flex items-center px-3.5 py-1.5 bg-[var(--qy-twilight-ink)] text-[#FFFCF7] rounded-lg text-xs font-bold"
                    >
                      拨打
                    </a>
                  </div>
                </div>

                <p className="text-xs text-[#6C6359] mt-2">
                  *紧急危急人身安全情况下，请直接拨打 110 或 120。家暴与高冲突家庭应立即寻求人身保护与专业机构庇护。
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 10: 内容安全审核台 (CONTENT AUDIT CONSOLE) ================= */}
        {activeTab === 'audit' && (
          <ContentAuditConsole />
        )}
        </div>

        {/* Privacy Declaration Modal */}
        <PrivacyDeclarationModal
          isOpen={isDriveOpen}
          onClose={() => setIsDriveOpen(false)}
        />

        {/* Change Parent Passcode Modal */}
        <ParentGateModal
          isOpen={isChangePasscodeOpen}
          mode="change"
          onClose={() => setIsChangePasscodeOpen(false)}
          onSuccess={() => setIsChangePasscodeOpen(false)}
        />

      </div>
    </div>
  );
};
