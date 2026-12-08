/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { IslandHome } from './components/ChildIsland/IslandHome';

const ParentDashboard = React.lazy(() =>
  import('./components/ParentCoach/ParentDashboard').then((module) => ({
    default: module.ParentDashboard,
  }))
);

const DeveloperDebugDrawer = React.lazy(() =>
  import('./components/debug/DeveloperDebugDrawer').then((module) => ({
    default: module.DeveloperDebugDrawer,
  }))
);

const MainAppContent: React.FC = () => {
  const { currentView } = useApp();
  const [isQaOverlay, setIsQaOverlay] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isLegacyV2Route = window.location.pathname === '/visual-v2-review';
    const params = new URLSearchParams(window.location.search);
    return isLegacyV2Route || params.get('qa') === '1';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Handle legacy route redirect to /?qa=1 per ADR-009 Decision A
    if (window.location.pathname === '/visual-v2-review') {
      window.history.replaceState({}, '', '/?qa=1');
      setIsQaOverlay(true);
    }
  }, []);

  return (
    <div className="min-h-screen flex flex-col font-sans antialiased text-[#2A2622] select-none qy-paper-cream">
      <Navbar />
      <main className="flex-1">
        {currentView === 'child' ? (
          <IslandHome isQaOverlay={isQaOverlay} />
        ) : (
          <React.Suspense
            fallback={<div className="min-h-[120px] qy-paper-cream" aria-busy="true" />}
          >
            <ParentDashboard />
          </React.Suspense>
        )}
      </main>
      {/* 开发者调试浮层：仅在 ?qa=1 时挂载，Portal 至 body，完全脱离儿童 DOM */}
      {isQaOverlay ? (
        <React.Suspense fallback={null}>
          <DeveloperDebugDrawer />
        </React.Suspense>
      ) : null}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}
