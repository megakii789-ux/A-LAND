import '../InteractiveGames/StorybookPanels.css';
import { CompanionAvatarSvg } from '../ChildIsland/CompanionIcons';
import React, { useState, useEffect, useRef } from 'react';
import {
  Volume2,
  VolumeX,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Play,
  Square,
  X
} from 'lucide-react';
import {
  speechNarrator,
  VOICE_PROFILES,
  VOICE_PROFILE_TO_COMPANION,
  COMPANION_TO_VOICE_PROFILE,
  VoiceProfileType,
  DetectedVoice
} from '../../utils/speech';
import {
  sounds,
  TEMPLATE_ACOUSTIC_PROFILES
} from '../../utils/sound';
import {
  loadPersonalizationProfile,
  savePersonalizationProfile
} from '../../domain/personalization';
import { useModalReliability } from '../common/StorybookPageDeck';
import { useReducedMotionFlag } from '../common/StorybookStageShell';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfirmCompanionChange?: (companionId: 'guoguo_squirrel' | 'beibei_otter' | 'tiantian_raccoon' | 'qiqi_deer') => void;
}

export const VoiceSystemAuditionModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onConfirmCompanionChange
}) => {
  const [currentProfile, setCurrentProfile] = useState<VoiceProfileType>(speechNarrator.getProfile());
  const [committedProfile, setCommittedProfile] = useState<VoiceProfileType>(
    speechNarrator.getCommittedProfile()
  );
  const [isAuditioningPreview, setIsAuditioningPreview] = useState<boolean>(
    speechNarrator.isAuditionPreviewActive()
  );
  const [isSpeaking, setIsSpeaking] = useState<boolean>(speechNarrator.getSpeaking());
  const [detectedVoices, setDetectedVoices] = useState<DetectedVoice[]>(speechNarrator.getDetectedVoices());
  const [activeVoice, setActiveVoice] = useState<DetectedVoice | null>(speechNarrator.getActiveVoice());
  const [customText, setCustomText] = useState<string>('你好呀，今天我们一起做深呼吸，慢慢退后一步看一看。');
  const [isMuted, setIsMuted] = useState<boolean>(sounds.getSfxMuted());
  const [playingSound, setPlayingSound] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotionFlag();

  useModalReliability({
    isOpen,
    onClose: () => {
      if (speechNarrator.isAuditionPreviewActive()) {
        speechNarrator.endAuditionPreview();
      } else {
        const persisted = loadPersonalizationProfile();
        speechNarrator.syncWithCompanion(persisted.companionId);
      }
      onClose();
    },
    scrollRef
  });

  useEffect(() => {
    const unsubscribe = speechNarrator.subscribe(() => {
      setIsSpeaking(speechNarrator.getSpeaking());
      setCurrentProfile(speechNarrator.getProfile());
      setCommittedProfile(speechNarrator.getCommittedProfile());
      setIsAuditioningPreview(speechNarrator.isAuditionPreviewActive());
      setDetectedVoices(speechNarrator.getDetectedVoices());
      setActiveVoice(speechNarrator.getActiveVoice());
    });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isOpen && speechNarrator.isAuditionPreviewActive()) {
      speechNarrator.endAuditionPreview();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const activeAcousticProfile =
    TEMPLATE_ACOUSTIC_PROFILES[currentProfile] || TEMPLATE_ACOUSTIC_PROFILES['playful-buddy'];
  const committedCompanionCfg = VOICE_PROFILES[committedProfile];
  const previewCompanionCfg = VOICE_PROFILES[currentProfile];
  const hasUncommittedPreview = currentProfile !== committedProfile || isAuditioningPreview;

  // 临时试听：仅改变当前试听声线，不直接覆盖全域伙伴，退出时自动恢复原伙伴
  const handleSelectProfile = (profileKey: VoiceProfileType) => {
    const targetSpeakerId = VOICE_PROFILE_TO_COMPANION[profileKey];
    speechNarrator.startAuditionPreview(profileKey);
    setCurrentProfile(profileKey);
    sounds.playTemplateSignature(profileKey);
    speechNarrator.speak(
      '你好呀，今天我们一起做深呼吸，慢慢退后一步看一看。',
      undefined,
      undefined,
      {
        speakerId: targetSpeakerId,
        profileOverride: profileKey,
        sceneId: 'personalization_audition',
      }
    );
  };

  // 正式确认切换：同步更新 personalization.companionId、语音引擎与声学模板
  const handleConfirmGlobalCompanion = (profileKey: VoiceProfileType = currentProfile) => {
    const nextCompanionId = VOICE_PROFILE_TO_COMPANION[profileKey];
    savePersonalizationProfile({ companionId: nextCompanionId });
    speechNarrator.syncWithCompanion(nextCompanionId);
    if (onConfirmCompanionChange) {
      onConfirmCompanionChange(nextCompanionId);
    }
    setCommittedProfile(COMPANION_TO_VOICE_PROFILE[nextCompanionId]);
    setCurrentProfile(COMPANION_TO_VOICE_PROFILE[nextCompanionId]);
    setIsAuditioningPreview(false);
    sounds.playWarmBloom();
  };

  // 退出临时试听并恢复原本伙伴角色
  const handleCancelAndRestore = () => {
    if (speechNarrator.isAuditionPreviewActive()) {
      speechNarrator.endAuditionPreview();
    } else {
      const persisted = loadPersonalizationProfile();
      speechNarrator.syncWithCompanion(persisted.companionId);
    }
    onClose();
  };

  const handleAudition = (text: string) => {
    sounds.playClick();
    const targetSpeakerId = VOICE_PROFILE_TO_COMPANION[currentProfile];
    speechNarrator.speak(text, undefined, undefined, {
      speakerId: targetSpeakerId,
      profileOverride: currentProfile,
      sceneId: 'personalization_audition',
    });
  };

  const handleStop = () => {
    sounds.playClick();
    speechNarrator.stop();
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    sounds.setSfxMuted(nextMuted);
    setIsMuted(nextMuted);
    if (!nextMuted) {
      sounds.playTemplateSignature(currentProfile);
    }
  };

  const handlePlaySoundSample = (type: 'marimba' | 'bell' | 'hug' | 'kalimba' | 'signature') => {
    setPlayingSound(type);
    if (type === 'marimba') sounds.playClick();
    else if (type === 'bell') sounds.playBell();
    else if (type === 'hug') sounds.playWarmHug();
    else if (type === 'kalimba') sounds.playWarmBloom();
    else if (type === 'signature') sounds.playTemplateSignature(currentProfile);

    setTimeout(() => {
      setPlayingSound(null);
    }, 650);
  };

  const PRESET_AUDITIONS = [
    {
      label: '绘本日常问候',
      icon: '🌸',
      text: '你好呀，今天我们一起做深呼吸，慢慢退后一步看一看。',
      desc: '轻缓温润，建立安全信任感'
    },
    {
      label: '情绪共情接纳',
      icon: '🧸',
      text: '我看到你的积木倒了，心里有点难过对吗？这很正常，大人也会这样。',
      desc: '情绪优先，不讲大道理'
    },
    {
      label: '看清眼前事实',
      icon: '🛡️',
      text: '桌上的牛奶洒了只是眼前发生的小意外，我们先拿抹布擦干净，这不是你的错。',
      desc: '分清意外和自己，不自责'
    },
    {
      label: '现实安全求助',
      icon: '🤝',
      text: '身边有老师或者家人时，可以直接走到他们面前拉拉衣角。',
      desc: '现实世界真人行动'
    }
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="四位森林小伙伴声音试听屋"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="qy-book-surface fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/55 backdrop-blur-xs p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        className="qy-book-cover qy-storybook-parchment qy-paper-cream bg-[var(--qy-paper-cream-0)] border border-[var(--qy-pebble-border)] rounded-3xl max-w-4xl w-full shadow-[var(--qy-shadow-lift-3)] relative my-auto animate-in zoom-in-95 duration-200 motion-reduce:animate-none text-[var(--qy-pebble-ink)] max-h-[92dvh] flex flex-col overflow-hidden"
      >

        {/* Modal Header (Anchored) */}
        <div className="shrink-0 flex items-start justify-between gap-4 border-b border-[var(--qy-pebble-border)] px-5 pt-5 pb-4 sm:px-7 sm:pt-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[var(--qy-ochre-bg)] text-[var(--qy-ochre-ink)] flex items-center justify-center shrink-0 shadow-2xs">
              <Volume2 className="w-6 h-6 text-[var(--qy-ochre-ink)]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-[var(--qy-ochre-ink)] bg-[var(--qy-ochre-bg)] px-2.5 py-0.5 rounded-full border border-[var(--qy-ochre-border)]">
                  森林伙伴真实声音试听屋
                </span>
                <span
                  data-testid="audition-mode-status-badge"
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                    hasUncommittedPreview
                      ? 'bg-[var(--qy-twilight-bg)] text-[var(--qy-twilight-ink)] border-[var(--qy-twilight-border)]'
                      : 'bg-[var(--qy-moss-bg)] text-[var(--qy-moss-ink)] border-[var(--qy-moss-border)]'
                  }`}
                >
                  {hasUncommittedPreview
                    ? `临时试听中：${previewCompanionCfg.companionName}（当前全岛伙伴：${committedCompanionCfg.companionName}）`
                    : `当前全岛生效伙伴：${committedCompanionCfg.companionName} (${committedCompanionCfg.name})`}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-[var(--qy-pebble-ink)] mt-1">
                选一只森林小伙伴，听听它的温柔声音
              </h2>
            </div>
          </div>

          <button
            data-testid="audition-close-restore-btn"
            onClick={handleCancelAndRestore}
            className="min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-pebble-border)] focus-visible:outline-none text-[var(--qy-pebble-ink)] hover:text-[var(--qy-pebble-ink)] p-2 rounded-full hover:bg-[var(--qy-pebble-bg)] active:scale-[0.97] motion-reduce:active:scale-100 transition-all motion-reduce:transition-none cursor-pointer"
            aria-label="关闭语音试听并恢复原伙伴声线"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div ref={scrollRef} className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 py-4 space-y-6">
        {/* Current Active Voice Source Banner */}
        <div className="bg-linear-to-r from-[var(--qy-ochre-bg)] via-[var(--qy-ochre-bg)] to-[var(--qy-pebble-bg)] border border-[var(--qy-ochre-border)]/90 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Sparkles className="w-4 h-4 text-[var(--qy-ochre-ink)]" />
              <span className="text-xs font-bold text-[var(--qy-ochre-ink)]">
                当前正在试听的小伙伴：
              </span>
              <span className="text-xs font-extrabold text-[var(--qy-pebble-ink)] bg-[var(--qy-paper-cream-0)] px-2.5 py-0.5 rounded-lg border border-[var(--qy-ochre-border)] shadow-2xs">
                {`${previewCompanionCfg.companionName} · ${previewCompanionCfg.name}`}
              </span>
              <span className="text-xs font-bold text-[var(--qy-moss-ink)] bg-[var(--qy-moss-bg)]/80 px-2.5 py-0.5 rounded-lg">
                {activeAcousticProfile.timbreModulation.instrumentModelName}
              </span>
            </div>
            <p className="text-xs sm:text-sm qy-reading-body text-[var(--qy-pebble-ink)]">
              {hasUncommittedPreview
                ? `🎧 正在试听【${previewCompanionCfg.companionName} · ${previewCompanionCfg.name}】的声音。直接关闭会变回原本的【${committedCompanionCfg.companionName}】；点下面的绿色确认按钮，就会带它一起逛全岛。`
                : `🌟 现在陪你逛全岛的是【${committedCompanionCfg.companionName} · ${committedCompanionCfg.name}】，点下面的小卡片就能听它轻轻打招呼。`}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleToggleMute}
              className={`min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-pebble-border)] focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all motion-reduce:transition-none cursor-pointer border ${
                isMuted
                  ? 'bg-[var(--qy-hibiscus-bg)] hover:bg-[#EED9D2] text-[var(--qy-hibiscus-ink)] border-[var(--qy-hibiscus-border)]'
                  : 'bg-[var(--qy-paper-cream-0)] text-[var(--qy-pebble-ink)] border-[var(--qy-pebble-border)] hover:bg-[var(--qy-pebble-bg)] shadow-2xs'
              }`}
              title={isMuted ? '音效已静音' : '音效正常'}
              aria-label="切换静音状态"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-[var(--qy-hibiscus-ink)]" /> : <Volume2 className="w-4 h-4 text-[var(--qy-moss-ink)]" />}
              <span>{isMuted ? '音效已静音' : '音效已开启'}</span>
            </button>
          </div>
        </div>

        {/* 1. Four Companion Voice Cards (Kid-friendly pure view) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-black text-[var(--qy-pebble-ink)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--qy-ochre-ink)]" />
              <span>四位森林小伙伴（先点一张卡片试听，确认后就会陪你逛全岛）</span>
            </h3>
            <button
              type="button"
              onClick={() => handlePlaySoundSample('signature')}
              className="min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100 px-3.5 py-2 rounded-xl bg-[var(--qy-ochre-bg)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border border-[var(--qy-ochre-border)] font-black text-xs flex items-center gap-1.5 transition-all motion-reduce:transition-none cursor-pointer"
            >
              <Volume2 className="w-4 h-4 text-[var(--qy-ochre-ink)]" />
              <span>听听当前小伙伴的小音乐</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(Object.keys(VOICE_PROFILES) as VoiceProfileType[]).map((key) => {
              const cfg = VOICE_PROFILES[key];
              const isSelected = currentProfile === key;
              const isCommitted = committedProfile === key;

              return (
                <button
                  type="button"
                  key={key}
                  aria-pressed={isSelected}
                  data-testid={`audition-profile-card-${key}`}
                  onClick={() => handleSelectProfile(key)}
                  className={`text-left min-h-[64px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100 p-4 rounded-2xl border-2 transition-all motion-reduce:transition-none cursor-pointer space-y-2.5 relative ${
                    isSelected
                      ? 'bg-[var(--qy-ochre-bg)]/75 hover:bg-[var(--qy-ochre-bg)] border-[var(--qy-ochre-border)] shadow-md ring-2 ring-[var(--qy-ochre-border)]'
                      : 'bg-[var(--qy-pebble-bg)]/80 border-[var(--qy-pebble-border)] hover:border-[var(--qy-ochre-border)] hover:bg-[var(--qy-paper-cream-0)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 flex-wrap">
                    <CompanionAvatarSvg companionId={VOICE_PROFILE_TO_COMPANION[key as VoiceProfileType]} className="w-16 h-16" />
                    <div className="flex items-center gap-1 flex-wrap">
                      {isCommitted && (
                        <span className="text-xs font-black text-[var(--qy-moss-ink)] bg-[var(--qy-moss-bg)] px-2 py-0.5 rounded-full border border-[var(--qy-moss-border)]">
                          全岛当前伙伴
                        </span>
                      )}
                      {isSelected && !isCommitted && (
                        <span className="text-xs font-black text-[var(--qy-twilight-ink)] bg-[var(--qy-twilight-bg)] px-2 py-0.5 rounded-full border border-[var(--qy-twilight-border)]">
                          试听中
                        </span>
                      )}
                      {isSelected && isCommitted && (
                        <span className="text-xs font-black text-[var(--qy-ochre-ink)] bg-[var(--qy-ochre-bg)]/80 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          当前伙伴
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[var(--qy-pebble-ink)]">
                      {cfg.name} <span className="text-xs font-normal text-[var(--qy-pebble-ink)]">({cfg.subtitle})</span>
                    </h4>
                    <p className="text-xs text-[var(--qy-pebble-ink)] mt-1 line-clamp-2 leading-relaxed">
                      {cfg.description}
                    </p>
                  </div>

                  <div className="bg-[var(--qy-paper-cream-0)]/90 rounded-xl p-2 border border-[var(--qy-pebble-border)]/80 space-y-1 text-xs text-[var(--qy-pebble-ink)]">
                    <div className="font-bold text-[var(--qy-ochre-ink)]">陪伴场景</div>
                    <div className="line-clamp-2 leading-snug">{cfg.suitableScenarios}</div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[var(--qy-pebble-ink)] pt-1 border-t border-[var(--qy-pebble-border)]/60">
                    <span>节奏温润 · 轻轻陪伴</span>
                    <span className="font-bold text-[var(--qy-ochre-ink)]">点击听一听</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Audition Live Presets */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-[var(--qy-pebble-ink)] flex items-center gap-2">
              <Play className="w-4 h-4 text-[var(--qy-ochre-ink)]" />
              <span>点一点听故事例句</span>
            </h3>
            {isSpeaking && (
              <span className="text-xs text-[var(--qy-ochre-ink)] font-bold animate-pulse motion-reduce:animate-none flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5" />
                正在用【{VOICE_PROFILES[currentProfile].companionName}】的声音慢慢读给你听...
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PRESET_AUDITIONS.map((preset, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl border border-[var(--qy-pebble-border)] bg-[var(--qy-pebble-bg)]/60 hover:bg-[var(--qy-paper-cream-0)] hover:border-[var(--qy-ochre-border)] transition-all flex items-start justify-between gap-3 shadow-2xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span>{preset.icon}</span>
                    <span className="text-xs font-bold text-[var(--qy-pebble-ink)]">{preset.label}</span>
                    <span className="text-xs text-[var(--qy-pebble-ink)]">· {preset.desc}</span>
                  </div>
                  <p className="qy-reading-body text-[var(--qy-pebble-ink)] leading-relaxed italic">
                    “{preset.text}”
                  </p>
                </div>

                <button
                  onClick={() => handleAudition(preset.text)}
                  className="min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100 px-3 py-1.5 bg-[var(--qy-ochre-ink)] hover:bg-[#5D3F1A] text-[var(--qy-paper-cream-0)] rounded-xl text-xs font-bold shrink-0 transition-all motion-reduce:transition-none shadow-2xs flex items-center gap-1 cursor-pointer"
                  aria-label={`试听${preset.label}`}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>试听</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Custom text audition & Controls */}
        <div className="bg-[var(--qy-pebble-bg)] p-4 rounded-2xl border border-[var(--qy-pebble-border)] space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="custom-voice-text" className="text-xs font-bold text-[var(--qy-pebble-ink)]">
              想听哪句话（大人也可以输入一句小故事试试看）：
            </label>
            <div className="flex items-center gap-2">
              {isSpeaking ? (
                <button
                  onClick={handleStop}
                  className="min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-hibiscus-border)] focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100 px-3 py-1.5 bg-[var(--qy-hibiscus-ink)] hover:bg-[#6E2D24] text-[var(--qy-paper-cream-0)] rounded-xl text-xs font-bold transition-all motion-reduce:transition-none shadow-2xs flex items-center gap-1 cursor-pointer"
                  aria-label="停止播放"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>停止播放</span>
                </button>
              ) : (
                <button
                  onClick={() => handleAudition(customText)}
                  className="min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100 px-3.5 py-1.5 bg-[var(--qy-pebble-ink)] hover:bg-[#3B342D] text-[var(--qy-paper-cream-0)] rounded-xl text-xs font-bold transition-all motion-reduce:transition-none shadow-2xs flex items-center gap-1 cursor-pointer"
                  aria-label="播放测试语音"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>立即试听</span>
                </button>
              )}
            </div>
          </div>
          <input
            id="custom-voice-text"
            type="text"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="输入想让小岛朗读给孩子听的话..."
            className="w-full text-xs sm:text-sm bg-[var(--qy-paper-cream-0)] border border-[var(--qy-pebble-border)] rounded-xl px-3 py-2 text-[var(--qy-pebble-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--qy-ochre-border)] shadow-2xs"
          />
        </div>

        {/* 4. Forest Instruments Chime Preview */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-black text-[var(--qy-pebble-ink)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--qy-moss-ink)]" />
              <span>森林小乐器点一点（随当前小伙伴换不同音色）</span>
            </h3>
            <span className="text-xs text-[var(--qy-pebble-ink)]">每次轻点都有柔和的小铃声</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              {
                id: 'marimba' as const,
                label: '木头小琴块',
                desc: '轻轻敲一下木琴',
                icon: '🪵'
              },
              {
                id: 'kalimba' as const,
                label: '森林拇指琴',
                desc: '拨动清亮小琴弦',
                icon: '🎶'
              },
              {
                id: 'bell' as const,
                label: '晨风小风铃',
                desc: '迎风响起清脆铃声',
                icon: '🎐'
              },
              {
                id: 'hug' as const,
                label: '暖暖大提琴',
                desc: '低低柔柔像抱抱',
                icon: '🫂'
              }
            ].map((snd) => (
              <button
                key={snd.id}
                onClick={() => handlePlaySoundSample(snd.id)}
                className={`min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-moss-border)] focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100 p-3 rounded-2xl border text-left transition-all motion-reduce:transition-none cursor-pointer flex flex-col justify-between min-h-[70px] ${
                  playingSound === snd.id
                    ? 'bg-[var(--qy-moss-bg)] border-[var(--qy-moss-border)] scale-95 motion-reduce:scale-100 shadow-xs'
                    : 'bg-[var(--qy-pebble-bg)]/90 border-[var(--qy-pebble-border)] hover:bg-[var(--qy-paper-cream-0)] hover:border-[var(--qy-moss-border)]'
                }`}
                aria-label={`试听${snd.label}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-lg">{snd.icon}</span>
                  <Play className="w-3.5 h-3.5 text-[var(--qy-pebble-ink)]" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[var(--qy-pebble-ink)]">{snd.label}</div>
                  <div className="text-xs text-[var(--qy-pebble-ink)]">{snd.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* 5. Warm Local Privacy Note (Kid & Parent Friendly) */}
        <div className="bg-[var(--qy-ochre-bg)]/60 border border-[var(--qy-ochre-border)] rounded-2xl p-4 space-y-2 text-xs text-[var(--qy-pebble-ink)]">
          <div className="flex items-center gap-2 text-[var(--qy-ochre-ink)] font-bold">
            <ShieldCheck className="w-4 h-4 text-[var(--qy-ochre-ink)]" />
            <span>森林小伙伴的三个温柔约定</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs leading-relaxed text-[var(--qy-pebble-ink)]">
            <div className="space-y-1">
              <strong className="text-[var(--qy-pebble-ink)] block">1. 每位伙伴都有专属声音</strong>
              <p>果果清脆、贝贝温柔、天天沉稳、奇奇轻灵，挑最喜欢的一位陪你慢慢探索。</p>
            </div>
            <div className="space-y-1">
              <strong className="text-[var(--qy-pebble-ink)] block">2. 只说看得懂的温暖话</strong>
              <p>用简单好听的儿童故事语调陪伴，不讲难懂的大道理，也不催促你赶快回答。</p>
            </div>
            <div className="space-y-1">
              <strong className="text-[var(--qy-pebble-ink)] block">3. 安安静静陪在本地</strong>
              <p>所有声音都在这台设备本地播放，没有外部聊天机器人，也不会把你的话传到外面。</p>
            </div>
          </div>
        </div>

        </div>

        {/* Footer: 明确区分“临时试听退出（恢复原本伙伴）”与“确认切换全岛伙伴声线” */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-5 pb-5 pt-3 sm:px-7 sm:pb-6 border-t border-[var(--qy-pebble-border)]">
          <div className="text-xs text-[var(--qy-pebble-ink)] font-medium">
            {hasUncommittedPreview ? (
              <span>
                临时试听中：若不点击确认，退出后将自动恢复原本伙伴【
                <strong className="text-[var(--qy-pebble-ink)]">{committedCompanionCfg.companionName}</strong>
                】
              </span>
            ) : (
              <span>
                当前全岛伙伴声线已同步为【
                <strong className="text-[var(--qy-pebble-ink)]">{committedCompanionCfg.companionName} · {committedCompanionCfg.name}</strong>
                】
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              data-testid="audition-cancel-restore-btn"
              onClick={handleCancelAndRestore}
              className="min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-pebble-border)] focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100 px-5 py-2.5 bg-[var(--qy-pebble-bg)] hover:bg-[#E4DFD4] border border-[var(--qy-pebble-border)] text-[var(--qy-pebble-ink)] rounded-xl text-xs sm:text-sm font-bold transition-all motion-reduce:transition-none cursor-pointer"
            >
              {hasUncommittedPreview
                ? `退出试听（恢复${committedCompanionCfg.companionName}）`
                : '关闭窗口'}
            </button>

            <button
              type="button"
              data-testid="audition-confirm-global-btn"
              onClick={() => {
                handleConfirmGlobalCompanion(currentProfile);
                onClose();
              }}
              className="min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100 px-6 py-2.5 bg-[var(--qy-ochre-ink)] hover:bg-[#5D3F1A] text-[var(--qy-paper-cream-0)] rounded-xl text-xs sm:text-sm font-black transition-all motion-reduce:transition-none cursor-pointer shadow-sm"
            >
              {hasUncommittedPreview
                ? `确认切换全岛伙伴为【${previewCompanionCfg.companionName}】`
                : `保持【${committedCompanionCfg.companionName}】并返回`}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
