import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_PERSONALIZATION_PROFILE,
} from '../domain/personalization/constants';
import {
  COMPANION_TO_VOICE_PROFILE,
  VOICE_PROFILES,
  speechNarrator,
  type VoiceProfileType,
} from '../utils/speech';

const ROOT = process.cwd();

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

const WAVE18_WP0_CHILD_FILES = [
  'src/visual-v2/IslandMapV2.tsx',
  'src/visual-v2/LivingStorybookStageOverlay.tsx',
  'src/components/common/StorybookStageShell.tsx',
  'src/components/InteractiveGames/StorybookPresentation.tsx',
];

const WAVE18_DEV_OVERLAY_FILES = [
  'src/visual-v2/story-cup-pilot/StoryCupSceneArtV2.tsx',
];

const WAVE18_WPA_FILES = [
  'src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx',
  'src/components/ChildIsland/StoryGrove/StoryIllustrations.tsx',
  'src/data/mockData.ts',
];

const WAVE18_WPB_FILES = [
  'src/components/Navbar.tsx',
  'src/components/ChildIsland/Personalization/PersonalizationSettingsModal.tsx',
  'src/components/ChildIsland/IslandHome.tsx',
  'src/components/ChildIsland/AlwaysReachableCalmCard.tsx',
  'src/components/ChildIsland/CalmSpace.tsx',
  'src/visual-v2/batch01/WeatherStationSceneArtV2.tsx',
  'src/components/ChildIsland/WeatherStationModal.tsx',
  'src/components/ChildIsland/StarlightCabin/StarlightCabinModal.tsx',
  'src/components/ChildIsland/CourageHouse/CourageHouseModal.tsx',
  'src/components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal.tsx',
  'src/components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal.tsx',
  'src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx',
];

const WAVE18_WPC_FILES = [
  'src/components/InteractiveGames/InteractiveGamesHubModal.tsx',
  'src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx',
  'src/components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame.tsx',
  'src/components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame.tsx',
  'src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx',
];

const WAVE19_PARENT_GATE_FILES = [
  'src/components/ParentGateModal.tsx',
  'src/domain/privacy/parentAccess.ts',
];

describe('Wave 18 · 语音角色一致性、UI布局深度校准与绘本体验回归契约', () => {
  beforeEach(() => {
    speechNarrator.syncWithCompanion('guoguo_squirrel', { restartActiveSpeech: false });
    if (speechNarrator.isAuditionPreviewActive()) {
      speechNarrator.endAuditionPreview();
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (speechNarrator.isAuditionPreviewActive()) {
      speechNarrator.endAuditionPreview();
    }
    speechNarrator.syncWithCompanion('guoguo_squirrel', { restartActiveSpeech: false });
  });

  it('D1. 初始伙伴 guoguo_squirrel 与 playful-buddy / zh-CN-XiaoyiNeural 锁定，单句角色切声与试听退出零污染', () => {
    expect(DEFAULT_PERSONALIZATION_PROFILE.companionId).toBe('guoguo_squirrel');
    expect(COMPANION_TO_VOICE_PROFILE.guoguo_squirrel).toBe('playful-buddy');
    expect(VOICE_PROFILES['playful-buddy'].neuralVoiceId).toBe('zh-CN-XiaoyiNeural');
    expect(speechNarrator.getCommittedCompanionId()).toBe('guoguo_squirrel');
    expect(speechNarrator.getCommittedProfile()).toBe('playful-buddy');

    // 单句 speakerId / profileOverride 调用不得覆盖持久化伙伴角色
    speechNarrator.setVoiceEnabled(false);
    speechNarrator.speak('我们轮流玩小木船吧。', undefined, undefined, {
      speakerId: 'beibei_otter',
    });
    expect(speechNarrator.getCommittedCompanionId()).toBe('guoguo_squirrel');
    expect(speechNarrator.getCommittedProfile()).toBe('playful-buddy');

    speechNarrator.speak('先看事实，再做判断。', undefined, undefined, {
      profileOverride: 'gentle-guide',
    });
    expect(speechNarrator.getCommittedCompanionId()).toBe('guoguo_squirrel');
    expect(speechNarrator.getCommittedProfile()).toBe('playful-buddy');

    // 空闲态退出试听仍自增 playbackSessionId，彻底撤销临时试听状态
    speechNarrator.startAuditionPreview('warm-sister');
    expect(speechNarrator.isAuditionPreviewActive()).toBe(true);
    const beforeEndSessionId = speechNarrator.getNarrationSession().playbackSessionId;
    speechNarrator.endAuditionPreview();
    const afterEndSession = speechNarrator.getNarrationSession();
    expect(speechNarrator.isAuditionPreviewActive()).toBe(false);
    expect(afterEndSession.playbackSessionId).toBeGreaterThan(beforeEndSessionId);
    expect(afterEndSession.companionId).toBe('guoguo_squirrel');
    expect(speechNarrator.getCommittedProfile()).toBe('playful-buddy');
  });

  it('D1. 4 角色全量 prebaked MP3 清单与星光木屋固定语音契约', () => {
    const registrySrc = readRel('src/domain/voice/voiceLineRegistry.ts');
    expect(registrySrc).not.toMatch(/伴伴|小狐狸果果|小熊贝贝/);

    const manifestPath = path.join(ROOT, 'public/audio/tts/manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      totalClips: number;
      items: Record<string, { profileId?: VoiceProfileType; audioUrl?: string }>;
    };
    expect(manifest.totalClips).toBeGreaterThanOrEqual(4300);

    const profileCounts: Record<VoiceProfileType, number> = {
      'playful-buddy': 0,
      'warm-sister': 0,
      'gentle-guide': 0,
      'starlight-companion': 0,
    };
    for (const entry of Object.values(manifest.items)) {
      if (entry.profileId && entry.profileId in profileCounts) {
        profileCounts[entry.profileId] += 1;
      }
      if (entry.audioUrl) {
        const diskFile = path.join(ROOT, 'public', entry.audioUrl.replace(/^\/+/, ''));
        expect(fs.existsSync(diskFile), `Missing MP3 ${entry.audioUrl}`).toBe(true);
      }
    }
    for (const [profile, count] of Object.entries(profileCounts)) {
      expect(count, `Profile ${profile} clip count`).toBeGreaterThanOrEqual(1050);
    }

    const starlightSrc = readRel(
      'src/components/ChildIsland/StarlightCabin/StarlightCabinModal.tsx'
    );
    expect(starlightSrc).toContain('已记下你的小强项。');
    expect(starlightSrc).not.toMatch(/speechNarrator\.speak\(\s*`已记下新强项/);
  });

  it('D2. Wave 18 改造源码零禁用 Hook、零 <12px 小字、零亮白旧色与零压扁定宽 SVG 文本', () => {
    const disallowedHooks =
      /\b(useCallback|useMemo|useId|useLayoutEffect|useReducer|useSyncExternalStore|useTransition|useDeferredValue)\b/;
    const tinyText = /text-\[(?:8|9|10|11)px\]/;
    const legacyBg =
      /bg-(white|indigo-\d+|amber-\d+|teal-\d+|yellow-\d+|pink-\d+|rose-\d+|emerald-\d+|sky-\d+|slate-\d+)/;
    const wrongNames = /小狐狸果果|小熊贝贝|伴伴/;

    for (const rel of [
      ...WAVE18_WP0_CHILD_FILES,
      ...WAVE18_DEV_OVERLAY_FILES,
      ...WAVE18_WPA_FILES,
      ...WAVE18_WPB_FILES,
      ...WAVE18_WPC_FILES,
    ]) {
      const src = readRel(rel);
      expect(src, `${rel} disallowedHooks`).not.toMatch(disallowedHooks);
      expect(src, `${rel} tinyText`).not.toMatch(tinyText);
      expect(src, `${rel} wrongNames`).not.toMatch(wrongNames);
      expect(src, `${rel} squashed textLength`).not.toMatch(/textLength="(112|384)"/);
    }
    for (const rel of [
      ...WAVE18_WP0_CHILD_FILES,
      ...WAVE18_WPA_FILES,
      ...WAVE18_WPB_FILES,
      ...WAVE18_WPC_FILES,
    ]) {
      const src = readRel(rel);
      expect(src, `${rel} legacyBg`).not.toMatch(legacyBg);
    }

    const parentGateModalSrc = readRel('src/components/ParentGateModal.tsx');
    expect(parentGateModalSrc).not.toMatch(disallowedHooks);
    expect(parentGateModalSrc).not.toMatch(tinyText);
    expect(parentGateModalSrc).not.toMatch(legacyBg);
    expect(parentGateModalSrc).not.toMatch(/\bSEC-06\b/);
    expect(parentGateModalSrc).not.toMatch(/\bautoFocus\b/);

    for (const rel of WAVE19_PARENT_GATE_FILES) {
      expect(readRel(rel)).not.toMatch(wrongNames);
    }

    const storyGroveSrc = readRel('src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx');
    const storyIllusSrc = readRel('src/components/ChildIsland/StoryGrove/StoryIllustrations.tsx');
    expect(storyGroveSrc).not.toMatch(/<text\b/);
    expect(storyIllusSrc).not.toMatch(/<text\b/);
    const overlays = storyIllusSrc.match(/<LivingStorybookStageOverlay[^>]*>/g) ?? [];
    expect(overlays.length).toBeGreaterThanOrEqual(8);
    for (const tag of overlays) {
      expect(tag).toContain('mode="ambient-only"');
    }
  });

  it('D3. 12 张 storybook-v5 道具在盘就绪、零工程黑话、零空卡片与地标权威名称统一', () => {
    const expectedV5Props = [
      'breaker_amber_crystal_stones.webp',
      'courage_three_floor_house.webp',
      'detective_garden_rings_mat.webp',
      'game_wooden_sailboat_and_bell.webp',
      'starlight_terrarium_jar_blooms.webp',
      'story_camp_flashlight_pinecone.webp',
      'story_cozy_blanket_tent_chime.webp',
      'story_jam_toast_and_cushion.webp',
      'story_red_wooden_train_set.webp',
      'story_safety_shield_hearth.webp',
      'story_sprouts_and_paper_kite.webp',
      'weather_body_map_plush_doll.webp',
    ];
    for (const name of expectedV5Props) {
      const fullPath = path.join(ROOT, 'public/visual-v2/storybook-v5/props', name);
      expect(fs.existsSync(fullPath), `Missing v5 WebP ${name}`).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(5_000);
    }

    const leakedJargon = /结构同构|人工审核|无提示检验|\(分\)|\(通\)|\(择\)|（分）|（通）|（择）/;
    for (const rel of [
      ...WAVE18_WP0_CHILD_FILES,
      ...WAVE18_DEV_OVERLAY_FILES,
      ...WAVE18_WPA_FILES,
      ...WAVE18_WPB_FILES,
      ...WAVE18_WPC_FILES,
    ]) {
      const srcWithoutComments = readRel(rel)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      expect(srcWithoutComments, `${rel} leakedJargon`).not.toMatch(leakedJargon);
    }

    for (const rel of WAVE18_WPC_FILES) {
      const src = readRel(rel);
      expect(src, `${rel} empty companion note`).not.toMatch(/<StorybookCompanionNote\s*\/>/);
    }

    expect(readRel('src/components/ChildIsland/CalmSpace.tsx')).toContain(
      'aria-label="绿草平静角"'
    );
    expect(
      readRel('src/components/ChildIsland/StarlightCabin/StarlightCabinModal.tsx')
    ).toContain('aria-label="星光木屋"');
    expect(
      readRel('src/components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal.tsx')
    ).toContain('aria-label="念头侦探社"');
    expect(
      readRel('src/components/ChildIsland/CourageHouse/CourageHouseModal.tsx')
    ).toContain('aria-label="勇气小屋"');
    expect(
      readRel('src/components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal.tsx')
    ).toContain('aria-label="大困难拆解台"');
    expect(
      readRel('src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx')
    ).toContain('aria-label="双向小桥"');
  });

  it('D4. T-065 自审缺陷全闭合（禁词零误用、朋友来做客分幕/分节点语音对齐、小船第4关条件分支、嵌套Escape防死锁与双关、横屏短高与去纯白）', () => {
    const mockDataSrc = readRel('src/data/mockData.ts');
    const rainPlaySlice = mockDataSrc.slice(
      mockDataSrc.indexOf("id: 'rain-play'"),
      mockDataSrc.indexOf("id: 'toy-share'")
    );
    expect(rainPlaySlice).toContain('小海獭贝贝');
    expect(rainPlaySlice).not.toContain('小水獭');

    const friendLogicSrc = readRel('src/domain/games/friendAsksHomeLogic.ts');
    expect(friendLogicSrc).not.toContain('朵朵笑着和拉了拉勾');
    expect(friendLogicSrc).not.toContain('果果伙伴的温暖提醒');
    for (const id of [
      'scenario_probing_classmate_drawing',
      'scenario_misunderstanding_peer_playground',
      'scenario_bullying_crowd_corridor',
      'scenario_listening_friend_bench',
    ]) {
      const start = friendLogicSrc.indexOf(`id: '${id}'`);
      const slice = friendLogicSrc.slice(start, start + 650);
      expect(start, `${id} definition missing`).toBeGreaterThanOrEqual(0);
      expect(slice, `${id} openingSpokenText`).toContain('openingSpokenText:');
    }
    const scenario6Matches = friendLogicSrc.match(/nodeSpokenText:\s*SCENARIO_6_WARM_REPLY_SPOKEN/g) ?? [];
    expect(scenario6Matches.length).toBe(1);

    const boatSrc = readRel('src/components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame.tsx');
    expect(boatSrc).not.toMatch(/activeTaskId\s*===\s*'task_rain_canal_sluice_coop'\s*\?\s*SLUICE_COOP_SUCCESS_SPOKEN/);

    const deckSrc = readRel('src/components/common/StorybookPageDeck.tsx');
    expect(deckSrc).toContain('activeEscapeClosers');
    expect(deckSrc).toContain('stopImmediatePropagation');
    expect(readRel('src/components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame.tsx')).toContain('useModalReliability');
    expect(readRel('src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx')).toContain('suppressEscapeWhenNestedOpen: isSynthesisOpen || isEmbeddedTransferOpen');

    const indexCss = readRel('src/index.css');
    expect(indexCss).toContain('.qy-landscape-scroll-modal');
    expect(indexCss).toContain('@media (max-height: 520px)');
    expect(readRel('src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx')).toContain('overflow-y-auto');
    expect(readRel('src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx')).not.toContain('bg-[#FFFFFF]');
  });
});
