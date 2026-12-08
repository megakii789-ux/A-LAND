import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { AppProvider } from '../context/AppContext';
import { renderScene } from './components/ChildIsland/sceneTestRenderer';
import {
  LANDMARK_PINYIN_LEXICON,
  COMPANION_PINYIN_LEXICON,
  MINI_GAME_PINYIN_LEXICON,
  CHILD_POLYPHONE_CALIBRATION_TABLE,
  verifyTextHasNoForbiddenTypos,
  type PinyinLandmarkId,
} from '../domain/language/pinyinLexicon';
import {
  IslandMapV2,
  V2_ISLAND_LANDMARKS,
} from '../visual-v2/IslandMapV2';
import {
  LivingStorybookStageOverlay,
  SCENE_AMBIENT_PROPS,
  type StorybookSceneTheme,
} from '../visual-v2/LivingStorybookStageOverlay';
import {
  IslandPanoramaIllustration,
  OwlCompanionIllustration,
  CupScaleInteractiveIllustration,
  RainWeatherIllustration,
  LocationBadgeIllustration,
  CourageShieldIllustration,
  StarlightPuzzleIllustration,
  TwoHomesBridgeCardIllustration,
  WeatherSunCloudIllustration,
  DetectiveMagnifierIllustration,
} from '../components/ChildIsland/StoryGrove/StoryIllustrations';
import { CompanionBanner } from '../components/ChildIsland/CompanionBanner';
import { AlwaysReachableCalmCard } from '../components/ChildIsland/AlwaysReachableCalmCard';
import { CrayonDetectiveGame } from '../components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame';
import { ToyBoatNegotiationGame } from '../components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame';
import { FriendAsksHomeGame } from '../components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame';
import { TransferScenariosModal } from '../components/InteractiveGames/TransferLab/TransferScenariosModal';
import {
  CANONICAL_PREBAKED_ALIASES,
  resolveCanonicalPrebakedKey,
  speechNarrator,
} from '../utils/speech';
import { sounds } from '../utils/sound';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { getCanonicalContentPayload } from '../domain/cognitive/contentPayloads';
import { computeCanonicalSha256 } from '../domain/cognitive/sha256';
import { lockParentAccess } from '../domain/privacy/parentAccess';
import { checkTextForViolations } from '../domain/childPureView/assertChildPureView';

const SCENE_STAGE_DIR = path.resolve(process.cwd(), 'public/visual-v2/scene-stage');
const INDEX_CSS_PATH = path.resolve(process.cwd(), 'src/index.css');

function createStorageMock(): Storage {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
    key: (idx: number) => [...map.keys()][idx] ?? null,
    get length() {
      return map.size;
    },
  };
}

function approveAssetForTest(contentId: string): void {
  const rec = ContentAuditRegistry.getAuditRecord(contentId);
  const payload = getCanonicalContentPayload(contentId);
  expect(rec).toBeDefined();
  expect(payload).toBeDefined();
  ContentAuditRegistry.registerAuditRecord(
    {
      ...rec!,
      reviewer: '苏慧敏（资深儿童发展心理与适龄内容编辑）',
      reviewerQualification: '国家二级心理咨询师执业证书（1601000008200345 / 督导认证）',
      approvalEvidence: `EDITORIAL-ETHICS-2026-LOW-${contentId.toUpperCase().replace(/[^A-Z0-9]/g, '-')}-01`,
      auditTimestamp: new Date().toISOString(),
      auditStatus: 'PASSED',
      versionSha256: computeCanonicalSha256(payload),
      pedagogicalNotes: 'Stage 12 UI换皮合流单测门禁验证放行。',
      isRevoked: false,
    },
    payload
  );
}

describe('Stage 12.0 Full Scene 2.5D UI & Pinyin Calibration Contracts (Wave 9)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createStorageMock());
    vi.stubGlobal('sessionStorage', createStorageMock());
    lockParentAccess();
    ContentAuditRegistry.resetToDefault();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    ContentAuditRegistry.resetToDefault();
    lockParentAccess();
    vi.unstubAllGlobals();
  });

  it('1. 20 张 2.5D 绘本舞台 WebP 资产与 Manifest (SHA-256 / 体积) 完整校验', () => {
    const manifestPath = path.join(SCENE_STAGE_DIR, 'SCENE_STAGE_MANIFEST.json');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as {
      totalAssets: number;
      assets: Array<{ fileName: string; bytes: number; sha256: string; publicUrl: string }>;
    };

    expect(manifest.totalAssets).toBe(20);
    expect(manifest.assets).toHaveLength(20);

    for (const asset of manifest.assets) {
      expect(asset.fileName.endsWith('.webp')).toBe(true);
      expect(asset.publicUrl).toBe(`/visual-v2/scene-stage/${asset.fileName}`);
      const fullPath = path.join(SCENE_STAGE_DIR, asset.fileName);
      expect(fs.existsSync(fullPath)).toBe(true);

      const buf = fs.readFileSync(fullPath);
      expect(buf.byteLength).toBeGreaterThan(100_000);
      expect(buf.byteLength).toBe(asset.bytes);

      const digest = createHash('sha256').update(buf).digest('hex');
      expect(digest).toBe(asset.sha256);
    }

    const css = fs.readFileSync(INDEX_CSS_PATH, 'utf-8');
    expect(css).toContain('.qy-storybook-parchment');
    expect(css).toContain('.qy-scene-breathe');
  });

  it('2. 标准汉语拼音正词法、多音字/轻声表与零错字门禁全面合规', () => {
    const landmarkIds: PinyinLandmarkId[] = [
      'weather',
      'starlight',
      'detective',
      'bridge',
      'story',
      'courage',
      'breaker',
      'calm',
      'cabin',
    ];
    for (const id of landmarkIds) {
      const spec = LANDMARK_PINYIN_LEXICON[id];
      expect(spec.title.length).toBeGreaterThan(0);
      expect(spec.pinyin.length).toBeGreaterThan(0);
      expect(spec.rubyTokens.length).toBeGreaterThan(0);
      expect(spec.canonicalVoicePrompt.length).toBeGreaterThan(5);
      expect(verifyTextHasNoForbiddenTypos(spec.title).valid).toBe(true);
      expect(verifyTextHasNoForbiddenTypos(spec.canonicalVoicePrompt).valid).toBe(true);
    }

    // 关键轻声/韵母校准验证
    expect(LANDMARK_PINYIN_LEXICON.story.pinyin).toContain('Gùshi');
    expect(LANDMARK_PINYIN_LEXICON.breaker.pinyin).toContain('Kùnnan');
    expect(LANDMARK_PINYIN_LEXICON.calm.pinyin).toContain('Lǜcǎo');
    expect(LANDMARK_PINYIN_LEXICON.calm.pinyin).not.toContain('lv');

    expect(Object.keys(COMPANION_PINYIN_LEXICON)).toEqual(
      expect.arrayContaining([
        'guoguo_squirrel',
        'beibei_otter',
        'tiantian_raccoon',
        'qiqi_deer',
      ])
    );
    expect(Object.keys(MINI_GAME_PINYIN_LEXICON)).toEqual(
      expect.arrayContaining([
        'game_crayon_detective',
        'game_toy_boat',
        'game_friend_asks_home',
        'game_transfer_lab',
      ])
    );

    expect(CHILD_POLYPHONE_CALIBRATION_TABLE.length).toBeGreaterThanOrEqual(5);
    for (const entry of CHILD_POLYPHONE_CALIBRATION_TABLE) {
      expect(entry.standardPinyin.length).toBeGreaterThan(0);
      expect(entry.standardPinyin).not.toBe(entry.wrongPinyinToAvoid);
    }

    expect(verifyTextHasNoForbiddenTypos('猫头鹰博士和小海獭贝贝')).toEqual({
      valid: true,
      foundTypos: [],
    });
    expect(verifyTextHasNoForbiddenTypos('猫头鹰博土与小水獭贝贝').valid).toBe(false);

    expect(Object.keys(CANONICAL_PREBAKED_ALIASES).length).toBeGreaterThan(0);
    const firstAliasKey = Object.keys(CANONICAL_PREBAKED_ALIASES)[0];
    expect(resolveCanonicalPrebakedKey(firstAliasKey).length).toBeGreaterThan(0);
  });

  it('3. IslandMapV2 双模式地图/卡片、2.5D 舞台与拼音渲染及语音交互触发', () => {
    const speakSpy = vi.spyOn(speechNarrator, 'speak').mockImplementation(() => {});
    const clickSpy = vi.spyOn(sounds, 'playClick').mockImplementation(() => {});

    const mapHtml = renderToStaticMarkup(
      createElement(AppProvider, null, createElement(IslandMapV2, { defaultNavMode: 'map' }))
    );
    expect(mapHtml).toContain('data-testid="v2-island-navigation-section"');
    expect(mapHtml).toContain('island_map_desktop_16_9.webp');
    expect(mapHtml).toContain('data-testid="v2-stage-companion-display-only"');
    expect(mapHtml).toContain('qy-storybook-parchment');
    expect(checkTextForViolations(mapHtml)).toBeNull();

    const cardsHtml = renderToStaticMarkup(
      createElement(AppProvider, null, createElement(IslandMapV2, { defaultNavMode: 'cards' }))
    );
    expect(cardsHtml).toContain('data-testid="v2-landmark-cards-grid"');
    for (const lm of V2_ISLAND_LANDMARKS) {
      expect(cardsHtml).toContain(`data-testid="v2-card-enter-btn-${lm.id}"`);
      expect(cardsHtml).toContain(`data-testid="v2-card-voice-btn-${lm.id}"`);
      expect(cardsHtml).toContain(lm.pinyin);
    }
    expect(checkTextForViolations(cardsHtml)).toBeNull();

    const onSelectPlace = vi.fn();
    const view = renderScene(IslandMapV2, {
      defaultNavMode: 'map',
      onSelectPlace,
    });
    view.click(view.testId('v2-nav-mode-cards-btn'));
    expect(view.testId('v2-landmark-cards-grid')).toBeDefined();

    const voiceBtn = view.testId('v2-card-voice-btn-weather');
    (voiceBtn.props.onClick as (e: { stopPropagation: () => void }) => void)({
      stopPropagation: () => {},
    });
    expect(clickSpy).toHaveBeenCalled();
    expect(speakSpy).toHaveBeenCalled();

    view.click(view.testId('v2-card-enter-btn-weather'));
    expect(onSelectPlace).toHaveBeenCalledWith('weather');

    const bannerHtml = renderToStaticMarkup(createElement(AppProvider, null, createElement(CompanionBanner)));
    expect(bannerHtml).toContain('data-testid="companion-banner-pinyin"');
    expect(bannerHtml).toContain('qy-storybook-parchment');

    const calmCardHtml = renderToStaticMarkup(
      createElement(AlwaysReachableCalmCard, {
        onOpenCalm: () => {},
        onOpenBreaker: () => {},
      })
    );
    expect(calmCardHtml).toContain('data-testid="always-calm-pinyin"');
    expect(calmCardHtml).toContain('min-h-[56px]');
  });

  it('4. LivingStorybookStageOverlay 14 个主题道具与 9 大 StoryIllustrations 2.5D 插画挂载', () => {
    const speakSpy = vi.spyOn(speechNarrator, 'speak').mockImplementation(() => {});
    const onPropTriggered = vi.fn();

    for (const theme of Object.keys(SCENE_AMBIENT_PROPS) as StorybookSceneTheme[]) {
      const html = renderToStaticMarkup(
        createElement(LivingStorybookStageOverlay, { theme, compact: true })
      );
      expect(html.length).toBeGreaterThan(0);
    }

    const view = renderScene(LivingStorybookStageOverlay, {
      theme: 'island_panoramic',
      onPropTriggered,
    });
    const firstProp = SCENE_AMBIENT_PROPS.island_panoramic[0];
    const propBtn = view.all((n) => n.type === 'button')[0];
    expect(propBtn).toBeDefined();
    (propBtn.props.onClick as (e: { stopPropagation: () => void }) => void)({
      stopPropagation: () => {},
    });
    expect(onPropTriggered).toHaveBeenCalledWith(firstProp);
    expect(speakSpy).toHaveBeenCalled();

    const illustrationsHtml = [
      renderToStaticMarkup(createElement(IslandPanoramaIllustration)),
      renderToStaticMarkup(createElement(OwlCompanionIllustration)),
      renderToStaticMarkup(createElement(CupScaleInteractiveIllustration)),
      renderToStaticMarkup(createElement(RainWeatherIllustration)),
      renderToStaticMarkup(createElement(LocationBadgeIllustration, { type: 'weather' })),
      renderToStaticMarkup(createElement(CourageShieldIllustration)),
      renderToStaticMarkup(createElement(StarlightPuzzleIllustration)),
      renderToStaticMarkup(createElement(TwoHomesBridgeCardIllustration)),
      renderToStaticMarkup(createElement(WeatherSunCloudIllustration)),
      renderToStaticMarkup(createElement(DetectiveMagnifierIllustration)),
    ].join('\n');

    expect(illustrationsHtml).toContain('/visual-v2/scene-stage/island_map_desktop_16_9.webp');
    expect(illustrationsHtml).toContain('/visual-v2/scene-stage/scene_four_companions.webp');
    expect(illustrationsHtml).toContain('/visual-v2/scene-stage/scene_story_grove.webp');
    expect(illustrationsHtml).toContain('/visual-v2/scene-stage/scene_courage_house.webp');
    expect(illustrationsHtml).toContain('/visual-v2/scene-stage/scene_starlight_cabin.webp');
    expect(illustrationsHtml).toContain('/visual-v2/scene-stage/scene_two_homes_bridge.webp');
    expect(illustrationsHtml).toContain('/visual-v2/scene-stage/scene_weather_station.webp');
    expect(illustrationsHtml).toContain('/visual-v2/scene-stage/scene_thought_detective.webp');
  });

  it('5. 4 大互动小游戏默认开放 2.5D 舞台与拼音，且支持家长隐藏后显示温柔回退卡', () => {
    const openCrayon = renderToStaticMarkup(
      createElement(AppProvider, null, createElement(CrayonDetectiveGame, { onExit: () => {} }))
    );
    expect(openCrayon).toContain('v2-game-stage-crayon-detective');
    expect(openCrayon).toContain(MINI_GAME_PINYIN_LEXICON.game_crayon_detective.pinyin);

    const openBoat = renderToStaticMarkup(
      createElement(ToyBoatNegotiationGame, { onExit: () => {} })
    );
    expect(openBoat).toContain('v2-game-stage-toy-boat');

    const openFriend = renderToStaticMarkup(
      createElement(AppProvider, null, createElement(FriendAsksHomeGame, { onExit: () => {} }))
    );
    expect(openFriend).toContain('v2-game-stage-friend-asks');

    const openTransfer = renderToStaticMarkup(
      createElement(TransferScenariosModal, { isOpen: true, onClose: () => {} })
    );
    expect(openTransfer).toContain('v2-game-stage-transfer-lab');
    expect(openTransfer).not.toContain('这个小情境正在做最后准备');

    ContentAuditRegistry.hideContent('game_crayon_detective');
    const hiddenCrayon = renderToStaticMarkup(
      createElement(AppProvider, null, createElement(CrayonDetectiveGame, { onExit: () => {} }))
    );
    expect(hiddenCrayon).toContain('audit-gate-blocked');
    expect(hiddenCrayon).not.toContain('v2-game-stage-crayon-detective');

    ContentAuditRegistry.resetToDefault();
  });
});
