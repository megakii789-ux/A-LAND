import React, { useState, useEffect } from 'react';
import { Volume2, VolumeX, RotateCcw, Pause, Play, Square, AlertCircle, Sparkles } from 'lucide-react';
import { speechNarrator, KaraokeSyncState, NarrationSession } from '../../utils/speech';
import { sounds } from '../../utils/sound';
import { CompanionAvatarSvg } from './CompanionIcons';

export interface ChildAudioBarProps {
  className?: string;
}

/**
 * 晴雨小岛 · 声文并茂儿童语音伴读与音效控制条 (Child Synchronized Karaoke Audio & Narrative Control Bar)
 * 严格遵循 AG-04A 声音与动效标准：
 * 1. 真实神经音源 + 毫秒级逐词/逐分句实时高亮伴读（Karaoke Sync）；
 * 2. 所有语音可重听、暂停或终止 (replay, pause/resume, stop)；
 * 3. 切换场景立即停止旧语音；
 * 4. 没有中文语音资源时明确提示，绝不静默假装朗读成功；
 * 5. 环境声音默认可关闭，绝不自动播放持续背景音；
 * 6. 触控目标不小于 56x56px，可见焦点环与完整无障碍支持。
 */
export const ChildAudioBar: React.FC<ChildAudioBarProps> = ({ className = '' }) => {
  const [isSpeaking, setIsSpeaking] = useState<boolean>(speechNarrator.getSpeaking());
  const [isPaused, setIsPaused] = useState<boolean>(speechNarrator.getIsPaused());
  const [voiceWarning, setVoiceWarning] = useState<string | null>(speechNarrator.getVoiceWarning());
  const [isSfxMuted, setIsSfxMuted] = useState<boolean>(sounds.getSfxMuted());
  const [isVoiceEnabled, setIsVoiceEnabled] = useState<boolean>(speechNarrator.getVoiceEnabled());
  const [activeProfileConfig, setActiveProfileConfig] = useState(() =>
    speechNarrator.getProfileConfig()
  );
  const [lastText, setLastText] = useState<string>(speechNarrator.getLastText());
  const [karaoke, setKaraoke] = useState<KaraokeSyncState>(speechNarrator.getKaraokeState());
  const [narrationSession, setNarrationSession] = useState<NarrationSession>(() =>
    speechNarrator.getNarrationSession()
  );

  useEffect(() => {
    const unsubscribeSpeech = speechNarrator.subscribe(() => {
      setIsSpeaking(speechNarrator.getSpeaking());
      setIsPaused(speechNarrator.getIsPaused());
      setVoiceWarning(speechNarrator.getVoiceWarning());
      setIsVoiceEnabled(speechNarrator.getVoiceEnabled());
      setActiveProfileConfig(speechNarrator.getProfileConfig());
      setLastText(speechNarrator.getLastText());
      setKaraoke(speechNarrator.getKaraokeState());
      setNarrationSession(speechNarrator.getNarrationSession());
    });
    const unsubscribeSound = sounds.subscribe(() => {
      setIsSfxMuted(sounds.getSfxMuted());
    });
    return () => {
      unsubscribeSpeech();
      unsubscribeSound();
    };
  }, []);

  const handleReplay = () => {
    speechNarrator.replay();
  };

  const handleTogglePause = () => {
    sounds.playTap();
    if (isPaused) {
      speechNarrator.resume();
    } else {
      speechNarrator.pause();
    }
  };

  const handleStop = () => {
    sounds.playTap();
    speechNarrator.stop();
  };

  const handleToggleVoice = () => {
    speechNarrator.setVoiceEnabled(!speechNarrator.getVoiceEnabled());
  };

  const handleToggleSfx = () => {
    const nextMuted = !isSfxMuted;
    sounds.setSfxMuted(nextMuted);
    setIsSfxMuted(nextMuted);
    if (!nextMuted) {
      sounds.playNatureChime();
    }
  };

  return (
    <div
      data-testid="child-audio-bar"
      data-companion-id={narrationSession.companionId}
      data-playback-status={narrationSession.playbackStatus}
      className={`w-full space-y-2 ${className}`}
    >
      {/* 1. 缺少中文语音资源时的明确提示栏 (绝不静默假装成功) */}
      {voiceWarning && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-center justify-between gap-2.5 p-3 sm:p-3.5 bg-[var(--qy-ochre-bg)] border-2 border-[var(--qy-ochre-border)] rounded-2xl shadow-xs text-[var(--qy-ochre-ink)] animate-in fade-in"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertCircle className="w-5 h-5 text-[var(--qy-ochre-ink)] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[var(--qy-ochre-ink)] leading-snug">
                {voiceWarning}
              </p>
              <p className="text-xs sm:text-sm text-[var(--qy-pebble-ink)] font-medium">
                所有内容均配有清晰大字与声文伴读，你也可以随时点击卡片听提示音
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => speechNarrator.dismissVoiceWarning()}
            className="px-3.5 py-2 text-sm font-black bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] active:scale-[0.97] motion-reduce:active:scale-100 text-[var(--qy-ochre-ink)] border border-[var(--qy-ochre-border)] rounded-xl transition-all motion-reduce:transition-none shrink-0 min-h-[56px] min-w-[56px] cursor-pointer focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none"
            aria-label="关闭语音提示"
          >
            知道了
          </button>
        </div>
      )}

      {/* 2. 声文并茂语音播报主控面板 (绘本留声机控制条) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 sm:p-3.5 qy-glass-wood rounded-2xl sm:rounded-[26px] border-2 border-[#CBBBA0]/80 relative overflow-hidden">
        {/* 实时伴读进度细条 */}
        {isSpeaking && (
          <div
            className="absolute bottom-0 left-0 h-1.5 bg-[#C2813B] transition-all duration-100 pointer-events-none rounded-r-full"
            style={{ width: `${Math.max(6, Math.round(karaoke.progressRatio * 100))}%` }}
            aria-hidden="true"
          />
        )}

        {/* 状态与声文同步实时高亮字幕预览 */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <div
            data-testid="audio-bar-companion-avatar"
            data-companion-id={narrationSession.companionId}
            className={`relative w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-all motion-reduce:transition-none p-0.5 border-2 ${
              isSpeaking && !isPaused
                ? 'bg-[#F8F0DF] border-[#CFA66B] ring-4 ring-[#E2B96F]/55 shadow-xs scale-[1.04] motion-reduce:scale-100'
                : isSpeaking
                ? 'bg-[#F8F0DF] border-[#CFA66B] ring-2 ring-[#E2B96F]/45 shadow-xs'
                : 'bg-[#FAF7F0] border-[#CBBBA0]'
            }`}
            aria-hidden="true"
          >
            {isSpeaking && !isPaused && (
              <span
                className="absolute -inset-1 rounded-full border-2 border-[#CFA66B]/60 animate-ping motion-reduce:hidden pointer-events-none"
                aria-hidden="true"
              />
            )}
            <CompanionAvatarSvg companionId={narrationSession.companionId} className="w-10 h-10 relative z-10" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                data-testid="audio-bar-companion-voice-badge"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#2A2622] whitespace-nowrap"
              >
                {isSpeaking && !isPaused && (
                  <span
                    className="inline-block w-2 h-2 rounded-full bg-[#C2813B] animate-pulse motion-reduce:animate-none shrink-0"
                    aria-hidden="true"
                  />
                )}
                {isSpeaking
                  ? isPaused
                    ? `${activeProfileConfig.companionName}语音已暂停`
                    : `${activeProfileConfig.companionName}正在轻声朗读`
                  : isVoiceEnabled
                    ? `${activeProfileConfig.companionName} · ${activeProfileConfig.name}`
                    : `${activeProfileConfig.companionName} · 字幕伴读（语音已关）`}
              </span>
              {(lastText || narrationSession.voiceSourceLabel) && (
                <span
                  data-testid="audio-bar-voice-source-label"
                  className={`inline-flex items-center gap-1 text-xs font-extrabold px-2 py-0.5 rounded-full border ${
                    karaoke.isPrebakedNeural
                      ? 'bg-[#F8F0DF] text-[#5A3F1B] border-[#CFA66B]'
                      : 'bg-[#EFECE5] text-[#463E35] border-[#B5AA99]'
                  }`}
                >
                  <Sparkles className="w-2.5 h-2.5 text-[#A66E2E]" />
                  <span>{karaoke.voiceSourceLabel || narrationSession.voiceSourceLabel}</span>
                </span>
              )}
            </div>

            {/* 声文同步逐词高亮字幕区 */}
            {karaoke.tokens.length > 0 ? (
              <p
                data-testid="karaoke-caption-line"
                className="text-xs sm:text-sm leading-relaxed mt-0.5 line-clamp-2"
              >
                {karaoke.tokens.map((tok, idx) => (
                  <span
                    key={`${idx}-${tok.offsetMs}`}
                    data-active={isSpeaking && tok.isActive ? 'true' : 'false'}
                    className={`transition-colors duration-100 rounded-md ${
                      isSpeaking && tok.isActive
                        ? 'bg-[#F0D59B] text-[#2A2622] font-black px-1 py-0.5 shadow-2xs'
                        : isSpeaking && tok.isPast
                        ? 'text-[#5A3F1B] font-bold'
                        : 'text-[#6C6359] font-medium'
                    }`}
                  >
                    {tok.text}
                  </span>
                ))}
              </p>
            ) : (
              <p
                data-testid="karaoke-caption-line"
                className="text-xs text-[#6C6359] font-medium truncate max-w-[200px] sm:max-w-[380px]"
              >
                {lastText || '点击任意地点或听问候按钮，体验声文同步伴读'}
              </p>
            )}
          </div>
        </div>

        {/* 核心操作控制组 (每个触控区域 >= 56x56px) */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {/* 重听按钮 */}
          <button
            type="button"
            data-testid="audio-bar-replay-btn"
            onClick={handleReplay}
            className="min-h-[56px] min-w-[56px] px-3 py-2 rounded-xl bg-[#F8F0DF] hover:bg-[#EFE0C3] active:scale-[0.97] motion-reduce:active:scale-100 text-[#5A3F1B] border border-[#CFA66B]/80 font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all motion-reduce:transition-none cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
            aria-label="重新朗读上一段话"
            title="重新朗读"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">重听</span>
          </button>

          {/* 暂停 / 继续按钮 */}
          {isSpeaking && (
            <button
              type="button"
              data-testid="audio-bar-pause-btn"
              onClick={handleTogglePause}
              className="min-h-[56px] min-w-[56px] px-3 py-2 rounded-xl bg-[#EAF1F5] hover:bg-[#DCE8EE] active:scale-[0.97] motion-reduce:active:scale-100 text-[#234358] border border-[#8AAEC3]/80 font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all motion-reduce:transition-none cursor-pointer focus-visible:ring-4 focus-visible:ring-[#8AAEC3] focus-visible:outline-none"
              aria-label={isPaused ? '继续朗读' : '暂停朗读'}
              title={isPaused ? '继续朗读' : '暂停朗读'}
            >
              {isPaused ? <Play className="w-4 h-4 shrink-0" /> : <Pause className="w-4 h-4 shrink-0" />}
              <span className="hidden sm:inline">{isPaused ? '继续' : '暂停'}</span>
            </button>
          )}

          {/* 停止朗读按钮 */}
          {isSpeaking && (
            <button
              type="button"
              data-testid="audio-bar-stop-btn"
              onClick={handleStop}
              className="min-h-[56px] min-w-[56px] px-3 py-2 rounded-xl bg-[#F6ECE8] hover:bg-[#EDD8D0] active:scale-[0.97] motion-reduce:active:scale-100 text-[#6D342B] border border-[#C98E80]/80 font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all motion-reduce:transition-none cursor-pointer focus-visible:ring-4 focus-visible:ring-[#C98E80] focus-visible:outline-none"
              aria-label="停止当前语音朗读"
              title="停止朗读"
            >
              <Square className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">停止</span>
            </button>
          )}

          {/* 语音开关直接连接单例，关闭后同步中止当前朗读与待播队列。 */}
          <button
            type="button"
            data-testid="audio-bar-voice-toggle"
            onClick={handleToggleVoice}
            className="min-h-[56px] min-w-[56px] px-3 py-2 rounded-xl bg-[#ECEFF6] hover:bg-[#DDE3F0] active:scale-[0.97] motion-reduce:active:scale-100 text-[#2C365C] border border-[#96A1C7]/80 font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all motion-reduce:transition-none cursor-pointer focus-visible:ring-4 focus-visible:ring-[#96A1C7] focus-visible:outline-none"
            aria-label={isVoiceEnabled ? '关闭伙伴语音' : '开启伙伴语音'}
            aria-pressed={isVoiceEnabled}
          >
            {isVoiceEnabled ? <Volume2 className="w-4 h-4 shrink-0" /> : <VolumeX className="w-4 h-4 shrink-0" />}
            <span className="hidden sm:inline">{isVoiceEnabled ? '语音开' : '语音关'}</span>
          </button>

          {/* 环境声效独立开关 (仅控制点击与环境音效，不影响伙伴朗读语音) */}
          <button
            type="button"
            data-testid="audio-bar-sfx-toggle"
            onClick={handleToggleSfx}
            className={`min-h-[56px] min-w-[56px] px-3 py-2 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all motion-reduce:transition-none active:scale-[0.97] motion-reduce:active:scale-100 cursor-pointer border focus-visible:ring-4 focus-visible:ring-[#8EB296] focus-visible:outline-none ${
              !isSfxMuted
                ? 'bg-[#EBF2EA] hover:bg-[#DCE9DA] text-[#254A33] border-[#8EB296]'
                : 'bg-[#EFECE5] text-[#6C6359] border-[#B5AA99] hover:bg-[#E4DFD4]'
            }`}
            aria-label={!isSfxMuted ? '环境音效已开启，点击关闭音效（不影响伙伴朗读语音）' : '环境音效已关闭，点击开启音效'}
            title="环境音效开关（不影响伙伴语音朗读）"
          >
            {!isSfxMuted ? <Volume2 className="w-4 h-4 text-[#3B6E4C] shrink-0" /> : <VolumeX className="w-4 h-4 shrink-0" />}
            <span className="hidden sm:inline">{!isSfxMuted ? '音效开' : '音效关'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
