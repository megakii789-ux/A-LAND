/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  FORBIDDEN_ENGINEERING_TERMS,
  FORBIDDEN_ENGINEERING_PATTERNS,
} from './forbiddenEngineeringTerms';

export class ChildPureViewViolation extends Error {
  constructor(
    public readonly term: string,
    public readonly domPath: string,
    public readonly sourceText: string,
  ) {
    super(
      `ChildPureViewViolation: Forbidden engineering term "${term}" detected at path "${domPath}". Source text: "${sourceText}". Child view must remain pure.`,
    );
    this.name = 'ChildPureViewViolation';
  }
}

export function checkTextForViolations(text: string): string | null {
  if (!text || typeof text !== 'string') return null;

  // Check literal terms
  for (const term of FORBIDDEN_ENGINEERING_TERMS) {
    if (text.includes(term)) {
      return term;
    }
  }

  // Check regex patterns
  for (const pattern of FORBIDDEN_ENGINEERING_PATTERNS) {
    const match = text.match(pattern);
    if (match) {
      return match[0];
    }
  }

  return null;
}

/**
 * 通用扫描函数：支持标准 DOM Element、测试渲染虚拟节点、字符串或对象树
 */
export function assertChildPureView(root: any, path: string = 'root'): void {
  if (!root) return;

  // 1. 如果是纯文本
  if (typeof root === 'string') {
    const violation = checkTextForViolations(root);
    if (violation) {
      throw new ChildPureViewViolation(violation, path, root);
    }
    return;
  }

  // 2. 如果是标准 DOM Element (浏览器/JSDOM 环境)
  if (typeof Node !== 'undefined' && root instanceof Node) {
    if (root.nodeType === Node.TEXT_NODE) {
      const text = root.textContent?.trim();
      if (text) {
        const violation = checkTextForViolations(text);
        if (violation) {
          throw new ChildPureViewViolation(violation, path, text);
        }
      }
      return;
    }

    if (root.nodeType === Node.ELEMENT_NODE) {
      const el = root as Element;
      const checkedAttributes = [
        'aria-label',
        'aria-describedby',
        'aria-valuetext',
        'title',
        'placeholder',
      ];
      for (const attr of checkedAttributes) {
        const val = el.getAttribute(attr);
        if (val) {
          const violation = checkTextForViolations(val);
          if (violation) {
            throw new ChildPureViewViolation(violation, `${path}[@${attr}]`, val);
          }
        }
      }

      // 递归子节点
      const children = Array.from(el.childNodes);
      for (let i = 0; i < children.length; i++) {
        assertChildPureView(children[i], `${path} > ${children[i].nodeName.toLowerCase()}[${i}]`);
      }
    }
    return;
  }

  // 3. 如果是轻量对象/虚拟节点（测试环境或 React 元素属性）
  if (typeof root === 'object') {
    // 检查属性中的文本
    if (root.props) {
      for (const [key, val] of Object.entries(root.props)) {
        if (typeof val === 'string' && (key.startsWith('aria-') || key === 'title' || key === 'placeholder')) {
          const violation = checkTextForViolations(val);
          if (violation) {
            throw new ChildPureViewViolation(violation, `${path}[@${key}]`, val);
          }
        }
      }
      if (root.props.children) {
        assertChildPureView(root.props.children, `${path} > children`);
      }
    }

    if (Array.isArray(root)) {
      root.forEach((item, idx) => {
        assertChildPureView(item, `${path}[${idx}]`);
      });
      return;
    }

    if (root.textContent && typeof root.textContent === 'string') {
      const violation = checkTextForViolations(root.textContent);
      if (violation) {
        throw new ChildPureViewViolation(violation, path, root.textContent);
      }
    }

    if (root.children && Array.isArray(root.children)) {
      root.children.forEach((c: any, i: number) => {
        assertChildPureView(c, `${path}[${i}]`);
      });
    }
  }
}
