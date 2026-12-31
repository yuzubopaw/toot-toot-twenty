export default [
  {
    ignores: ['dist/**', 'node_modules/**'],
  },
  {
    files: [
      'src/**/*.js',
      'tests/**/*.js',
      'jump-jump-bunny/src/**/*.js',
      'jump-jump-bunny/tests/**/*.js',
      'oh-no-ice-cream/src/**/*.js',
      'oh-no-ice-cream/tests/**/*.js',
      'shared/**/*.js',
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
];
