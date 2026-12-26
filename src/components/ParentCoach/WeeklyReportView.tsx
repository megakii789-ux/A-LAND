import React, { useState, useEffect, useRef } from 'react';
import {
  Brain,
  Heart,
  Calendar,
  RefreshCw,
  Award,
  ShieldCheck,
  CheckCircle2,
  Lightbulb,
  Sun,
  Cloud,
  CloudRain,
  CloudLightning,
  FileText,
  Share2,
  ClipboardList,
  X
} from 'lucide-react';
import { WeeklyReportData, WeatherType } from '../../types';
import { INSUFFICIENT_OBSERVATION_TEXT } from '../../services/weeklyReportService';

interface WeeklyReportViewProps {
  report: WeeklyReportData;
  isLoading: boolean;
  onRefresh: () => void;
  isAiPowered?: boolean;
}

export const WeeklyReportView: React.FC<WeeklyReportViewProps> = ({
  report,
  isLoading,
  onRefresh,
}) => {
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [fallbackSummaryText, setFallbackSummaryText] = useState<string | null>(null);
  const [reminderSaved, setReminderSaved] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fallbackTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (fallbackSummaryText && fallbackTextareaRef.current) {
      fallbackTextareaRef.current.focus();
      fallbackTextareaRef.current.select();
    }
  }, [fallbackSummaryText]);

  const getWeatherIcon = (type: WeatherType) => {
    switch (type) {
      case 'sunny':
        return <Sun className="w-5 h-5 text-[var(--qy-ochre-ink)]" />;
      case 'cloudy':
        return <Cloud className="w-5 h-5 text-[var(--qy-twilight-ink)]" />;
      case 'rainy':
        return <CloudRain className="w-5 h-5 text-[var(--qy-twilight-ink)]" />;
      case 'stormy':
        return <CloudLightning className="w-5 h-5 text-[var(--qy-moonlit-ink)]" />;
      case 'foggy':
        return <Cloud className="w-5 h-5 text-[#6C6359]" />;
      case 'opt_out':
      default:
        return <Cloud className="w-5 h-5 text-[#6C6359]" />;
    }
  };

  const weatherLabelMap: Record<WeatherType, string> = {
    sunny: '晴天',
    cloudy: '多云',
    rainy: '雨天',
    stormy: '雷雨',
    foggy: '薄雾',
    opt_out: '未选择/保留'
  };

  const hasWeatherRecords = report.totalWeatherLogs > 0;
  const hasPracticeRecords = report.thinkingToolPractices > 0;

  const handleShareReport = async () => {
    const summaryText = `【晴雨小岛 · 本机客观活动记录摘要】
周期：${report.dateRange}
天气记录：${hasWeatherRecords ? `共 ${report.totalWeatherLogs} 次（最多为${weatherLabelMap[report.primaryDominantEmotion]}）` : INSUFFICIENT_OBSERVATION_TEXT}
客观活动计数：${hasPracticeRecords ? `${report.thinkingToolPractices} 项记录` : INSUFFICIENT_OBSERVATION_TEXT}
说明：${report.executiveSummary}
本周建议动作：${report.suggestedFocusForNextWeek}`;

    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(summaryText);
        setFallbackSummaryText(null);
        setCopiedNotice(true);
        if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => {
          copyTimerRef.current = null;
          setCopiedNotice(false);
        }, 2500);
        return;
      } catch {
        // Clipboard permission denied or unavailable; reveal selectable text fallback below.
      }
    }

    setCopiedNotice(false);
    setFallbackSummaryText(summaryText);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner & Control Bar (Editorial Forest Moss Gradient) */}
      <div className="bg-linear-to-r from-[#254A33] via-[#3B6E4C] to-[#3A6D8C] text-[#FFFCF7] rounded-3xl p-4 sm:p-6 md:p-7 shadow-lg border border-[#254A33]/30 relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-[#FFFCF7]/10 blur-xl pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 w-48 h-48 rounded-full bg-[#F0D59B]/15 blur-xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-[#FFFCF7]/20 text-[#FFFCF7] backdrop-blur-xs flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                本机客观活动记录与养育参考
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#F0D59B] text-[#3A280F] flex items-center gap-1">
                <ClipboardList className="w-3 h-3" />
                仅统计可追溯客观记录 · 非心理能力评估
              </span>
            </div>
            <h2 className="text-lg sm:text-2xl font-black tracking-tight leading-snug">
              只记录发生过的具体活动，不给孩子打心理分或贴能力标签
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#EBF2EA]">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                统计周期：{report.dateRange}
              </span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span>更新时间：{report.generatedAt}</span>
            </div>
          </div>

          <div className="w-full md:w-auto grid grid-cols-2 sm:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleShareReport}
              className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#FFFCF7]/15 hover:bg-[#FFFCF7]/25 active:scale-[0.97] text-[#FFFCF7] font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer backdrop-blur-xs whitespace-nowrap"
              title="复制客观记录摘要至剪贴板"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>{copiedNotice ? '已复制记录摘要！' : '复制摘要'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onRefresh();
              }}
              disabled={isLoading}
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FFFCF7] text-[#254A33] hover:bg-[#EBF2EA] active:scale-[0.97] font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-md cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? '正在刷新记录...' : '刷新客观记录'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 剪贴板不可用时的可手动选中复制回退面板 */}
      {fallbackSummaryText && (
        <div
          role="status"
          data-testid="weekly-report-clipboard-fallback"
          className="bg-[#FFFCF7] border-2 border-[var(--qy-ochre-border)] rounded-2xl p-4 space-y-2.5 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-[var(--qy-ochre-ink)]">
              当前环境无法自动写入剪贴板，请直接选中或长按复制下方摘要：
            </span>
            <button
              type="button"
              onClick={() => setFallbackSummaryText(null)}
              className="min-h-[44px] min-w-[44px] rounded-xl text-[#5B5248] hover:text-[#2A2622] hover:bg-[#F6F3EC] flex items-center justify-center cursor-pointer"
              aria-label="关闭手动复制框"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <textarea
            ref={fallbackTextareaRef}
            readOnly
            rows={5}
            value={fallbackSummaryText}
            onClick={(e) => e.currentTarget.select()}
            aria-label="本机客观活动记录摘要文本"
            className="w-full p-3 rounded-xl border border-[#DFD6C5] bg-[#F6F3EC] text-sm text-[#2A2622] leading-relaxed select-all focus:outline-hidden focus:ring-2 focus:ring-[var(--qy-ochre-border)]"
          />
        </div>
      )}

      {/* 4 Core Objective Data Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Metric 1: 天气记录计数 */}
        <div className="bg-[#FFFCF7] p-4 sm:p-5 rounded-2xl border border-[#DFD6C5] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[#6C6359] font-bold mb-2">
            <span>本机天气点选记录</span>
            {getWeatherIcon(report.primaryDominantEmotion)}
          </div>
          <div>
            {hasWeatherRecords ? (
              <>
                <div className="text-xl sm:text-2xl font-black text-[#2A2622] flex items-center gap-1.5">
                  <span>{weatherLabelMap[report.primaryDominantEmotion]}</span>
                  <span className="text-xs font-bold text-[#6C6359]">
                    ({report.weatherDistribution[report.primaryDominantEmotion] || 0}次)
                  </span>
                </div>
                <p className="text-xs text-[#6C6359] mt-1">
                  本周期共记录 {report.totalWeatherLogs} 次天气选择
                </p>
              </>
            ) : (
              <>
                <div className="text-base sm:text-lg font-black text-[#5B5248]">
                  {INSUFFICIENT_OBSERVATION_TEXT}
                </div>
                <p className="text-xs text-[#6C6359] mt-1">
                  共记录 0 次，空数据不生成默认天气次数
                </p>
              </>
            )}
          </div>
        </div>

        {/* Metric 2: 客观活动与观察计数 */}
        <div className="bg-[#FFFCF7] p-4 sm:p-5 rounded-2xl border border-[#DFD6C5] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[#6C6359] font-bold mb-2">
            <span>客观活动与观察记录</span>
            <Brain className="w-5 h-5 text-[var(--qy-moonlit-ink)]" />
          </div>
          <div>
            {hasPracticeRecords ? (
              <>
                <div className="text-xl sm:text-2xl font-black text-[var(--qy-moonlit-ink)]">
                  {report.thinkingToolPractices} <span className="text-xs font-bold text-[#5B5248]">项可追溯记录</span>
                </div>
                <p className="text-xs text-[#6C6359] mt-1">
                  分({report.fenCount}) · 通({report.tongCount}) · 择({report.zeCount})（不做比例估算）
                </p>
              </>
            ) : (
              <>
                <div className="text-base sm:text-lg font-black text-[#5B5248]">
                  {INSUFFICIENT_OBSERVATION_TEXT}
                </div>
                <p className="text-xs text-[#6C6359] mt-1">
                  分(0) · 通(0) · 择(0)（不设最少练习次数）
                </p>
              </>
            )}
          </div>
        </div>

        {/* Metric 3: 评估边界说明（替代原“自主平复良好”） */}
        <div className="bg-[#FFFCF7] p-4 sm:p-5 rounded-2xl border border-[#DFD6C5] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[#6C6359] font-bold mb-2">
            <span>能力与情绪评估边界</span>
            <ClipboardList className="w-5 h-5 text-[var(--qy-moss-ink)]" />
          </div>
          <div>
            <div className="text-base sm:text-lg font-black text-[#2A2622] flex items-baseline gap-1">
              <span>{hasWeatherRecords || hasPracticeRecords ? '仅保留客观记录' : INSUFFICIENT_OBSERVATION_TEXT}</span>
            </div>
            <p className="text-xs text-[#6C6359] mt-1">
              不设心理评分，不推断平复力或已掌握能力
            </p>
          </div>
        </div>

        {/* Metric 4: 本机活动标记与本地求助点击 */}
        <div className="bg-[#FFFCF7] p-4 sm:p-5 rounded-2xl border border-[#DFD6C5] shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[#6C6359] font-bold mb-2">
            <span>本机标记与求助点击</span>
            <Award className="w-5 h-5 text-[var(--qy-ochre-ink)]" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-[var(--qy-ochre-ink)] flex items-center gap-2">
              <span>{report.unlockedMedalsCount} 项活动标记</span>
            </div>
            <p className="text-xs text-[#6C6359] mt-1">
              本机求助点击 {report.hugCount} 次（操作计数，非依恋能力评估）
            </p>
          </div>
        </div>
      </div>

      {/* Section 1: 客观记录说明 */}
      <div className="bg-[#F6F3EC] p-5 sm:p-6 rounded-3xl border border-[#DFD6C5] space-y-3">
        <h3 className="text-sm font-bold text-[#2A2622] flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-[var(--qy-ochre-ink)]" />
          <span>本周期客观活动记录说明</span>
        </h3>
        <p className="text-xs sm:text-sm text-[#4A433B] leading-relaxed font-medium">
          {report.executiveSummary}
        </p>
      </div>

      {/* Section 2: 天气记录与思考活动详情 */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Left: 天气点选记录 */}
        <div className="bg-[#FFFCF7] p-5 rounded-3xl border border-[#DFD6C5] shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#DFD6C5]/70 pb-3">
            <h4 className="text-sm font-bold text-[#2A2622] flex items-center gap-2">
              <Heart className="w-4 h-4 text-[var(--qy-hibiscus-ink)]" />
              <span>天气选择与身体感觉记录</span>
            </h4>
            <span className="text-xs font-bold text-[#4A433B] bg-[#F6F3EC] border border-[#DFD6C5] px-2.5 py-0.5 rounded-full">
              客观计数
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-[#5B5248]">
              <span className="font-bold">本周期天气点选分布</span>
              <span>记录 {report.totalWeatherLogs} 次</span>
            </div>
            {hasWeatherRecords ? (
              <div className="flex h-3 rounded-full overflow-hidden bg-[#F6F3EC] border border-[#DFD6C5]">
                <div
                  style={{ width: `${(report.weatherDistribution.sunny / report.totalWeatherLogs) * 100}%` }}
                  className="bg-[#D89A48]"
                  title={`晴天: ${report.weatherDistribution.sunny}次`}
                />
                <div
                  style={{ width: `${(report.weatherDistribution.cloudy / report.totalWeatherLogs) * 100}%` }}
                  className="bg-[#6B97B8]"
                  title={`多云: ${report.weatherDistribution.cloudy}次`}
                />
                <div
                  style={{ width: `${(report.weatherDistribution.rainy / report.totalWeatherLogs) * 100}%` }}
                  className="bg-[#4A7596]"
                  title={`雨天: ${report.weatherDistribution.rainy}次`}
                />
                <div
                  style={{ width: `${(report.weatherDistribution.stormy / report.totalWeatherLogs) * 100}%` }}
                  className="bg-[#736493]"
                  title={`雷雨: ${report.weatherDistribution.stormy}次`}
                />
                <div
                  style={{ width: `${(report.weatherDistribution.foggy / report.totalWeatherLogs) * 100}%` }}
                  className="bg-[#B7AE9F]"
                  title={`雾天: ${report.weatherDistribution.foggy}次`}
                />
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-[#F6F3EC] border border-[#DFD6C5] text-xs text-[#6C6359] text-center">
                {INSUFFICIENT_OBSERVATION_TEXT}
              </div>
            )}
            <div className="flex flex-wrap gap-3 text-xs text-[#6C6359] pt-1">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#D89A48]" />
                晴天 {report.weatherDistribution.sunny}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#6B97B8]" />
                多云 {report.weatherDistribution.cloudy}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#4A7596]" />
                雨天 {report.weatherDistribution.rainy}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#736493]" />
                雷雨 {report.weatherDistribution.stormy}
              </span>
            </div>
          </div>

          <div className="space-y-3 text-xs text-[#4A433B]">
            <div className="p-3 bg-[var(--qy-hibiscus-bg)]/60 rounded-2xl border border-[var(--qy-hibiscus-border)]/70">
              <span className="font-bold text-[var(--qy-hibiscus-ink)] block mb-0.5">天气点选记录：</span>
              <p className="leading-relaxed">{report.emotionalTrajectoryAnalysis.pattern}</p>
            </div>
            <div className="p-3 bg-[var(--qy-twilight-bg)]/60 rounded-2xl border border-[var(--qy-twilight-border)]/70">
              <span className="font-bold text-[var(--qy-twilight-ink)] block mb-0.5">身体感觉词汇记录：</span>
              <p className="leading-relaxed">{report.emotionalTrajectoryAnalysis.bodyAwarenessNote}</p>
            </div>
            <div className="p-3 bg-[var(--qy-moss-bg)]/60 rounded-2xl border border-[var(--qy-moss-border)]/70">
              <span className="font-bold text-[var(--qy-moss-ink)] block mb-0.5">记录解释说明：</span>
              <p className="leading-relaxed">{report.emotionalTrajectoryAnalysis.soothingCapacity}</p>
            </div>
          </div>
        </div>

        {/* Right: 思考活动与家长观察记录 */}
        <div className="bg-[#FFFCF7] p-5 rounded-3xl border border-[#DFD6C5] shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#DFD6C5]/70 pb-3">
            <h4 className="text-sm font-bold text-[#2A2622] flex items-center gap-2">
              <Brain className="w-4 h-4 text-[var(--qy-moonlit-ink)]" />
              <span>“分·通·择” 明确记录与陪伴说明</span>
            </h4>
            <span className="text-xs font-bold text-[var(--qy-moonlit-ink)] bg-[var(--qy-moonlit-bg)] border border-[var(--qy-moonlit-border)] px-2.5 py-0.5 rounded-full">
              不估算次数
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="p-3 bg-[var(--qy-moonlit-bg)]/70 rounded-2xl border border-[var(--qy-moonlit-border)] text-center">
              <span className="text-xs font-bold text-[var(--qy-moonlit-ink)] block">1. 分一分</span>
              <span className="text-xl font-black text-[var(--qy-moonlit-ink)] mt-0.5 block">{report.fenCount}次</span>
              <span className="text-xs text-[#6C6359]">明确记录</span>
            </div>
            <div className="p-3 bg-[var(--qy-ochre-bg)]/70 rounded-2xl border border-[var(--qy-ochre-border)] text-center">
              <span className="text-xs font-bold text-[var(--qy-ochre-ink)] block">2. 通一通</span>
              <span className="text-xl font-black text-[var(--qy-ochre-ink)] mt-0.5 block">{report.tongCount}次</span>
              <span className="text-xs text-[#6C6359]">明确记录</span>
            </div>
            <div className="p-3 bg-[var(--qy-moss-bg)]/70 rounded-2xl border border-[var(--qy-moss-border)] text-center">
              <span className="text-xs font-bold text-[var(--qy-moss-ink)] block">3. 择一择</span>
              <span className="text-xl font-black text-[var(--qy-moss-ink)] mt-0.5 block">{report.zeCount}次</span>
              <span className="text-xs text-[#6C6359]">明确记录</span>
            </div>
          </div>

          <div className="space-y-3 text-xs text-[#4A433B]">
            <div className="p-3 bg-[#F6F3EC] rounded-2xl border border-[#DFD6C5]">
              <span className="font-bold text-[#2A2622] block mb-0.5">可追溯活动来源：</span>
              <p className="leading-relaxed">{report.thinkingPracticeReview.highlight}</p>
            </div>
            <div className="p-3 bg-[var(--qy-ochre-bg)]/60 rounded-2xl border border-[var(--qy-ochre-border)]/70">
              <span className="font-bold text-[var(--qy-ochre-ink)] block mb-0.5">脚手架与证据原则：</span>
              <p className="leading-relaxed">{report.thinkingPracticeReview.stageDescription}</p>
            </div>
            <div className="p-3 bg-[var(--qy-moss-bg)]/60 rounded-2xl border border-[var(--qy-moss-border)]/70">
              <span className="font-bold text-[var(--qy-moss-ink)] block mb-0.5">日常陪伴建议：</span>
              <p className="leading-relaxed">{report.thinkingPracticeReview.scaffoldingAdvice}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: 养育参考建议 */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-[#2A2622] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[var(--qy-moss-ink)]" />
              <span>日常陪伴话术参考（通用家庭沟通工具）</span>
            </h3>
            <p className="text-xs text-[#6C6359] mt-0.5">
              以下为给照顾者的日常沟通参考，不是针对孩子的心理诊断或治疗处方
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {report.personalizedParentingTips.map((tip) => (
            <div
              key={tip.id}
              className="bg-[#FFFCF7] p-5 rounded-3xl border border-[#DFD6C5] hover:border-[var(--qy-moss-border)] shadow-2xs hover:shadow-xs transition-all space-y-3.5 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                    tip.category === '共情接纳'
                      ? 'bg-[var(--qy-hibiscus-bg)] text-[var(--qy-hibiscus-ink)] border border-[var(--qy-hibiscus-border)]'
                      : tip.category === '责任圈去中间人'
                      ? 'bg-[var(--qy-moonlit-bg)] text-[var(--qy-moonlit-ink)] border border-[var(--qy-moonlit-border)]'
                      : tip.category === '特别时光'
                      ? 'bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)]'
                      : 'bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border border-[var(--qy-moss-border)]'
                  }`}>
                    {tip.category}
                  </span>
                  <span className="text-xs text-[#6C6359]">家长沟通参考</span>
                </div>

                <h4 className="text-sm font-black text-[#2A2622] leading-snug">
                  {tip.title}
                </h4>

                <p className="text-xs text-[#5B5248] leading-relaxed">
                  {tip.advice}
                </p>
              </div>

              <div className="space-y-2">
                <div className="p-3.5 bg-[var(--qy-moss-bg)]/70 border border-[var(--qy-moss-border)] rounded-2xl">
                  <span className="text-xs font-extrabold text-[var(--qy-moss-ink)] flex items-center gap-1.5 mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--qy-moss-ink)] shrink-0" />
                    <span>大人可用的一句话/动作：</span>
                  </span>
                  <p className="text-xs text-[var(--qy-moss-ink)] font-bold leading-relaxed">
                    {tip.scriptAction}
                  </p>
                </div>

                <div className="text-xs text-[#5B5248] leading-relaxed bg-[#F6F3EC] p-2.5 rounded-xl border border-[#DFD6C5]">
                  <strong className="text-[#2A2622]">设计说明：</strong>
                  {tip.why}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 4: 下周微小聚焦目标 */}
      <div className="bg-[var(--qy-ochre-bg)]/85 border border-[var(--qy-ochre-border)] rounded-3xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[var(--qy-ochre-ink)] text-[#FFFCF7] flex items-center justify-center text-2xl shrink-0 shadow-inner">
              🎯
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-black text-[#2A2622]">
                本周只做一件能兑现的小事
              </h4>
              <p className="text-sm text-[var(--qy-ochre-ink)] mt-0.5 leading-relaxed font-medium">
                {report.suggestedFocusForNextWeek}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="weekly-report-reminder-btn"
            aria-pressed={reminderSaved}
            onClick={() => {
              setReminderSaved((prev) => !prev);
            }}
            className={`min-h-[56px] min-w-[56px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all active:scale-[0.97] shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5 ${
              reminderSaved
                ? 'bg-[var(--qy-moss-ink)] text-[#FFFCF7] hover:opacity-95'
                : 'bg-[var(--qy-ochre-ink)] text-[#FFFCF7] hover:opacity-95'
            }`}
          >
            {reminderSaved && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{reminderSaved ? '已在当前页面标记（点击取消）' : '标记本页提醒'}</span>
          </button>
        </div>

        {reminderSaved && (
          <div
            role="status"
            data-testid="weekly-report-reminder-status"
            className="p-3 rounded-2xl bg-[var(--qy-moss-bg)] border border-[var(--qy-moss-border)] text-sm text-[var(--qy-moss-ink)] font-bold flex items-center gap-2 leading-relaxed"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>已为您在本页高亮记下这件小事；保持轻松节奏，不用给自己打分。</span>
          </div>
        )}
      </div>
    </div>
  );
};
