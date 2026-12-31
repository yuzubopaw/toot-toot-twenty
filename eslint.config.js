export default [
  {
    ignores: ['dist/**', '**/node_modules/**'],
  },
  {
    files: [
      'src/**/*.js',
      'tests/**/*.js',
      'jump-jump-bunny/src/**/*.js',
      'jump-jump-bunny/tests/**/*.js',
      'oh-no-ice-cream/src/**/*.js',
      'oh-no-ice-cream/tests/**/*.js',
      'bake-bake-bear/**/*.js',
      'shared/**/*.js',
      'site/**/*.js',
      'scripts/**/*.mjs',
    ],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        window: 'readonly',
        globalThis: 'readonly',
        document: 'readonly',
        localStorage: 'readonly',
        AudioContext: 'readonly',
        webkitAudioContext: 'readonly',
        matchMedia: 'readonly',
        console: 'readonly',
        URL: 'readonly',
        fetch: 'readonly',
        location: 'readonly',
        navigator: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
      },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-undef': 'error',
    },
  },
  // Node scripts, some of which also run functions inside a browser page.
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: {
        process: 'readonly',
        Buffer: 'readonly',
        performance: 'readonly',
        OfflineAudioContext: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
        requestAnimationFrame: 'readonly',
        getComputedStyle: 'readonly',
        innerWidth: 'readonly',
        innerHeight: 'readonly',
      },
    },
  },
];
