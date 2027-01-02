import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Heart,
  Mail,
  Send,
  Sparkles,
  Volume2,
  X,
  Users,
  CheckCircle2,
  AlertCircle,
  Wind,
  WifiOff
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { companionAvatarUrl } from '../../visual-v2/AlandVisualAssets';
import { AnimalCompanionId } from '../../domain/personalization';
import { sounds } from '../../utils/sound';
import { speechNarrator } from '../../utils/speech';
import {
  HugRequestType,
  CommunicationStatus,
  CareResponsibility,
  CoPresenceStatus,
  HugDomainState,
  mapHugStateToChildPresentation,
  OfflineHugController
} from '../../domain/hug';
import {
  useModalReliability,
  DEFAULT_STORYBOOK_FALLBACK_PORTRAIT
} from '../common/StorybookPageDeck';
import { Interactive3DCard } from '../common/Interactive3DCard';
import { useReducedMotionFlag } from '../common/StorybookStageShell';

interface HugSupportEntryProps {
  onOpenCalmCorner?: () => void;
}

export const HugSupportEntry: React.FC<HugSupportEntryProps> = ({ onOpenCalmCorner }) => {
  const appState = useApp() as ReturnType<typeof useApp> & {
    personalization?: { companionId?: AnimalCompanionId };
  };
  const { setChildPlace } = appState;
  const companionId: AnimalCompanionId = appState.personalization?.companionId || 'guoguo_squirrel';
  const reducedMotion = useReducedMotionFlag();

  // 离线控制器实例
  const controllerRef = useRef(new OfflineHugController());
  const scrollRef = useRef<HTMLDivElement>(null);

  // 弹窗与 Tab 状态
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'A_INSTANT' | 'B_ASYNC'>('A_INSTANT');

  useModalReliability({
    isOpen,
    onClose: () => setIsOpen(false),
    scrollRef,
    pageKey: `${activeTab}-${isOpen}`
  });

  // 目标监护人（AG-R5: 默认采用中性“身边信任的大人”）
  const [targetCaregiver, setTargetCaregiver] = useState<'身边信任的大人' | '爸爸' | '妈妈'>('身边信任的大人');

  // 入口 A: 我现在需要大人 (三轴领域状态) - 支持刷新恢复 (Refresh during open hug)
  const [instantDomainState, setInstantDomainState] = useState<HugDomainState | null>(() => {
    return OfflineHugController.restoreActiveState();
  });

  // 入口 B: 我想告诉 XX 我想 Ta 了 (异步消息领域状态与留言内容)
  const [asyncDomainState, setAsyncDomainState] = useState<HugDomainState | null>(null);
  const [asyncMessageTag, setAsyncMessageTag] = useState<string>('画了一朵小云想给你看');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // 持久化活跃抱抱状态
  useEffect(() => {
    OfflineHugController.serializeActiveState(instantDomainState);
  }, [instantDomainState]);

  // 订阅全域清空事件，确保儿童端内存中未刷新的抱抱提示也立即清零
  useEffect(() => {
    const handleCaregiverWipe = () => {
      OfflineHugController.clearActiveState();
      setInstantDomainState(null);
      setAsyncDomainState(null);
    };
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('qy:caregiver-storage-wiped', handleCaregiverWipe);
    }
    return () => {
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('qy:caregiver-storage-wiped', handleCaregiverWipe);
      }
    };
  }, []);

  // 网络状态监听 (Network loss during hug / Reconnect)
  useEffect(() => {
    const handleOffline = () => {
      if (instantDomainState) {
        const updated = controllerRef.current.handleNetworkLossDuringHug(instantDomainState);
        setInstantDomainState(updated);
        const pres = mapHugStateToChildPresentation(updated);
        speechNarrator.speak(pres.spokenText, undefined, undefined, {
          speakerId: companionId,
          sceneId: 'hug_help_entry',
        });
      }
    };

    const handleOnline = () => {
      if (instantDomainState && instantDomainState.communication === CommunicationStatus.SEND_FAILED) {
        const reconnectInfo = controllerRef.current.handleReconnect(instantDomainState);
        speechNarrator.speak(reconnectInfo.promptText, undefined, undefined, {
          speakerId: companionId,
          sceneId: 'hug_help_entry',
        });
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [instantDomainState, companionId]);

  // 处理入口 A: 发起即时求助 (SEC-03: 诚实告知儿童这里不会发消息，引导找身边大人)
  const handleStartInstantHelp = async () => {
    if (isSubmitting) return; // duplicate submit guard
    sounds.playWarmHug?.();
    setIsSubmitting(true);
    try {
      const resultState = await controllerRef.current.submitHugRequest({
        isOnline: false,
        targetCaregiverName: targetCaregiver,
        requestType: HugRequestType.INSTANT_HELP,
        hasVerifiedRemoteRelay: false
      });
      setInstantDomainState(resultState);
      const presentation = mapHugStateToChildPresentation(resultState);
      speechNarrator.speak(presentation.spokenText, undefined, undefined, {
        speakerId: companionId,
        sceneId: 'hug_help_entry',
      });
    } catch {
      const fallbackState: HugDomainState = {
        requestType: HugRequestType.INSTANT_HELP,
        communication: CommunicationStatus.SEND_FAILED,
        care: CareResponsibility.UNASSIGNED,
        coPresence: CoPresenceStatus.NOT_PRESENT,
        targetCaregiverName: targetCaregiver
      };
      setInstantDomainState(fallbackState);
      const presentation = mapHugStateToChildPresentation(fallbackState);
      speechNarrator.speak(presentation.spokenText, undefined, undefined, {
        speakerId: companionId,
        sceneId: 'hug_help_entry',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // 处理入口 B: 发送异步想念 (SEC-03: 本机小岛保存，不冒充远程送达)
  const handleSendAsyncMiss = async () => {
    if (isSubmitting) return;
    sounds.playPaperFold?.();
    setIsSubmitting(true);
    try {
      const resultState = await controllerRef.current.submitHugRequest({
        isOnline: false,
        targetCaregiverName: targetCaregiver,
        requestType: HugRequestType.ASYNC_MISS,
        hasVerifiedRemoteRelay: false
      });
      setAsyncDomainState(resultState);
      const presentation = mapHugStateToChildPresentation(resultState);
      speechNarrator.speak(presentation.spokenText, undefined, undefined, {
        speakerId: companionId,
        sceneId: 'hug_help_entry',
      });
    } catch {
      const fallbackState: HugDomainState = {
        requestType: HugRequestType.ASYNC_MISS,
        communication: CommunicationStatus.SEND_FAILED,
        care: CareResponsibility.UNASSIGNED,
        coPresence: CoPresenceStatus.NOT_PRESENT,
        targetCaregiverName: targetCaregiver
      };
      setAsyncDomainState(fallbackState);
      const presentation = mapHugStateToChildPresentation(fallbackState);
      speechNarrator.speak(presentation.spokenText, undefined, undefined, {
        speakerId: companionId,
        sceneId: 'hug_help_entry',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // 本地 Completion：“我身边有大人了” (关闭提示，不作为远程到场证明)
  const handleLocalConfirmArrived = () => {
    sounds.playBell?.();
    speechNarrator.speak('小提醒已关闭。有大人在身边，慢慢来。', undefined, undefined, {
      speakerId: companionId,
      sceneId: 'hug_help_entry',
    });
    setInstantDomainState(null);
    setIsOpen(false);
  };

  // 通过纯函数 domain mapper 获取文案（组件不自行判断）
  const currentInstantPresentation = instantDomainState
    ? mapHugStateToChildPresentation(instantDomainState)
    : null;

  const currentAsyncPresentation = asyncDomainState
    ? mapHugStateToChildPresentation(asyncDomainState)
    : null;

  const getTopPortalHost = (): HTMLElement | null => {
    if (
      typeof document === 'undefined' ||
      !document.body ||
      typeof document.body.insertBefore !== 'function' ||
      typeof document.createElement !== 'function' ||
      document.body.nodeType !== 1
    ) {
      return null;
    }
    const hostId = 'qy-top-modal-portal-host';
    let host = typeof document.getElementById === 'function' ? document.getElementById(hostId) : null;
    if (!host) {
      host = document.createElement('div');
      host.id = hostId;
      document.body.insertBefore(host, document.body.firstChild);
    }
    return host;
  };

  const portalOrInline = (node: React.ReactElement) => {
    const host = getTopPortalHost();
    return host ? createPortal(node, host) : node;
  };

  return (
    <div className="relative w-full" data-reduced-motion={reducedMotion ? 'true' : 'false'}>
      {/* 常驻陶粉木框信笺式抱抱入口按钮 */}
      <button
        type="button"
        data-testid="hug-support-entry-btn"
        onClick={() => {
          sounds.playWarmHug?.();
          setIsOpen(true);
        }}
        className="qy-3d-clay-pill group relative flex items-center justify-between gap-2 sm:gap-2.5 px-3 py-2.5 sm:px-3.5 lg:px-4 lg:py-3.5 min-h-[56px] min-w-[56px] w-full rounded-2xl bg-linear-to-r from-[#BA685A] via-[#B45E50] to-[#A65346] text-[#FAF7F0] hover:brightness-105 border border-[#8E4337]/60 motion-reduce:transition-none cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
        aria-label="找大人抱抱与想念入口：点击打开求助与想念窗口"
      >
        <div className="relative flex items-center gap-2 sm:gap-2.5 lg:gap-3 min-w-0 flex-1">
          <div className="qy-3d-standee relative flex items-center justify-center w-10 h-10 min-w-[40px] rounded-xl bg-[#FAF7F0]/18 border border-[#FAF7F0]/25 shrink-0 shadow-inner">
            <Heart className="w-5 h-5 text-[#FAF7F0] fill-[#FAF7F0]/90 group-hover:scale-110 transition-transform motion-reduce:transition-none" />
          </div>

          <div className="text-left min-w-0">
            <div className="text-base lg:text-lg leading-snug font-black tracking-wide flex items-center gap-1.5 text-[#FAF7F0] whitespace-nowrap">
              <span>找大人抱抱</span>
              <Sparkles className="w-3.5 h-3.5 text-[#F5DFB0] shrink-0" />
            </div>
            <div className="text-xs lg:text-sm text-[#FAF7F0]/90 font-medium truncate">
              {instantDomainState
                ? currentInstantPresentation?.displayText || '正在支持中 · 点击查看'
                : '身边有人在 · 随时找大人'}
            </div>
          </div>
        </div>

        <span className="relative w-9 h-9 rounded-xl bg-[#FAF7F0]/18 group-hover:bg-[#FAF7F0]/30 flex items-center justify-center text-[#FAF7F0] shrink-0 transition-colors">
          <Volume2 className="w-4 h-4" />
        </span>
      </button>

      {/* 弹窗全屏或大卡片支持交互（通过 Portal 挂载至 document.body，避免被玻璃面板 backdrop-filter 裁切） */}
      {isOpen
        ? portalOrInline(
            <div
              className="fixed inset-0 z-[70] flex items-center justify-center bg-[#2A2622]/45 backdrop-blur-xs p-2.5 sm:p-5 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-label="找大人支持与想念"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
            >
          <div
            className="qy-paper-cream qy-3d-book-stack qy-landscape-scroll-modal rounded-[30px] max-w-lg w-full shadow-2xl border-2 border-[#C98E80] relative my-auto animate-in zoom-in-95 duration-200 motion-reduce:animate-none text-[#2A2622] flex flex-col max-h-[92dvh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 顶栏双入口切换 Tab + 关闭按钮（无绝对定位重叠） */}
            <div className="shrink-0 px-3 pt-3 pb-2.5 sm:px-5 sm:pt-4 sm:pb-3 border-b border-[#CBBBA0]/60 flex items-center gap-1.5 sm:gap-2">
              <div className="flex-1 min-w-0 flex gap-1 p-1 bg-[#EFECE5]/90 border border-[#CBBBA0]/80 rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playWoodLatch?.();
                    setActiveTab('A_INSTANT');
                  }}
                  className={`qy-3d-wood-tile flex-1 min-w-0 min-h-[56px] py-2 px-2 sm:px-3 rounded-xl font-black text-xs sm:text-base flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none ${
                    activeTab === 'A_INSTANT'
                      ? 'bg-[#B85F52] text-[#FAF7F0] border border-[#8E4337]'
                      : 'bg-[#FAF7F0]/80 text-[#5B5248] hover:text-[#2A2622] hover:bg-[#FAF7F0] border border-[#CBBBA0]/60'
                  }`}
                  aria-label="入口A：我现在需要大人"
                >
                  <Heart className="w-4 h-4 shrink-0" />
                  <span className="truncate">我现在找大人</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sounds.playWoodLatch?.();
                    setActiveTab('B_ASYNC');
                  }}
                  className={`qy-3d-wood-tile flex-1 min-w-0 min-h-[56px] py-2 px-2 sm:px-3 rounded-xl font-black text-xs sm:text-base flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none ${
                    activeTab === 'B_ASYNC'
                      ? 'bg-[#3A6D8C] text-[#FAF7F0] border border-[#234358]'
                      : 'bg-[#FAF7F0]/80 text-[#5B5248] hover:text-[#2A2622] hover:bg-[#FAF7F0] border border-[#CBBBA0]/60'
                  }`}
                  aria-label="入口B：我想告诉 Ta 我想 Ta 了"
                >
                  <Mail className="w-4 h-4 shrink-0" />
                  <span className="truncate">我想告诉 Ta</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="qy-3d-clay-pill shrink-0 text-[#6C6359] hover:text-[#2A2622] p-2 rounded-full qy-glass-wood hover:bg-[#EFECE5] cursor-pointer w-14 h-14 min-w-[56px] min-h-[56px] flex items-center justify-center focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                aria-label="暂时关闭窗口，回小岛自由玩"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div ref={scrollRef} className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 pb-6 space-y-4">

            {/* 照顾者选择器 */}
            <div className="mb-4">
              <label className="text-xs font-black text-[#6C6359] block mb-2 tracking-wide">
                你想告诉谁：
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['身边信任的大人', '妈妈', '爸爸'] as const).map((person) => (
                  <button
                    key={person}
                    type="button"
                    onClick={() => {
                      sounds.playClick?.();
                      setTargetCaregiver(person);
                    }}
                    className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] p-2 rounded-2xl text-sm sm:text-base font-bold border-1.5 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none ${
                      targetCaregiver === person
                        ? 'bg-[#F6ECE8] border-[#C98E80] text-[#6D342B] font-black'
                        : 'qy-glass-wood border-[#CBBBA0] text-[#463E35]'
                    }`}
                  >
                    {person}
                  </button>
                ))}
              </div>
            </div>

            {/* ======================= 入口 A: 我现在需要大人 ======================= */}
            {activeTab === 'A_INSTANT' && (
              <div className="space-y-4">
                {!instantDomainState ? (
                  <div className="space-y-4 text-center py-2">
                    <div className="qy-3d-standee inline-flex items-center gap-3 px-4 py-2.5 rounded-[22px] qy-glass-wood border border-[#C98E80]/80 mx-auto">
                      <img
                        src={companionAvatarUrl(companionId)}
                        alt=""
                        aria-hidden="true"
                        className="w-12 h-12 rounded-full object-contain bg-[#FAF7F0] border border-[#CFA66B]"
                      />
                      <svg viewBox="0 0 44 44" aria-hidden="true" className="w-10 h-10 shrink-0">
                        <rect x="13" y="8" width="18" height="24" rx="8" fill="#F8F0DF" stroke="#8E4337" strokeWidth="2.2" />
                        <circle cx="22" cy="20" r="6" fill="#E9A497" opacity="0.85" />
                        <path d="M16 8 C16 4, 28 4, 28 8" fill="none" stroke="#8E5B24" strokeWidth="2.2" strokeLinecap="round" />
                        <line x1="11" y1="34" x2="33" y2="34" stroke="#8E4337" strokeWidth="2.5" strokeLinecap="round" />
                      </svg>
                    </div>

                    <div>
                      <h3 className="text-xl sm:text-2xl font-black text-[#2A2622]">
                        需要大人的现实陪伴
                      </h3>
                      <p className="text-base text-[#5B5248] mt-1 font-medium">
                        心里有点难受、害怕，或者需要一个温暖的大抱抱
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleStartInstantHelp}
                      className="qy-3d-clay-pill w-full min-h-[64px] min-w-[56px] py-4 px-6 bg-[#B85F52] hover:bg-[#A14E42] text-[#FAF7F0] font-black rounded-2xl text-lg flex items-center justify-center gap-2 cursor-pointer border border-[#8E4337] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                      aria-label="在屏幕上开启找大人提醒"
                    >
                      <Heart className="w-6 h-6 fill-[#FAF7F0]" />
                      <span>找 {targetCaregiver}（请走到大人身边）</span>
                    </button>
                  </div>
                ) : (
                  /* 状态进行中：严密基于 domain mapper 获取陈述文案，无倒计时，无无限转圈 */
                  <div className="space-y-4">
                    <div className="qy-paper-stationary qy-3d-book-stack p-4 sm:p-5 rounded-2xl border-2 border-[#C98E80] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#6D342B] bg-[#F6ECE8] border border-[#C98E80] px-3 py-1 rounded-full">
                          {currentInstantPresentation?.displayText}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (currentInstantPresentation) {
                              speechNarrator.speak(currentInstantPresentation.spokenText, undefined, undefined, {
                                speakerId: companionId,
                                sceneId: 'hug_help_entry',
                              });
                            }
                          }}
                          className="qy-3d-clay-pill min-w-[56px] min-h-[56px] w-14 h-14 rounded-2xl bg-[#FAF7F0] hover:bg-[#F6ECE8] border border-[#C98E80] text-[#6D342B] flex items-center justify-center cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                          aria-label="朗读当前状态"
                        >
                          <Volume2 className="w-5 h-5" />
                        </button>
                      </div>

                      <p className="text-base sm:text-lg text-[#2A2622] font-bold leading-relaxed">
                        “{currentInstantPresentation?.spokenText}”
                      </p>

                      <div className="pt-2 border-t border-[#C98E80]/40 flex items-center gap-2 text-sm text-[#6D342B] font-semibold">
                        <span>🌱</span>
                        <span>温和行动：{currentInstantPresentation?.safeWaitingAction}</span>
                      </div>
                    </div>

                    {/* 本地结束按键：结束本地求助引导 (说明本地关闭不等于远程确认到场) */}
                    <button
                      type="button"
                      onClick={handleLocalConfirmArrived}
                      className="qy-3d-clay-pill w-full min-h-[56px] min-w-[56px] py-3.5 px-4 bg-[#3B6E4C] hover:bg-[#2F593D] text-[#FAF7F0] font-black rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer border border-[#254A33] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                      aria-label="我身边有大人了，关闭提醒"
                    >
                      <CheckCircle2 className="w-5 h-5 text-[#EBF2EA]" />
                      <span>我身边有大人了（关闭提示）</span>
                    </button>

                    {/* 非接触式与安全求助指引卡片 (SEC-03: 提供陪伴、说话、找老师等多种安心选择) */}
                    <div className="qy-glass-wood p-4 rounded-2xl border border-[#CFA66B] text-xs sm:text-sm text-[#463E35] space-y-2">
                      <span className="font-black flex items-center gap-1.5 text-[#5A3F1B]">
                        <span>💡</span>
                        <span>你现在可以试着这样做：</span>
                      </span>
                      <ul className="list-disc list-inside space-y-1.5 text-[#463E35] font-medium leading-relaxed">
                        <li>请身边信任的大人坐在旁边陪陪你、说说话</li>
                        <li>走到大人面前拉拉衣角，告诉大人“我需要你陪我一会儿”</li>
                        <li>如果身边的熟悉大人在忙，可以直接找老师或其他安全大人</li>
                        <li>也可以去绿草平静角深呼吸，摸摸安心小玩偶</li>
                      </ul>
                      <p className="text-xs text-[#6C6359] pt-1 border-t border-[#CFA66B]/40">
                        提示：这里不会发消息。小岛陪伴你，最重要的事情是直接找身边看得见的大人。
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ======================= 入口 B: 我想告诉 XX 我想 Ta 了 ======================= */}
            {activeTab === 'B_ASYNC' && (
              <div className="space-y-4">
                {!asyncDomainState ? (
                  <div className="space-y-4 text-center py-2">
                    {/* 互动棉纸明信片手绘预览（Interactive3DCard + .qy-3d-book-stack 触感叠纸） */}
                    <Interactive3DCard
                      maxTilt={6}
                      glareOpacity={0.22}
                      className="qy-3d-book-stack rounded-[22px]"
                    >
                      <div
                        data-testid="hug-async-postcard-preview"
                        className="qy-paper-stationary rounded-[22px] border-1.5 border-[#8AAEC3] p-3.5 text-left flex items-center gap-3.5"
                      >
                        <div className="qy-3d-standee w-24 h-16 rounded-xl bg-[#EAF1F5] border border-[#8AAEC3]/70 flex items-center justify-center shrink-0 overflow-hidden">
                          <img
                            src={
                              asyncMessageTag.includes('小云')
                                ? '/visual-v2/storybook-v6/postcard_cloud.webp'
                                : asyncMessageTag.includes('苹果')
                                  ? '/visual-v2/storybook-v6/postcard_apple.webp'
                                  : asyncMessageTag.includes('积木')
                                    ? '/visual-v2/storybook-v6/postcard_blocks.webp'
                                    : '/visual-v2/storybook-v6/postcard_goodnight.webp'
                            }
                            alt={`明信片插画：${asyncMessageTag}`}
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.dataset.fallbackApplied === 'true') return;
                              img.dataset.fallbackApplied = 'true';
                              img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                            }}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-black text-[#234358] block">
                            明信片封面 · 写给 {targetCaregiver}
                          </span>
                          <p className="text-sm font-black text-[#2A2622] mt-0.5 truncate">
                            “{asyncMessageTag}”
                          </p>
                          <span className="text-xs text-[#6C6359] font-medium block mt-0.5">
                            存在本机小信封 · 大人有空时会看
                          </span>
                        </div>
                      </div>
                    </Interactive3DCard>

                    <div>
                      <h3 className="text-xl sm:text-2xl font-black text-[#2A2622]">
                        异步想念信 · 不需要等回复
                      </h3>
                      <p className="text-base text-[#5B5248] mt-1 font-medium">
                        把想念的话装进小信封。大人有空时会看，你不需要等在屏幕前。
                      </p>
                    </div>

                    <div className="space-y-2 text-left">
                      <span className="text-xs font-black text-[#6C6359] block">选择一句话：</span>
                      {[
                        '画了一朵小云想给你看',
                        '今天吃到了很甜的苹果',
                        '搭了一个高高的积木城堡',
                        '我想对你说声晚安'
                      ].map((phrase) => (
                        <button
                          key={phrase}
                          type="button"
                          onClick={() => {
                            sounds.playPaperFold?.();
                            setAsyncMessageTag(phrase);
                          }}
                          className={`qy-3d-wood-tile w-full min-h-[56px] min-w-[56px] p-3.5 rounded-2xl border-1.5 text-left font-bold text-base cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none ${
                            asyncMessageTag === phrase
                              ? 'bg-[#EAF1F5] border-[#3A6D8C] text-[#234358] font-black'
                              : 'qy-glass-wood border-[#CBBBA0] text-[#463E35]'
                          }`}
                        >
                          💌 {phrase}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleSendAsyncMiss}
                      className="qy-3d-clay-pill w-full min-h-[64px] min-w-[56px] py-4 px-6 bg-[#3A6D8C] hover:bg-[#2F5A74] text-[#FAF7F0] font-black rounded-2xl text-lg flex items-center justify-center gap-2 cursor-pointer border border-[#234358] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                      aria-label="在小岛写下想念信（保存在本机）"
                    >
                      <Send className="w-5 h-5" />
                      <span>在小岛写下想念信（装进本机小信封）</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="qy-paper-stationary qy-3d-book-stack p-4 sm:p-5 rounded-2xl border-2 border-[#8AAEC3] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="qy-wax-seal qy-3d-standee w-8 h-8 rounded-full text-xs font-black flex items-center justify-center shrink-0"
                          >
                            印
                          </span>
                          <span className="text-xs font-black text-[#234358] bg-[#EAF1F5] border border-[#8AAEC3] px-3 py-1 rounded-full">
                            {currentAsyncPresentation?.displayText}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (currentAsyncPresentation) {
                              speechNarrator.speak(currentAsyncPresentation.spokenText, undefined, undefined, {
                                speakerId: companionId,
                                sceneId: 'hug_help_entry',
                              });
                            }
                          }}
                          className="qy-3d-clay-pill min-w-[56px] min-h-[56px] w-14 h-14 rounded-2xl bg-[#FAF7F0] hover:bg-[#EAF1F5] border border-[#8AAEC3] text-[#234358] flex items-center justify-center cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                          aria-label="朗读想念信内容"
                        >
                          <Volume2 className="w-5 h-5" />
                        </button>
                      </div>

                      <p className="text-base sm:text-lg text-[#2A2622] font-bold leading-relaxed">
                        “{currentAsyncPresentation?.spokenText}”
                      </p>

                      <div className="pt-2 border-t border-[#8AAEC3]/40 flex items-center gap-2 text-sm text-[#234358] font-semibold">
                        <span>🍃</span>
                        <span>温和行动：{currentAsyncPresentation?.safeWaitingAction}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setAsyncDomainState(null)}
                      className="qy-3d-clay-pill w-full min-h-[56px] min-w-[56px] py-3 px-4 qy-glass-wood hover:bg-[#EFECE5] text-[#463E35] border border-[#CBBBA0] font-black rounded-2xl text-base cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                    >
                      再写一封想念信
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* AG-R5 契约：当面求助、暂不表达、退出、寻找其他安全成年人均必须可用 */}
            <div className="mt-5 pt-4 border-t border-[#CBBBA0]/60 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {/* 1. 当面求助 */}
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick?.();
                    speechNarrator.speak('走到大人身边拉拉衣角，告诉大人“我需要你陪我一会儿”。', undefined, undefined, {
                      speakerId: companionId,
                      sceneId: 'hug_help_entry',
                    });
                  }}
                  className="qy-3d-wood-tile min-h-[56px] min-w-[56px] py-2.5 px-3 bg-[#F8F0DF] hover:bg-[#EFE0C3] text-[#5A3F1B] border border-[#CFA66B] font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                  aria-label="当面求助：拉拉大人衣角"
                >
                  <Users className="w-4 h-4 text-[#8E5B24] shrink-0" />
                  <span>当面求助（拉拉衣角）</span>
                </button>

                {/* 2. 寻找其他安全成年人 */}
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick?.();
                    speechNarrator.speak('如果熟悉的大人暂时不在，可以直接找老师、护士或其他信任的大人。', undefined, undefined, {
                      speakerId: companionId,
                      sceneId: 'hug_help_entry',
                    });
                  }}
                  className="qy-3d-wood-tile min-h-[56px] min-w-[56px] py-2.5 px-3 bg-[#EAF1F5] hover:bg-[#DCE8EE] text-[#234358] border border-[#8AAEC3] font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                  aria-label="寻找其他安全成年人"
                >
                  <Users className="w-4 h-4 text-[#3A6D8C] shrink-0" />
                  <span>找老师或其他安全大人</span>
                </button>

                {/* 3. 暂不表达 */}
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick?.();
                    speechNarrator.speak('不想说也没关系。把心里的小门轻轻关好，自己待一会儿也是完全可以的。', undefined, undefined, {
                      speakerId: companionId,
                      sceneId: 'hug_help_entry',
                    });
                    setIsOpen(false);
                  }}
                  className="qy-3d-clay-pill min-h-[56px] min-w-[56px] py-2.5 px-3 bg-[#EFECE5] hover:bg-[#E4DFD4] text-[#463E35] border border-[#CBBBA0] font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                  aria-label="暂不表达：我先自己待会儿"
                >
                  <Wind className="w-4 h-4 text-[#6C6359] shrink-0" />
                  <span>我先自己待会儿（暂不表达）</span>
                </button>

                {/* 4. 平静角深呼吸 */}
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick?.();
                    setIsOpen(false);
                    if (onOpenCalmCorner) {
                      onOpenCalmCorner();
                    } else {
                      setChildPlace('calm');
                    }
                  }}
                  className="qy-3d-clay-pill min-h-[56px] min-w-[56px] py-2.5 px-3 bg-[#EBF2EA] hover:bg-[#DCE9DB] text-[#254A33] border border-[#8EB296] font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                  aria-label="去平静角深呼吸"
                >
                  <Wind className="w-4 h-4 text-[#3B6E4C] shrink-0" />
                  <span>去平静角深呼吸</span>
                </button>
              </div>

              {/* 5. 退出 */}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="qy-3d-clay-pill w-full min-h-[56px] min-w-[56px] px-3 py-2.5 leading-snug whitespace-normal break-words text-center text-[#6C6359] hover:text-[#2A2622] text-sm font-bold cursor-pointer flex items-center justify-center rounded-2xl bg-[#FAF7F0]/80 hover:bg-[#EFECE5] border border-[#CBBBA0]/60 focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                aria-label="退出求助窗口，回小岛自由玩"
              >
                退出求助窗口，回小岛自由玩（随时可重新打开）
              </button>
            </div>
            </div>
          </div>
        </div>
          )
        : null}
    </div>
  );
};
