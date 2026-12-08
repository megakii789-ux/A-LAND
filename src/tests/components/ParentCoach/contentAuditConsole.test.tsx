import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ContentAuditConsole } from '../../../components/ParentCoach/ContentAuditConsole';
import { ContentAuditRegistry } from '../../../domain/cognitive/ContentAuditRegistry';

describe('ContentAuditConsole (家长端内容开放管理)', () => {
  let storage: Storage;

  beforeEach(() => {
    const values = new Map<string, string>();
    storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => { values.set(key, value); },
      removeItem: (key) => { values.delete(key); },
      clear: () => values.clear(),
      key: (index) => [...values.keys()][index] ?? null,
      get length() { return values.size; },
    };
    vi.stubGlobal('localStorage', storage);
    ContentAuditRegistry.resetToDefault();
  });

  afterEach(() => {
    ContentAuditRegistry.resetToDefault();
    vi.unstubAllGlobals();
  });

  it('静态渲染：默认展示 16 项成长内容全部对孩子开放', () => {
    const html = renderToStaticMarkup(createElement(ContentAuditConsole));

    expect(html).toContain('内容开放管理');
    expect(html).toContain('16 项');
    expect(html).toContain('已对孩子开放');
    expect(html).toContain('0 项');
    expect(html).toContain('data-testid="audit-card-cup-size"');
    expect(html).toContain('data-testid="audit-card-game_toy_boat"');
    expect(html).toContain('data-testid="audit-card-game_crayon_detective"');
    expect(html).toContain('data-testid="audit-card-SCENE_B_PEER_BULLYING_FAMILY_V1"');
    expect(html).toContain('data-testid="reset-audit-defaults-btn"');
    expect(html).toContain('已开放');
    expect(html).not.toMatch(/text-\[(?:9|10|11)px\]/);
  });

  it('支持家长 1 键暂时隐藏某项内容并在儿童端关闭、再 1 键重新开放或恢复默认', () => {
    expect(ContentAuditRegistry.canRenderContent('game_toy_boat')).toBe(true);

    expect(ContentAuditRegistry.hideContent('game_toy_boat')).toBe(true);
    expect(ContentAuditRegistry.canRenderContent('game_toy_boat')).toBe(false);

    let html = renderToStaticMarkup(createElement(ContentAuditConsole));
    expect(html).toContain('已暂时隐藏');
    expect(html).toContain('15 项');
    expect(html).toContain('1 项');
    expect(html).toContain('data-testid="audit-toggle-btn-game_toy_boat"');
    expect(html).toContain('立即开放');

    expect(ContentAuditRegistry.openContent('game_toy_boat')).toBe(true);
    expect(ContentAuditRegistry.canRenderContent('game_toy_boat')).toBe(true);

    html = renderToStaticMarkup(createElement(ContentAuditConsole));
    expect(html).toContain('16 项');
    expect(html).not.toContain('立即开放');
  });
});
