/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  FORBIDDEN_ENGINEERING_TERMS,
  FORBIDDEN_ENGINEERING_PATTERNS,
} from '../../domain/childPureView/forbiddenEngineeringTerms';
import {
  assertChildPureView,
  checkTextForViolations,
  ChildPureViewViolation,
} from '../../domain/childPureView/assertChildPureView';

describe('ADR-009 契约测试：儿童纯净视图工程术语物理隔离 (Child Pure View Contract)', () => {
  it('标准 1：禁用词黑名单 V1 包含全部关键架构与工程术语', () => {
    expect(FORBIDDEN_ENGINEERING_TERMS).toContain('QA_HOLD');
    expect(FORBIDDEN_ENGINEERING_TERMS).toContain('PENDING_REVIEW');
    expect(FORBIDDEN_ENGINEERING_TERMS).toContain('Fail-Closed');
    expect(FORBIDDEN_ENGINEERING_TERMS).toContain('ROUTE_SPLIT_UNMERGED');
    expect(FORBIDDEN_ENGINEERING_TERMS).toContain('v2AssetManifest');
    expect(FORBIDDEN_ENGINEERING_TERMS).toContain('commitSha');
    expect(FORBIDDEN_ENGINEERING_TERMS).toContain('releaseState');
    expect(FORBIDDEN_ENGINEERING_TERMS).toContain('认知六层');
    expect(FORBIDDEN_ENGINEERING_TERMS).toContain('分通择');
    expect(FORBIDDEN_ENGINEERING_TERMS).toContain('控制点');
  });

  it('标准 2：checkTextForViolations 能准确拦截黑名单词并放行儿童正常文本', () => {
    // 正常儿童文本放行
    expect(checkTextForViolations('你想先去哪儿玩？')).toBeNull();
    expect(checkTextForViolations('今天也是安心探索的一天')).toBeNull();
    expect(checkTextForViolations('动动手就能玩，没有失败，也没有对错打分')).toBeNull();
    expect(checkTextForViolations('情绪天气站：看看今天心里是晴天、小雨还是起雾啦')).toBeNull();

    // 命中黑名单拦截
    expect(checkTextForViolations('当前状态：QA_HOLD')).toBe('QA_HOLD');
    expect(checkTextForViolations('等待 PENDING_REVIEW 审核')).toBe('PENDING_REVIEW');
    expect(checkTextForViolations('系统执行 Fail-Closed 策略')).toBe('Fail-Closed');
    expect(checkTextForViolations('当前构建: V0.1')).toBe('V0.1');
    expect(checkTextForViolations('version: V0.2')).toBe('V0.2');
    expect(checkTextForViolations('资产表: v2AssetManifest')).toBe('v2AssetManifest');
  });

  it('标准 3：assertChildPureView 在遇到违规术语时抛出 ChildPureViewViolation', () => {
    const cleanVirtualNode = {
      textContent: '欢迎来到晴雨小岛',
      children: [
        { textContent: '挑选今天的心情天气' },
        { textContent: '故事林的小动物正在等你' },
      ],
    };
    expect(() => assertChildPureView(cleanVirtualNode)).not.toThrow();

    const dirtyVirtualNode = {
      textContent: '欢迎来到晴雨小岛',
      children: [
        { textContent: '这是一个 QA_HOLD 阻断项' },
      ],
    };
    expect(() => assertChildPureView(dirtyVirtualNode)).toThrowError(ChildPureViewViolation);
    expect(() => assertChildPureView(dirtyVirtualNode)).toThrowError(/QA_HOLD/);
  });

  it('标准 4：源码级静态扫描，确保儿童生产组件无工程黑名单术语泄漏', () => {
    const srcDir = path.resolve(__dirname, '../../');
    const childIslandFiles = [
      path.join(srcDir, 'components/ChildIsland/IslandHome.tsx'),
      path.join(srcDir, 'components/ChildIsland/CompanionBanner.tsx'),
      path.join(srcDir, 'visual-v2/IslandMapV2.tsx'),
    ];

    for (const filePath of childIslandFiles) {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf-8');
        // 过滤掉注释与 import
        const lines = content.split('\n');
        lines.forEach((line, lineIdx) => {
          const trimmed = line.trim();
          // 跳过 import 与 单行注释
          if (trimmed.startsWith('import ') || trimmed.startsWith('//') || trimmed.startsWith('*')) {
            return;
          }
          // 对每一条黑名单关键字进行严格检查（除了在注释中的提及）
          for (const term of FORBIDDEN_ENGINEERING_TERMS) {
            if (line.includes(`"${term}"`) || line.includes(`'${term}'`) || line.includes(`>${term}<`)) {
              throw new Error(`Forbidden term "${term}" found at ${path.basename(filePath)}:${lineIdx + 1}: ${trimmed}`);
            }
          }
        });
      }
    }
  });

  it('标准 5：DeveloperDebugDrawer 默认折叠徽章文本仅为占位符号，无暴露词', () => {
    const drawerPath = path.resolve(__dirname, '../../components/debug/DeveloperDebugDrawer.tsx');
    expect(fs.existsSync(drawerPath)).toBe(true);
    const code = fs.readFileSync(drawerPath, 'utf-8');
    // 折叠按钮应使用非侵入式符号 · ·
    expect(code).toContain('· ·');
    // 折叠徽章的 aria-label 为通用中文
    expect(code).toContain('aria-label="调试工具"');
  });
});
