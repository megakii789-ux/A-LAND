import React, { useState, useEffect } from 'react';
import { useApp, IslandPlace } from '../../context/AppContext';
import { sounds } from '../../utils/sound';
import { speechNarrator } from '../../utils/speech';
import { CompanionBanner } from './CompanionBanner';
import { AlwaysReachableCalmCard } from './AlwaysReachableCalmCard';
import { GentleWindDownLantern } from './GentleWindDownLantern';
import { HugSupportEntry } from './HugSupportEntry';
import { IslandMapV2 } from '../../visual-v2/IslandMapV2';
import { assertChildPureView } from '../../domain/childPureView';
import { ContentAuditRegistry } from '../../domain/cognitive/ContentAuditRegistry';
import { TRANSFER_SCENARIOS } from '../../domain/games/transferScenariosLogic';
import { ChildAudioBar } from './ChildAudioBar';

// Modal imports
import { WeatherStationModal } from './WeatherStationModal';
import { CalmSpace } from './CalmSpace';
import { StoryGroveModal } from './StoryGrove/StoryGroveModal';
import { ThoughtDetectiveLabModal } from './ThoughtDetectiveLab/ThoughtDetectiveLabModal';
import { CourageHouseModal } from './CourageHouse/CourageHouseModal';
import { TwoHomesBridgeModal } from './TwoHomesBridge/TwoHomesBridgeModal';
import { StarlightCabinModal } from './StarlightCabin/StarlightCabinModal';
import { DifficultyBreakerModal } from './DifficultyBreaker/DifficultyBreakerModal';
import { MedalsModal } from './Medals/MedalsModal';
import { MedalUnlockedToast } from './Medals/MedalUnlockedToast';
import { InteractiveGamesHubModal, AdventureHubGameId } from '../InteractiveGames/InteractiveGamesHubModal';
import { PersonalizationSettingsModal } from './Personalization/PersonalizationSettingsModal';
import { Interactive3DCard } from '../common/Interactive3DCard';
import { IslandUiIconSvg } from './CompanionIcons';
import { tokens } from '../../design-system/tokens';
import { useReducedMotionFlag } from '../common/StorybookStageShell';
import {
  clearActiveLandmarkSession,
  loadProductExperienceMetrics,
  recordLandmarkVisit,
  subscribeProductExperienceMetrics,
} from '../../domain/cognitive/productExperienceMetrics';

/**
 * 晴雨小岛 · 儿童首页 Shell (Child Island Home Shell)
 * 严格遵循 AG-04A 视觉与交互体系升级：
 * 1. 升级为“可探索的童话小岛”，保留清晰卡片导航作为无障碍回退方式；
 * 2. 六个主要地点具备专属视觉身份：
 *    - 情绪天气站：云朵、天气、可感知的天空变化；
 *    - 故事林：树林、小动物与可打开的故事；
 *    - 念头侦探社：放大镜、线索、小型机关；
 *    - 勇气小屋：可选择的对话角色与安全表达空间；
 *    - 双向小桥：生活安排、不同住所和中性的家庭称呼；
 *    - 星光木屋：角色兴趣、作品与多面自我；
 * 3. 伴读音频控制条：可重听、暂停、终止，设备缺少中文语音包时明确提示；
 * 4. 触控目标不小于 56x56 CSS px，核心操作区不小于 64px 高；
 * 5. 绝对无全局 overflow-x:hidden 掩盖溢出，自然布局无横向滚动；
 * 6. 底部留白 pb-32 sm:pb-36，安全支持栏绝不遮挡入口。
 */
export interface IslandHomeProps {
  isQaOverlay?: boolean;
}

export const IslandHome: React.FC<IslandHomeProps> = ({ isQaOverlay = false }) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const isReducedMotion = useReducedMotionFlag();
  const {
    childPlace,
    setChildPlace,
    selectedLeafId,
    requestHug,
    completedLeaves,
    medals,
    dismissUnlockedMedal
  } = useApp();

  const [isMedalsOpen, setIsMedalsOpen] = useState(false);
  const [isPersonalizationOpen, setIsPersonalizationOpen] = useState(false);
  const [isBreakerOpen, setIsBreakerOpen] = useState(false);
  const [isGamesHubOpen, setIsGamesHubOpen] = useState(false);
  const [selectedHubGame, setSelectedHubGame] = useState<AdventureHubGameId>('detective');
  const [expMetrics, setExpMetrics] = useState(() => loadProductExperienceMetrics());

  // ADR-009 决策 C：在开发环境对儿童纯净 DOM 执行黑名单扫描断言
  useEffect(() => {
    if (import.meta.env?.DEV && containerRef.current) {
      assertChildPureView(containerRef.current);
    }
  }, [childPlace]);

  useEffect(() => {
    return subscribeProductExperienceMetrics((m) => {
      setExpMetrics(m);
    });
  }, []);

  // 游戏 CTA 真实可用计数
  const isForestBridgeApproved = ContentAuditRegistry.canRenderContent('game_forest_bridge');
  const isBlockBuilderApproved = ContentAuditRegistry.canRenderContent('game_block_builder');
  const isShapeMosaicApproved = ContentAuditRegistry.canRenderContent('game_shape_mosaic');

  const availableApprovedGameCount = [
    ContentAuditRegistry.canRenderContent('game_crayon_detective'),
    ContentAuditRegistry.canRenderContent('game_friend_asks_home'),
    ContentAuditRegistry.canRenderContent('game_toy_boat'),
    TRANSFER_SCENARIOS.some((s) =>
      ContentAuditRegistry.getAuditRecord(s.id)
        ? ContentAuditRegistry.canRenderContent(s.id)
        : true
    ),
    isForestBridgeApproved,
    isBlockBuilderApproved,
    isShapeMosaicApproved,
  ].filter(Boolean).length;

  // Modal open states based on childPlace
  const isWeatherOpen = childPlace === 'weather';
  const isCalmOpen = childPlace === 'calm';
  const isStoryOpen = childPlace === 'story';
  const isDetectiveOpen = childPlace === 'detective';
  const isCourageOpen = childPlace === 'courage';
  const isBridgeOpen = childPlace === 'bridge';
  const isStarlightOpen = childPlace === 'starlight';

  const handleOpenPlace = (place: IslandPlace | 'breaker') => {
    if (place === 'breaker') {
      speechNarrator.stop();
      sounds.playClick();
      recordLandmarkVisit('breaker');
      setIsBreakerOpen(true);
      return;
    }
    speechNarrator.stop();
    sounds.playModalOpen();
    if (place !== 'island') {
      recordLandmarkVisit(place);
    }
    setChildPlace(place);
  };

  const handleCloseModal = () => {
    speechNarrator.stop();
    sounds.playModalClose();
    clearActiveLandmarkSession();
    setChildPlace('island');
  };

  const sunCount = medals.filter((m) => m.type === 'sun' && m.unlocked).length;
  const rainCount = medals.filter((m) => m.type === 'rain' && m.unlocked).length;

  return (
    <div
      ref={containerRef}
      data-testid="island-home-root"
      data-reduced-motion={isReducedMotion ? 'true' : 'false'}
      className={`qy-viewport-min-h qy-safe-bottom ${tokens.surface.islandBackground} ${tokens.spacing.container} pt-1 sm:pt-2.5 ${
        isQaOverlay ? 'pb-36 sm:pb-40' : 'pb-32 sm:pb-36'
      } relative flex flex-col justify-between max-w-full`}
    >
      {/* Soft watercolor wash ambient atmosphere (contained without global overflow-x: hidden) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute top-10 left-8 w-44 h-20 bg-[#EBF2EA]/55 rounded-full blur-md" />
        <div className="absolute top-20 right-12 w-56 h-24 bg-[#EAF1F5]/55 rounded-full blur-md" />
        <div className="absolute -bottom-16 left-0 right-0 h-40 bg-linear-to-t from-[#E3ECD8]/45 to-transparent rounded-t-[50%]" />
      </div>

      {/* 1. Top Section: Sleek Companion Greeting + Guardian Duo (max-w-6xl aligns with Navbar & ParentDashboard) */}
      <div className="qy-landscape-home-top relative max-w-6xl mx-auto w-full pt-0 sm:pt-1 space-y-1.5 sm:space-y-2.5">
        <CompanionBanner onOpenSettings={() => setIsPersonalizationOpen(true)} />

        {/* 2. Guardian Duo: 平静角 + 大困难拆解台 (7/8col) 并排 现实抱抱求助信笺 (5/4col) from 560px+ (landscape mobile & tablet/desktop) */}
        <div className="grid grid-cols-1 min-[560px]:grid-cols-12 gap-1.5 sm:gap-3 items-stretch">
          <div className="min-[560px]:col-span-7 lg:col-span-8">
            <AlwaysReachableCalmCard
              onOpenCalm={() => handleOpenPlace('calm')}
              onOpenBreaker={() => setIsBreakerOpen(true)}
            />
          </div>

          <div
            className="min-[560px]:col-span-5 lg:col-span-4 qy-glass-wood qy-landmark-courage rounded-2xl sm:rounded-[26px] p-1.5 sm:p-3 border-2 border-[#C98E80]/70 flex flex-col justify-center"
            role="region"
            aria-label="首屏现实求助常驻入口"
          >
            <HugSupportEntry />
          </div>
        </div>
        <GentleWindDownLantern onOpenCalm={() => handleOpenPlace('calm')} />
      </div>

      {/* 3. Main Island: Single Unified ModeTabs + 2.5D Picture-Book Island & 8 Hardcover Cards */}
      <div className="relative max-w-6xl mx-auto w-full py-0.5 sm:py-2">
        <div className="text-center mb-1 sm:mb-2">
          <h1 className="text-sm sm:text-2xl font-black text-[#2A2622] tracking-tight whitespace-nowrap">
            你想先去哪儿玩？
          </h1>
          <p className="hidden sm:block text-sm sm:text-base text-[#6C6359] mt-0.5 font-medium">
            动动手就能玩，没有失败，也没有对错打分
          </p>
        </div>

        <IslandMapV2
          onSelectPlace={handleOpenPlace}
          onOpenBreaker={() => {
            sounds.playClick();
            recordLandmarkVisit('breaker');
            setIsBreakerOpen(true);
          }}
          defaultNavMode="map"
        />

        {/* 伴读留声机控制条 · 统一偏好与印记入口 · 探险游戏手账 */}
        <div className="mt-4 sm:mt-5 space-y-3 sm:space-y-3.5">
          {/* AG-04A: 全功能儿童伴读音频控制条 */}
          <ChildAudioBar />

          {/* 全视口统一的偏好与晴雨印记轻量工具条（去重后仅保留一组，均 >= 56px） */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#6C6359] px-1">
              <span>🌿 故事林 {completedLeaves.length} 篇</span>
              <span aria-hidden="true">·</span>
              <span>🔍 侦探破案 {expMetrics.completedDetectiveCaseIds.length} 起</span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setIsPersonalizationOpen(true);
                }}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2 qy-glass-wood hover:bg-[#F3EEE3] active:scale-[0.97] border-2 border-[#CBBBA0] rounded-2xl text-sm font-black text-[#2A2622] transition-all cursor-pointer min-h-[56px] min-w-[56px] whitespace-nowrap focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                aria-label="打开小岛偏好与无障碍设置"
              >
                <IslandUiIconSvg name="calm_leaf" className="w-4 h-4 shrink-0" />
                <span>偏好设置</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setIsMedalsOpen(true);
                }}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 qy-glass-wood hover:bg-[#F8F0DF] active:scale-[0.97] border-2 border-[#CFA66B] rounded-2xl text-sm font-black text-[#5A3F1B] transition-all cursor-pointer min-h-[56px] min-w-[56px] whitespace-nowrap focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                aria-label="打开晴雨印记馆"
              >
                <IslandUiIconSvg name="medals_star" className="w-5 h-5 shrink-0" />
                <span>晴雨印记</span>
                <span className="text-xs text-[#5A3F1B] bg-[#F8F0DF] border border-[#CFA66B]/60 px-2.5 py-0.5 rounded-full font-bold">
                  {sunCount}阳 {rainCount}雨
                </span>
              </button>
            </div>
          </div>

          {/* 真实可玩互动体验手账入口 (AG-03 + Wave 26 空间动手三新作，共 7 款) */}
          <Interactive3DCard
            maxTilt={4}
            perspective={1200}
            className="qy-glass-wood qy-landmark-story border-2 border-[#CFA66B]/85 rounded-[26px] p-3.5 sm:p-5 flex flex-col gap-3"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 w-full">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-[#F8F0DF] border border-[#CFA66B] text-[#5A3F1B] flex items-center justify-center shrink-0 shadow-xs">
                  <IslandUiIconSvg name="interactive_games" className="w-7 h-7" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg sm:text-xl font-black text-[#2A2622] whitespace-nowrap">
                      真实动动手探险游戏
                    </h2>
                    <span className="text-xs bg-[#FAF7F0] text-[#5A3F1B] border border-[#CFA66B] px-2.5 py-0.5 rounded-full font-bold shrink-0">
                      {availableApprovedGameCount > 0 ? `现在有 ${availableApprovedGameCount} 个小剧场可以玩` : '小剧场暂未开放'}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#5B5248] font-medium mt-0.5 leading-relaxed">
                    《彩色蜡笔侦探》· 《朋友来做客》· 《玩具小船协商记》· 《独立迁移挑战》(生活小情境) · 《小溪搭桥大冒险》· 《积木对称小屋》· 《七巧星光拼拼乐》
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  data-testid="open-interactive-games-hub"
                  onClick={() => {
                    sounds.playClick();
                    dismissUnlockedMedal?.();
                    setSelectedHubGame('detective');
                    setIsGamesHubOpen(true);
                  }}
                  className="w-full sm:w-auto min-h-[56px] min-w-[56px] px-5 py-3 rounded-2xl bg-[#C2813B] hover:bg-[#AA6F2F] text-[#FAF7F0] font-black text-sm sm:text-base shadow-sm border border-[#8E5B24]/50 transition-all active:scale-[0.97] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                  aria-label="打开真实动动手探险游戏集"
                >
                  <span>打开真实动动手探险游戏集</span>
                </button>
              </div>
            </div>

            {(isForestBridgeApproved || isBlockBuilderApproved || isShapeMosaicApproved) && (
              <div
                data-testid="island-spatial-games-entry"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#CFA66B]/45 w-full"
              >
                {isForestBridgeApproved && (
                  <button
                    type="button"
                    data-testid="island-quick-enter-forest_bridge"
                    onClick={() => {
                      sounds.playClick();
                      dismissUnlockedMedal?.();
                      setSelectedHubGame('forest_bridge');
                      setIsGamesHubOpen(true);
                    }}
                    className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-3.5 py-2.5 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] border-2 border-[#8AAEC3]/80 text-left flex items-center justify-between gap-2 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                  >
                    <div className="min-w-0">
                      <span className="block text-sm font-black text-[#2A2622] truncate">
                        🌉 小溪搭桥大冒险
                      </span>
                      <span className="block text-xs font-medium text-[#5B5248] truncate">
                        铺木板绕开青蛙过溪
                      </span>
                    </div>
                    <span className="text-xs font-black text-[#234358] bg-[#EAF1F5] border border-[#8AAEC3] px-2 py-1 rounded-full shrink-0">
                      直达玩
                    </span>
                  </button>
                )}

                {isBlockBuilderApproved && (
                  <button
                    type="button"
                    data-testid="island-quick-enter-block_builder"
                    onClick={() => {
                      sounds.playClick();
                      dismissUnlockedMedal?.();
                      setSelectedHubGame('block_builder');
                      setIsGamesHubOpen(true);
                    }}
                    className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-3.5 py-2.5 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] border-2 border-[#CFA66B]/85 text-left flex items-center justify-between gap-2 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                  >
                    <div className="min-w-0">
                      <span className="block text-sm font-black text-[#2A2622] truncate">
                        🧱 积木对称小屋
                      </span>
                      <span className="block text-xs font-medium text-[#5B5248] truncate">
                        照镜子底座搭稳对称屋
                      </span>
                    </div>
                    <span className="text-xs font-black text-[#5A3F1B] bg-[#F8F0DF] border border-[#CFA66B] px-2 py-1 rounded-full shrink-0">
                      直达玩
                    </span>
                  </button>
                )}

                {isShapeMosaicApproved && (
                  <button
                    type="button"
                    data-testid="island-quick-enter-shape_mosaic"
                    onClick={() => {
                      sounds.playClick();
                      dismissUnlockedMedal?.();
                      setSelectedHubGame('shape_mosaic');
                      setIsGamesHubOpen(true);
                    }}
                    className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-3.5 py-2.5 rounded-2xl bg-[#FAF7F0] hover:bg-[#F3ECE0] border-2 border-[#C98E80]/80 text-left flex items-center justify-between gap-2 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                  >
                    <div className="min-w-0">
                      <span className="block text-sm font-black text-[#2A2622] truncate">
                        ✨ 七巧星光拼拼乐
                      </span>
                      <span className="block text-xs font-medium text-[#5B5248] truncate">
                        转一转七巧板拼图案
                      </span>
                    </div>
                    <span className="text-xs font-black text-[#6D342B] bg-[#F6ECE8] border border-[#C98E80] px-2 py-1 rounded-full shrink-0">
                      直达玩
                    </span>
                  </button>
                )}
              </div>
            )}
          </Interactive3DCard>
        </div>
      </div>

      {/* 4. Bottom Reassurance Footer */}
      <div className="relative max-w-5xl mx-auto w-full pt-4 pb-2 flex flex-col sm:flex-row items-center justify-between gap-4 z-20">
        <div className="text-center sm:text-left">
          <p className="text-base sm:text-lg text-[#2A2622] font-extrabold">
            🌱 随时可以停下来休息，或者找大人抱一抱！
          </p>
          <p className="text-sm sm:text-base text-[#6C6359] mt-0.5 font-medium">
            没有倒计时 · 没有分数 · 身边总有大人在
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="w-full sm:w-auto min-h-[56px] min-w-[56px] px-5 py-3 rounded-2xl qy-glass-wood hover:bg-[#F6ECE8] active:scale-[0.97] border-2 border-[#C98E80]/80 text-[#6D342B] font-black text-sm sm:text-base transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
          aria-label="回到小岛顶部安全与求助区"
        >
          <span>↑ 回到顶部平静与求助区</span>
        </button>
      </div>

      {/* Place Modals (保持现有完整世界观弹窗) */}
      <WeatherStationModal
        isOpen={isWeatherOpen}
        onClose={handleCloseModal}
        onGoToCalm={() => setChildPlace('calm')}
      />

      <CalmSpace
        isOpen={isCalmOpen}
        onClose={handleCloseModal}
        onNavigateHome={handleCloseModal}
      />

      <StoryGroveModal
        isOpen={isStoryOpen}
        onClose={handleCloseModal}
        initialLeafId={selectedLeafId}
      />

      <ThoughtDetectiveLabModal
        isOpen={isDetectiveOpen}
        onClose={handleCloseModal}
      />

      <CourageHouseModal
        isOpen={isCourageOpen}
        onClose={handleCloseModal}
      />

      <TwoHomesBridgeModal
        isOpen={isBridgeOpen}
        onClose={handleCloseModal}
      />

      <StarlightCabinModal
        isOpen={isStarlightOpen}
        onClose={handleCloseModal}
      />

      {/* Difficulty Breaker Modal */}
      <DifficultyBreakerModal
        isOpen={isBreakerOpen}
        onClose={() => setIsBreakerOpen(false)}
      />

      {/* Medals Modal & Unlocked Toast */}
      <MedalsModal
        isOpen={isMedalsOpen}
        onClose={() => setIsMedalsOpen(false)}
      />

      <MedalUnlockedToast
        onOpenMedals={() => setIsMedalsOpen(true)}
      />

      {/* 真实交互小游戏总集 (AG-03) */}
      <InteractiveGamesHubModal
        isOpen={isGamesHubOpen}
        onClose={() => setIsGamesHubOpen(false)}
        initialGame={selectedHubGame}
      />

      {/* 受控个性化偏好模态弹窗 (AG-04B) */}
      <PersonalizationSettingsModal
        isOpen={isPersonalizationOpen}
        onClose={() => setIsPersonalizationOpen(false)}
      />
    </div>
  );
};
