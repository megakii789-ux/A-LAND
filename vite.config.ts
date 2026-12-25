import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig} from 'vite';

const rootDir =
  typeof import.meta.dirname === 'string'
    ? import.meta.dirname
    : path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      modulePreload: {
        resolveDependencies: (_filename, deps) =>
          deps.filter((dep) => !dep.includes('tts-manifest') && !dep.includes('parent-coach')),
      },
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 60,
              },
              {
                name: 'tts-manifest',
                test: /[\\/]src[\\/]data[\\/]ttsManifest/,
                priority: 55,
              },
              {
                name: 'voice-registry',
                test: /[\\/]src[\\/]domain[\\/]voice[\\/]voiceLineRegistry/,
                priority: 50,
              },
              {
                name: 'lucide-react',
                test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
                priority: 45,
              },
              {
                name: 'shared-core',
                test: /[\\/]src[\\/](types\.ts|context|utils|domain[\\/]caregiver|domain[\\/]voice[\\/]ttsTypes|components[\\/](common|Privacy|ParentGateModal|ChildIsland[\\/]CompanionIcons))/,
                priority: 35,
              },
              {
                name: 'interactive-games',
                test: /[\\/]src[\\/](components[\\/]InteractiveGames|domain[\\/]games)[\\/]/,
                priority: 30,
              },
              {
                name: 'parent-coach',
                test: /[\\/]src[\\/](components[\\/]ParentCoach|services[\\/]weeklyReportService|data[\\/]parentMedalsData|domain[\\/]cognitive[\\/]contentPayloads)/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
  };
});
