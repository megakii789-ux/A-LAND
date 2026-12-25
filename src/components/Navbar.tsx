import React, { useState, useRef } from 'react';
import {
  Volume2,
  VolumeX,
  Compass,
  UserCheck,
  Heart,
  ShieldCheck,
  HelpCircle,
  X
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ANIMAL_COMPANIONS } from '../domain/personalization';
import { ParentGateModal } from './ParentGateModal';
import { PrivacyDeclarationModal } from './Privacy/PrivacyDeclarationModal';
import { sounds } from '../utils/sound';
import { hasParentAccess } from '../domain/privacy/parentAccess';
import { IslandUiIconSvg } from './ChildIsland/CompanionIcons';
import { useModalReliability } from './common/StorybookPageDeck';

export const Navbar: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    isMuted,
    toggleMute,
    activeHugNotice,
    acknowledgeHug,
    todayWeather,
    personalization
  } = useApp();
  const activeCompanionName =
    ANIMAL_COMPANIONS[personalization?.companionId]?.name || '小岛伙伴';

  const [isGateOpen, setIsGateOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const aboutScrollRef = useRef<HTMLDivElement>(null);
  const pendingAckHugRef = useRef(false);

  useModalReliability({
    isOpen: isAboutOpen,
    onClose: () => setIsAboutOpen(false),
    scrollRef: aboutScrollRef,
    suppressEscapeWhenNestedOpen: isGateOpen || isPrivacyOpen
  });

  const handleSwitchToParent = () => {
    if (currentView === 'parent') {
      pendingAckHugRef.current = false;
      setCurrentView('child');
    } else if (hasParentAccess()) {
      setCurrentView('parent');
    } else {
      pendingAckHugRef.current = false;
      setIsGateOpen(true);
    }
  };

  const handleGateSuccess = () => {
    if (!hasParentAccess()) {
      pendingAckHugRef.current = false;
      setIsGateOpen(false);
      return;
    }
    const shouldAckHug = pendingAckHugRef.current;
    pendingAckHugRef.current = false;
    setIsGateOpen(false);
    setCurrentView('parent');
    if (shouldAckHug) {
      acknowledgeHug();
    }
  };


  return (
    <>
      <header role="banner" className="sticky top-0 z-40 qy-glass-wood qy-safe-header border-x-0 border-t-0 rounded-none border-b border-[#CBBBA0]/75 px-2 sm:px-6 py-2">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-1.5 sm:gap-3">
          {/* Logo and Tagline */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 min-w-0">
            <div role="img" aria-label="晴雨小岛 标志" className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-linear-to-tr from-[#E3ECD8] via-[#FAF7F0] to-[#DCE8EE] flex items-center justify-center shadow-xs shrink-0 border border-[#C6B296]/80">
              <IslandUiIconSvg name="island_brand" className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-black text-base sm:text-lg text-[#2A2622] tracking-tight whitespace-nowrap">
                  晴雨小岛
                </span>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#6C6359] font-semibold whitespace-nowrap">
                  <span aria-hidden="true" className="text-[#CBBBA0]">·</span>
                  <span>儿童思考方法成长空间</span>
                </span>
              </div>
              <p className="text-xs text-[#6C6359] hidden md:block">
                退后一步，看清事实、理解他人、自己做选择
              </p>
            </div>
          </div>

          {/* Right Action Controls as navigation landmark */}
          <nav role="navigation" aria-label="快捷工具栏及端切换" className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Active Hug Alert Pill */}
            {activeHugNotice && (
              <button
                onClick={() => {
                  sounds.playBell();
                  if (currentView !== 'parent' && !hasParentAccess()) {
                    pendingAckHugRef.current = true;
                    setIsGateOpen(true);
                    return;
                  }
                  setCurrentView('parent');
                  acknowledgeHug();
                }}
                className="flex items-center justify-center gap-1.5 px-2 sm:px-3 py-2 bg-[#B85F52] hover:bg-[#9E4E42] active:scale-[0.97] text-[#FAF7F0] rounded-xl text-xs sm:text-sm font-bold shadow-md animate-pulse motion-reduce:animate-none transition-transform min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none cursor-pointer"
                aria-label="孩子发出了求助抱抱提醒，点击立刻切换至家长端"
              >
                <Heart className="w-4 h-4 fill-[#FAF7F0] shrink-0" />
                <span className="hidden sm:inline">孩子需要抱抱</span>
                <span className="hidden min-[390px]:inline sm:hidden">抱抱</span>
              </button>
            )}

            {/* Sound Toggle: only shown in Child Island mode (Parent Coach mode is strictly silent) */}
            {currentView === 'child' && (
              <button
                onClick={toggleMute}
                className={`min-w-[56px] min-h-[56px] px-2 sm:px-2.5 rounded-xl border flex items-center justify-center transition-all active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none cursor-pointer ${
                  isMuted
                    ? 'bg-[#EFECE5] text-[#8E8478] border-[#CBBBA0]/70 hover:bg-[#E7E2D8]'
                    : 'bg-[#FAF7F0] text-[#2A2622] border-[#CBBBA0]/80 hover:bg-[#F3EEE3]'
                }`}
                title={isMuted ? '取消静音' : '静音'}
                aria-label={isMuted ? `${activeCompanionName}的声音已静音，点击取消静音` : `${activeCompanionName}的声音正在播放，点击静音`}
              >
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
            )}

            {/* Privacy Declaration Info button: adaptively hidden on <390px to prevent active-hug overflow */}
            <button
              onClick={() => {
                if (currentView === 'child') sounds.playClick();
                setIsPrivacyOpen(true);
              }}
              className="hidden min-[390px]:flex min-w-[56px] min-h-[56px] px-2 sm:px-3 rounded-xl border border-[#CBBBA0]/80 bg-[#FAF7F0] hover:bg-[#F3EEE3] text-[#2A2622] text-xs font-bold transition-all active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
              title="儿童与家庭隐私保护声明"
              aria-label="儿童与家庭隐私保护声明，打开隐私声明弹窗"
            >
              <ShieldCheck className="w-5 h-5 text-[#3B6E4C] shrink-0" />
              <span className="hidden md:inline whitespace-nowrap">隐私声明</span>
            </button>

            {/* Framework About info: adaptively hidden on small mobile to ensure <=360px width */}
            <button
              onClick={() => {
                if (currentView === 'child') sounds.playClick();
                setIsAboutOpen(true);
              }}
              className="hidden min-[430px]:flex sm:flex min-w-[56px] min-h-[56px] px-2.5 rounded-xl border border-[#CBBBA0]/80 bg-[#FAF7F0] text-[#5B5248] hover:bg-[#F3EEE3] transition-all active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none items-center justify-center cursor-pointer"
              title="产品框架与设计理念"
              aria-label="产品设计理念，打开产品核心根叶框架介绍弹窗"
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            {/* Switch Mode: Child Island vs Parent Coach */}
            <button
              onClick={handleSwitchToParent}
              className={`min-h-[56px] min-w-[56px] px-2 sm:px-3.5 rounded-xl text-xs sm:text-sm font-bold border transition-all active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none flex items-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap ${
                currentView === 'parent'
                  ? 'bg-[#3B6E4C] hover:bg-[#315D40] text-[#FAF7F0] border-[#2E583C] shadow-sm'
                  : 'bg-[#F8F0DF] text-[#5A3F1B] border-[#CFA66B] hover:bg-[#F2E5C9]'
              }`}
              aria-label={currentView === 'parent' ? '当前处于家长端，点击返回孩子端小岛' : '当前处于孩子端，点击切换到家长教练端'}
            >
              {currentView === 'parent' ? (
                <>
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>孩子端</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">家长教练端</span>
                  <span className="sm:hidden">家长端</span>
                </>
              )}
            </button>
          </nav>
        </div>
      </header>

      {/* Parent Verification Gate */}
      <ParentGateModal
        isOpen={isGateOpen}
        onClose={() => {
          pendingAckHugRef.current = false;
          setIsGateOpen(false);
        }}
        onSuccess={handleGateSuccess}
      />

      {/* Privacy Declaration Modal */}
      <PrivacyDeclarationModal
        isOpen={isPrivacyOpen}
        onClose={() => setIsPrivacyOpen(false)}
      />

      {/* Framework About Modal */}
      {isAboutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="navbar-about-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/45 backdrop-blur-xs p-4 animate-in fade-in duration-200"
        >
          <div
            ref={aboutScrollRef}
            className="qy-paper-cream rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-[var(--qy-shadow-lift-3)] border-2 border-[var(--qy-wood-rim-strong)] relative text-[var(--qy-ink)] max-h-[85vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setIsAboutOpen(false)}
              className="min-h-[56px] min-w-[56px] absolute top-4 right-4 text-[var(--qy-pebble-ink)] hover:text-[var(--qy-ink)] p-2 rounded-full qy-glass-wood hover:bg-[var(--qy-pebble-bg)] transition-colors flex items-center justify-center cursor-pointer"
              aria-label="关闭关于产品说明弹窗"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4 pr-14">
              <div role="img" aria-label="绿芽标志" className="w-12 h-12 rounded-2xl bg-[var(--qy-ochre-bg)] border border-[var(--qy-ochre-border)] text-[var(--qy-ochre-ink)] flex items-center justify-center text-2xl shrink-0">
                🌱
              </div>
              <div>
                <h3 id="navbar-about-modal-title" className="qy-reading-lead font-bold text-[var(--qy-ink)]">产品主线：根与叶</h3>
                <p className="text-xs sm:text-sm text-[var(--qy-ink-muted)]">6岁儿童思考方法成长空间设计核心</p>
              </div>
            </div>

            <div className="space-y-3.5 text-sm text-[var(--qy-pebble-ink)] leading-relaxed">
              <p>
                <strong>这是一套面向日常各种生活场景的通用思考方法：</strong>
                日常生活的丰富情境是自然生长的枝叶；产品的主线只有一条：用孩子动手就能玩懂的具体经验，让孩子在安全温暖的探索中自主发现受用终身的方法（根）。
              </p>

              <div className="p-3.5 bg-[var(--qy-paper-cream-1)] rounded-2xl border border-[var(--qy-pebble-border)] space-y-1.5">
                <div className="font-bold text-[var(--qy-ink)]">三种姿态与核心动作：</div>
                <div>• <strong>退后一步：</strong>学会把情绪和自我分开，头顶有一朵属于自己的天气（看见情绪，接纳感受）。</div>
                <div>• <strong>分：</strong>看清是什么，分清事实、感受与猜测。</div>
                <div>• <strong>通：</strong>同一件事换个视角看，发现不同的可能性与新视角。</div>
                <div>• <strong>择：</strong>了解行动与结果，学着自主选择（保护安全是不可动摇的底线）。</div>
              </div>

              <div className="p-3.5 bg-[var(--qy-moss-bg)] rounded-2xl border border-[var(--qy-moss-border)] text-[var(--qy-moss-ink)]">
                <strong>双端支持法则：</strong>身边的成年人提供温暖陪伴、持续支持与可预测的关爱。孩子端专注于轻松自主的探索与练习，绝不设积分、排名、倒计时与惩罚。
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsAboutOpen(false)}
              className="mt-5 w-full min-h-[56px] min-w-[56px] py-3 bg-[var(--qy-moss-ink)] text-[var(--qy-paper-cream-0)] rounded-xl text-sm font-bold hover:opacity-95 active:scale-[0.97] transition-all cursor-pointer"
            >
              了解完毕，开始体验
            </button>
          </div>
        </div>
      )}
    </>
  );
};
