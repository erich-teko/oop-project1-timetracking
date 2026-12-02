import js from '@eslint/js';
import globals from 'globals';
import { defineConfig, globalIgnores } from 'eslint/config';

/**
 * Prisma und der SQLite-Treiber sind nur in der Repository-Schicht erlaubt (NFR-12).
 * Dazu gehören die Repositories, die Prisma-Werkzeuge (Schema, Seed) und deren Tests.
 */
const PERSISTENCE_FILES = [
  'backend/src/repositories/**',
  'backend/prisma/**',
  'backend/prisma.config.js',
  'backend/test/repositories/**',
  'backend/test/prisma/**',
];

/** Domäne, Services und API kennen nur die abstrakten Repositories, nie deren Prisma-Umsetzung. */
const INNER_LAYER_FILES = ['backend/src/domain/**', 'backend/src/services/**', 'backend/src/api/**'];

const PRISMA_MESSAGE = 'Prisma nur in backend/src/repositories verwenden (NFR-12). Services erhalten ein Repository.';

/** Prisma-Pakete, der SQLite-Treiber und der erzeugte Client. */
const PRISMA_IMPORT = {
  regex: '^(prisma(/.*)?|@prisma/.+|better-sqlite3|.*/generated/prisma(/.*)?)$',
  message: PRISMA_MESSAGE,
};

/** Die Prisma-Umsetzung der Repositories. Nur server.js wählt sie aus. */
const PRISMA_REPOSITORY_IMPORT = {
  regex: '.*/repositories/prisma(/.*)?$',
  message: 'Die Prisma-Umsetzung wählt nur server.js aus. Hier die abstrakten Repositories verwenden (NFR-12).',
};

/**
 * no-restricted-imports prüft kein dynamisches import(). Diese Regel deckt es ab.
 * Ein Template-Literal wie import(`@prisma/client`) erkennt sie nicht. Das prüft das Code-Review.
 */
const DYNAMIC_PRISMA_IMPORT = {
  selector: String.raw`ImportExpression[source.value=/^(prisma(\/.*)?|@prisma\/.+|better-sqlite3|.*\/generated\/prisma(\/.*)?)$/]`,
  message: PRISMA_MESSAGE,
};

const DYNAMIC_PRISMA_REPOSITORY_IMPORT = {
  selector: String.raw`ImportExpression[source.value=/\/repositories\/prisma(\/|$)/]`,
  message: PRISMA_REPOSITORY_IMPORT.message,
};

/**
 * ESLint für das ganze Repository (NFR-13).
 * Das Frontend ergänzt hier später seinen eigenen Block für React.
 */
export default defineConfig([
  globalIgnores(['**/node_modules/', '**/coverage/', '**/dist/', 'backend/src/generated/']),

  {
    files: ['**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    rules: {
      eqeqeq: 'error',
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },

  {
    files: ['backend/**/*.js', '*.config.js'],
    languageOptions: {
      globals: globals.node,
    },
  },

  {
    files: ['backend/**/*.js'],
    ignores: PERSISTENCE_FILES,
    rules: {
      'no-restricted-imports': ['error', { patterns: [PRISMA_IMPORT] }],
      'no-restricted-syntax': ['error', DYNAMIC_PRISMA_IMPORT],
    },
  },

  {
    files: INNER_LAYER_FILES,
    rules: {
      'no-restricted-imports': ['error', { patterns: [PRISMA_IMPORT, PRISMA_REPOSITORY_IMPORT] }],
      // Dieser Block ersetzt die Regel des vorherigen. Darum steht die Prisma-Sperre hier nochmals.
      'no-restricted-syntax': ['error', DYNAMIC_PRISMA_IMPORT, DYNAMIC_PRISMA_REPOSITORY_IMPORT],
    },
  },
]);
