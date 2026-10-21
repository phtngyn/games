import path from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { PluginOption } from '@voidzero-dev/vite-plus-core'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, lazyPlugins } from 'vite-plus'

import { devLearning } from './src/server/dev-learning'

function appPlugins(): PluginOption[] {
  return [
    ...(process.env.ALCHEMY_CLOUDFLARE_VITE_INJECTED === '1' ? [] : [devLearning()]),
    ...react(),
    ...tailwindcss(),
    VitePWA({
      includeAssets: ['favicon.ico', 'favicon.svg'],
      manifest: {
        name: 'Games',
        short_name: 'Games',
        description: 'A growing collection of small, thoughtfully made games.',
        theme_color: '#fafafa',
        background_color: '#fafafa',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{css,html,ico,js,json,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ]
}

export default defineConfig({
  plugins: lazyPlugins(appPlugins),
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  check: {
    fmt: true,
    lint: true,
  },
  fmt: {
    ignorePatterns: ['coverage/**', 'dist/**'],
    printWidth: 100,
    semi: false,
    singleQuote: true,
    sortImports: true,
    sortPackageJson: true,
    sortTailwindcss: {
      stylesheet: './src/styles/index.css',
    },
  },
  lint: {
    categories: {
      correctness: 'error',
      perf: 'warn',
      suspicious: 'error',
    },
    env: {
      browser: true,
      builtin: true,
      node: true,
    },
    ignorePatterns: ['coverage/**', 'dist/**'],
    options: {
      denyWarnings: true,
      reportUnusedDisableDirectives: 'error',
      typeAware: true,
      typeCheck: true,
    },
    plugins: [
      'eslint',
      'import',
      'jsx-a11y',
      'oxc',
      'react',
      'react-perf',
      'typescript',
      'unicorn',
    ],
    rules: {
      eqeqeq: 'error',
      'import/no-cycle': 'error',
      'import/no-unassigned-import': ['error', { allow: ['**/*.css'] }],
      'no-console': ['warn', { allow: ['error', 'warn'] }],
      'react/exhaustive-deps': 'error',
      // Keep compiler migration separate: this app does not use React Compiler.
      // Vite+ 1 enables these compiler-only diagnostics through correctness.
      'react/purity': 'off',
      'react/refs': 'off',
      'react/set-state-in-effect': 'off',
      // Existing exhaustive-deps also covers effects with intentional ref triggers.
      'react/exhaustive-effect-dependencies': 'off',
      'react/jsx-key': 'error',
      'react/no-array-index-key': 'warn',
      'react/only-export-components': ['warn', { allowConstantExport: true }],
      'react/react-in-jsx-scope': 'off',
      'react/rules-of-hooks': 'error',
      'react/self-closing-comp': 'warn',
      'typescript/consistent-type-imports': 'warn',
      'typescript/await-thenable': 'error',
      'typescript/no-floating-promises': 'error',
      'typescript/no-misused-promises': 'error',
    },
  },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
