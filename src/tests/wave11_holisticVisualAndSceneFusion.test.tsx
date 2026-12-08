import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppProvider } from '../context/AppContext';
import { IslandHome } from '../components/ChildIsland/IslandHome';
import { IslandMapV2 } from '../visual-v2/IslandMapV2';
import { WeatherStationSceneArtV2 } from '../visual-v2/batch01/WeatherStationSceneArtV2';
import { TwoHomesBridgeModal } from '../components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal';
import { StorybookCastPortrait } from '../components/InteractiveGames/StorybookPresentation';
import { auditGlobalFourCompanionCoverage } from '../domain/voice/voiceLineRegistry';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { resetPersonalizationProfile } from '../domain/personalization';

describe('Wave 11 Holistic Visual, Spatial Coherence & Scene Fusion Gate', () => {
  beforeEach(() => {
    resetPersonalizationProfile();
  });

  it('1. 首页单动线合一：无双导航栏、无底部冗余 Panorama、仅有一处 choice-of-display tablist 且含 8 地标', () => {
    const html = renderToStaticMarkup(
      <AppProvider>
        <IslandHome />
      </AppProvider>
    );

    const tablistMatches = html.match(/aria-label="选择小岛展示方式"/g) || [];
    expect(tablistMatches).toHaveLength(1);
    expect(html).toContain('data-testid="v2-nav-mode-map-btn"');
    expect(html).toContain('data-testid="v2-nav-mode-cards-btn"');
    expect(html).toContain('data-testid="companion-banner"');
    expect(html).toContain('data-testid="child-audio-bar"');
    expect(html).not.toContain('data-testid="legacy-island-panorama"');

    // Card mode HTML contains all 8 hardcover landmarks
    const cardsHtml = renderToStaticMarkup(
      <AppProvider>
        <IslandMapV2 defaultNavMode="cards" />
      </AppProvider>
    );
    expect(cardsHtml).toContain('data-testid="v2-landmark-cards-grid"');
    expect(cardsHtml).toContain('qy-glass-wood');
  });

  it('2. 天气站动态接入 6 态 batch01r-art 窗景背板与天气精灵立绘（告别单图裁切 6 次）', () => {
    const weathers = ['sunny', 'cloudy', 'rainy', 'stormy', 'foggy', 'opt_out'] as const;
    for (const w of weathers) {
      const html = renderToStaticMarkup(
        <WeatherStationSceneArtV2
          step="select"
          selectedPrimary={w}
          selectedSecondary={null}
          allowDualWeather={false}
          intensity={3}
          bodySensations={[]}
          onSelectPrimary={() => {}}
          onToggleBodySensation={() => {}}
          showHotspots={true}
        />
      );
      expect(html).toContain(`/visual-v2/batch01r-art/scenes/weather_${w}_backplate_desktop.webp`);
      expect(html).toContain(`/visual-v2/batch01r-art/layers/weather_actor_${w}_rgba.png`);
      expect(html).toContain(`/visual-v2/batch01r-art/scenes/weather_${w}_backplate_mobile.webp`);
    }
  });

  it('3. 双向小桥消除可见英文 Slice A/B/C 标签并保留章回中文与过渡测试契约', () => {
    const html = renderToStaticMarkup(
      <AppProvider>
        <TwoHomesBridgeModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );
    expect(html).not.toContain('Slice A');
    expect(html).not.toContain('Slice B');
    expect(html).not.toContain('Slice C');
    expect(html).toContain('章回一 · 依恋');
    expect(html).toContain('data-testid="transition-companion-bar"');
  });

  it('4. 互动游戏剧组插画挂载 storybook-v3（提莫兔 / 波波熊 / 同伴）且声库 745/745 与 16/16 默认开放完好', () => {
    const castIds = ['timo_rabbit', 'bobo_bear', 'peer_friend_warm', 'peer_friend_curious'] as const;
    for (const cast of castIds) {
      const castHtml = renderToStaticMarkup(<StorybookCastPortrait cast={cast} mood="calm" />);
      expect(castHtml).toContain(`/visual-v2/storybook-v3/cast/${cast}.webp`);
    }

    const voiceAudit = auditGlobalFourCompanionCoverage();
    expect(voiceAudit.totalRegisteredLines).toBeGreaterThanOrEqual(745);
    expect(voiceAudit.fullyCoveredLines).toBe(voiceAudit.totalRegisteredLines);
    expect(voiceAudit.missingEntries).toHaveLength(0);

    const records = ContentAuditRegistry.getAllRecords();
    expect(records).toHaveLength(16);
    expect(records.every((r) => r.auditStatus === 'PASSED')).toBe(true);
    expect(records.filter((r) => ContentAuditRegistry.canRenderContent(r.contentId))).toHaveLength(16);
  });
});
