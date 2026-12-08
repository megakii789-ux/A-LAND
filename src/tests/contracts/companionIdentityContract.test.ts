import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import {
  COMPANION_SPECIES_MAP,
  COMPANION_DISPLAY_NAMES,
  COMPANION_AURA_CLASS_MAP,
} from '../../domain/companions/CompanionIdentity';
import { CompanionAvatarSvg, CompanionCharacterSvg } from '../../components/ChildIsland/CompanionIcons';
import { CompanionActorV2 } from '../../visual-v2/CompanionActorV2';
import { companionPortraitUrl, companionAvatarUrl } from '../../visual-v2/AlandVisualAssets';

const ALL_IDS = [
  'guoguo_squirrel',
  'beibei_otter',
  'tiantian_raccoon',
  'qiqi_deer',
] as const;

describe('Wave 11 Companion Identity & Picture-Book Species Contract', () => {
  it('1. 统一定义四伙伴准确物种、名字与矿物光环映射（严禁物种错位与禁词）', () => {
    expect(COMPANION_SPECIES_MAP.guoguo_squirrel).toBe('小松鼠');
    expect(COMPANION_SPECIES_MAP.beibei_otter).toBe('小海獭');
    expect(COMPANION_SPECIES_MAP.tiantian_raccoon).toBe('小浣熊');
    expect(COMPANION_SPECIES_MAP.qiqi_deer).toBe('小梅花鹿');

    expect(COMPANION_DISPLAY_NAMES).toEqual({
      guoguo_squirrel: '小松鼠果果',
      beibei_otter: '小海獭贝贝',
      tiantian_raccoon: '小浣熊天天',
      qiqi_deer: '小鹿奇奇',
    });

    for (const id of ALL_IDS) {
      expect(COMPANION_AURA_CLASS_MAP[id]).toContain('qy-aura-');
      expect(companionPortraitUrl(id)).toBe(`/visual-v2/storybook-v3/companions/${id}.webp`);
      expect(companionAvatarUrl(id)).toBe(`/visual-v2/storybook-v3/companions/avatar_${id}.webp`);
    }
  });

  it('2. CompanionAvatarSvg / CompanionCharacterSvg / CompanionActorV2 100% 指向 storybook-v3 且零错字', () => {
    for (const id of ALL_IDS) {
      const species = COMPANION_SPECIES_MAP[id];
      const avatarHtml = renderToStaticMarkup(React.createElement(CompanionAvatarSvg, { companionId: id }));
      const charHtml = renderToStaticMarkup(React.createElement(CompanionCharacterSvg, { companionId: id }));
      const actorHtml = renderToStaticMarkup(React.createElement(CompanionActorV2, { companionId: id, displayOnly: true }));

      expect(avatarHtml).toContain(`/visual-v2/storybook-v3/companions/avatar_${id}.webp`);
      expect(avatarHtml).toContain(COMPANION_DISPLAY_NAMES[id]);
      expect(avatarHtml).not.toContain('甜甜');
      expect(avatarHtml).not.toContain('小水獭');

      expect(charHtml).toContain(`/visual-v2/storybook-v3/companions/${id}.webp`);
      expect(charHtml).toContain(`data-companion-species="${id.split('_')[0]}"`);
      expect(charHtml).not.toContain('甜甜');
      expect(charHtml).not.toContain('小水獭');

      expect(actorHtml).toContain(`/visual-v2/storybook-v3/companions/${id}.webp`);
      expect(actorHtml).not.toContain('甜甜');
      expect(actorHtml).not.toContain('小水獭');
    }
  });

  it('3. 核心视觉与角色组件源码零 “甜甜” 或 “小水獭” 回归', () => {
    const root = process.cwd();
    const guardFiles = [
      'src/domain/companions/CompanionIdentity.ts',
      'src/components/ChildIsland/CompanionIcons.tsx',
      'src/visual-v2/AlandVisualAssets.tsx',
      'src/visual-v2/CompanionActorV2.tsx',
      'src/visual-v2/batch01/CalmCornerSceneArtV2.tsx',
    ];
    for (const rel of guardFiles) {
      const text = fs.readFileSync(path.join(root, rel), 'utf8');
      expect(text, `${rel} 不得出现错字“甜甜”`).not.toContain('甜甜');
      expect(text, `${rel} 不得出现禁词“小水獭”`).not.toContain('小水獭');
    }
  });
});
