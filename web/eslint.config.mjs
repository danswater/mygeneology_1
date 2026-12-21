// Web lint (docs/coding-standards.md). Run: npm run lint
import stylex from '@stylexjs/eslint-plugin';
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'lib/api/schema.gen.ts', 'coverage/**']),
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { '@stylexjs': stylex },
    rules: {
      // Log through @/lib/logger, never console.
      'no-console': 'error',
      // Import with the @/ alias, never with ../ paths.
      'no-restricted-imports': [
        'error',
        {
          patterns: [{ group: ['../*', '**/../*'], message: "Import with the '@/' alias, not a '../' path." }],
        },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: 'TSEnumDeclaration', message: 'Use a union type, not an enum.' },
        {
          // Pass the props a component needs; only stylex.props() may be spread.
          selector: "JSXSpreadAttribute:not([argument.type='CallExpression'][argument.callee.object.name='stylex'][argument.callee.property.name='props'])",
          message: 'Do not spread props; pass each one (only {...stylex.props(...)} may be spread).',
        },
      ],
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'default', format: ['camelCase'], leadingUnderscore: 'allow' },
        { selector: 'import', format: ['camelCase', 'PascalCase'] },
        { selector: 'variable', format: ['camelCase', 'UPPER_CASE'] },
        { selector: 'variable', modifiers: ['const'], format: ['camelCase', 'UPPER_CASE', 'PascalCase'] },
        { selector: 'function', format: ['camelCase', 'PascalCase'] },
        { selector: 'parameter', format: ['camelCase', 'PascalCase'], leadingUnderscore: 'allow' },
        { selector: 'typeLike', format: ['PascalCase'] },
        // Object keys follow the data they describe: API fields, CSS properties, media queries, cookies.
        { selector: ['objectLiteralProperty', 'typeProperty', 'objectLiteralMethod'], format: null },
      ],
      // StyleX compiler errors.
      '@stylexjs/valid-styles': 'error',
      '@stylexjs/no-unused': 'error',
      '@stylexjs/valid-shorthands': 'error',
      '@stylexjs/enforce-extension': 'error',
      '@stylexjs/no-legacy-contextual-styles': 'error',
    },
  },
  {
    files: ['babel.config.js'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'vitest.config.mts', 'test/**'],
    rules: { '@typescript-eslint/naming-convention': 'off' },
  },
]);
