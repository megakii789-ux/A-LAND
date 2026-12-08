/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

export interface DeveloperDebugDrawerProps {
  isOpenByDefault?: boolean;
}

interface VersionMetadata {
  gitCommitSha?: string;
  gitCommitShortSha?: string;
  builtAt?: string;
  buildTimeUtc?: string;
  releaseState?: string;
}

export const DeveloperDebugDrawer: React.FC<DeveloperDebugDrawerProps> = ({
  isOpenByDefault = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(isOpenByDefault);
  const [versionInfo, setVersionInfo] = useState<VersionMetadata | null>(null);

  useEffect(() => {
    // Fetch version metadata
    fetch('/version.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setVersionInfo(data))
      .catch(() => {
        // Silently fallback in test / offline environments
        setVersionInfo({
          gitCommitShortSha: 'local-dev',
          builtAt: new Date().toISOString(),
          releaseState: 'DEVELOPMENT',
        });
      });

    // Keyboard shortcut: Ctrl + Shift + Q
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'Q' || e.key === 'q')) {
        e.preventDefault();
        setIsExpanded((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (typeof document === 'undefined') {
    return null;
  }

  const drawerContent = (
    <div
      data-testid="developer-debug-root"
      style={{
        position: 'fixed',
        bottom: '16px',
        right: '16px',
        zIndex: 9999,
        fontFamily: 'monospace',
      }}
    >
      {!isExpanded ? (
        <button
          type="button"
          data-testid="qa-drawer-toggle-badge"
          onClick={() => setIsExpanded(true)}
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '28px',
            backgroundColor: 'rgba(30, 41, 59, 0.85)',
            color: '#94a3b8',
            border: '2px solid rgba(148, 163, 184, 0.4)',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontSize: '18px',
            userSelect: 'none',
          }}
          aria-label="调试工具"
          title="调试信息 (Ctrl+Shift+Q)"
        >
          {/* 纯净圆点占位，防止旁观儿童看到工程英文 */}
          <span aria-hidden="true">· ·</span>
        </button>
      ) : (
        <div
          data-testid="qa-drawer-expanded"
          style={{
            width: '340px',
            maxHeight: '480px',
            overflowY: 'auto',
            backgroundColor: '#0f172a',
            color: '#e2e8f0',
            border: '1px solid #334155',
            borderRadius: '12px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
            padding: '16px',
            fontSize: '12px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid #334155',
              paddingBottom: '8px',
              marginBottom: '12px',
            }}
          >
            <span style={{ fontWeight: 'bold', color: '#38bdf8' }}>
              🛠️ QA / Runtime Inspector
            </span>
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                fontSize: '14px',
              }}
              aria-label="关闭抽屉"
            >
              ✕
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div>
              <span style={{ color: '#94a3b8' }}>Mode: </span>
              <span style={{ color: '#4ade80' }}>QA Overlay Active (?qa=1)</span>
            </div>
            <div>
              <span style={{ color: '#94a3b8' }}>Commit: </span>
              <span>{versionInfo?.gitCommitShortSha || versionInfo?.gitCommitSha?.slice(0, 7) || 'N/A'}</span>
            </div>
            <div>
              <span style={{ color: '#94a3b8' }}>Built: </span>
              <span>{versionInfo?.builtAt || versionInfo?.buildTimeUtc || 'dev-runtime'}</span>
            </div>
            <div>
              <span style={{ color: '#94a3b8' }}>Release State: </span>
              <span style={{ color: '#facc15' }}>{versionInfo?.releaseState || 'PRODUCTION_V2_UNIFIED'}</span>
            </div>
            <div style={{ marginTop: '8px', borderTop: '1px solid #334155', paddingTop: '8px' }}>
              <span style={{ color: '#94a3b8' }}>Shortcuts: </span>
              <span>Ctrl + Shift + Q to toggle</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(drawerContent, document.body);
};
