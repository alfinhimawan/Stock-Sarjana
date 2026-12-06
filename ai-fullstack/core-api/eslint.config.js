const js = require('@eslint/js');
const globals = require('globals');

/**
 * Helper untuk membuat aturan no-restricted-syntax (CommonJS require)
 * sebagai pasangan no-restricted-imports agar aturan dependensi layer §4.1
 * tetap ditegakkan penuh pada kode CommonJS.
 */
function forbidRequire(regexSource, message) {
  const escaped = regexSource.replace(/\//g, '\\/');
  return {
    selector: `CallExpression[callee.name="require"][arguments.0.value=/${escaped}/]`,
    message,
  };
}

module.exports = [
  {
    ignores: ['node_modules/**', 'coverage/**', 'dist/**', 'build/**'],
  },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: {
        ...globals.node,
      },
    },
    rules: {
      'no-console': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      eqeqeq: ['error', 'always'],
      'prefer-const': 'error',
    },
  },
  // Layer: routes — hanya boleh middlewares, validators, controllers
  {
    files: ['src/routes/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'pg', message: 'Layer routes dilarang mengakses database (pg).' },
            { name: 'axios', message: 'Layer routes dilarang memanggil HTTP keluar (axios).' },
          ],
          patterns: [
            { group: ['../services', '../services/*', '**/services/**'], message: 'Layer routes dilarang mengimpor services.' },
            { group: ['../repositories', '../repositories/*', '**/repositories/**'], message: 'Layer routes dilarang mengimpor repositories.' },
            { group: ['../integrations', '../integrations/*', '**/integrations/**'], message: 'Layer routes dilarang mengimpor integrations.' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        forbidRequire('^pg$', 'Layer routes dilarang mengakses database (pg).'),
        forbidRequire('^axios$', 'Layer routes dilarang memanggil HTTP keluar (axios).'),
        forbidRequire('(\\.\\./|/)services(/|$)', 'Layer routes dilarang mengimpor services.'),
        forbidRequire('(\\.\\./|/)repositories(/|$)', 'Layer routes dilarang mengimpor repositories.'),
        forbidRequire('(\\.\\./|/)integrations(/|$)', 'Layer routes dilarang mengimpor integrations.'),
      ],
    },
  },
  // Layer: controllers — hanya boleh services, utils (tanpa repositories, integrations, pg, axios)
  {
    files: ['src/controllers/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'pg', message: 'Layer controllers dilarang mengimpor pg.' },
            { name: 'axios', message: 'Layer controllers dilarang mengimpor axios.' },
          ],
          patterns: [
            { group: ['../repositories', '../repositories/*', '**/repositories/**'], message: 'Layer controllers dilarang mengimpor repositories.' },
            { group: ['../integrations', '../integrations/*', '**/integrations/**'], message: 'Layer controllers dilarang mengimpor integrations.' },
            { group: ['../config/db', '**/config/db*'], message: 'Layer controllers dilarang mengimpor config/db.' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        forbidRequire('^pg$', 'Layer controllers dilarang mengimpor pg.'),
        forbidRequire('^axios$', 'Layer controllers dilarang mengimpor axios.'),
        forbidRequire('(\\.\\./|/)repositories(/|$)', 'Layer controllers dilarang mengimpor repositories.'),
        forbidRequire('(\\.\\./|/)integrations(/|$)', 'Layer controllers dilarang mengimpor integrations.'),
        forbidRequire('config/db', 'Layer controllers dilarang mengimpor config/db.'),
      ],
    },
  },
  // Layer: services — dilarang Express, Joi, req/res, axios langsung
  {
    files: ['src/services/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'express', message: 'Layer services dilarang bergantung pada Express.' },
            { name: 'joi', message: 'Layer services dilarang memakai Joi (gunakan validators/).' },
            { name: 'axios', message: 'Layer services dilarang memanggil axios langsung (gunakan integrations/).' },
          ],
          patterns: [
            { group: ['../controllers', '../controllers/*'], message: 'Layer services dilarang mengimpor controllers.' },
            { group: ['../routes', '../routes/*'], message: 'Layer services dilarang mengimpor routes.' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        forbidRequire('^express$', 'Layer services dilarang bergantung pada Express.'),
        forbidRequire('^joi$', 'Layer services dilarang memakai Joi (gunakan validators/).'),
        forbidRequire('^axios$', 'Layer services dilarang memanggil axios langsung (gunakan integrations/).'),
        forbidRequire('(\\.\\./|/)controllers(/|$)', 'Layer services dilarang mengimpor controllers.'),
        forbidRequire('(\\.\\./|/)routes(/|$)', 'Layer services dilarang mengimpor routes.'),
      ],
    },
  },
  // Layer: calculators — fungsi murni (dilarang DB, HTTP, process.env, new Date() implisit)
  {
    files: ['src/services/calculators/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'pg', message: 'Calculators harus fungsi murni tanpa pg.' },
            { name: 'axios', message: 'Calculators harus fungsi murni tanpa HTTP/axios.' },
            { name: 'express', message: 'Calculators dilarang mengimpor Express.' },
            { name: 'joi', message: 'Calculators dilarang mengimpor Joi.' },
          ],
          patterns: [
            { group: ['**/repositories/**', '../../repositories/*'], message: 'Calculators dilarang mengakses repositories.' },
            { group: ['**/integrations/**', '../../integrations/*'], message: 'Calculators dilarang mengakses integrations.' },
            { group: ['**/config/db*', '../../config/db*'], message: 'Calculators dilarang mengakses DB.' },
            { group: ['**/config/env*', '../../config/env*'], message: 'Calculators dilarang membaca env.' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        forbidRequire('^pg$', 'Calculators harus fungsi murni tanpa pg.'),
        forbidRequire('^axios$', 'Calculators harus fungsi murni tanpa HTTP/axios.'),
        forbidRequire('^express$', 'Calculators dilarang mengimpor Express.'),
        forbidRequire('^joi$', 'Calculators dilarang mengimpor Joi.'),
        forbidRequire('repositories(/|$)', 'Calculators dilarang mengakses repositories.'),
        forbidRequire('integrations(/|$)', 'Calculators dilarang mengakses integrations.'),
        forbidRequire('config/db', 'Calculators dilarang mengakses DB.'),
        forbidRequire('config/env', 'Calculators dilarang membaca env.'),
        {
          selector: 'MemberExpression[object.name="process"][property.name="env"]',
          message: 'Calculators harus fungsi murni: dilarang mengakses process.env.',
        },
        {
          selector: 'NewExpression[callee.name="Date"][arguments.length=0]',
          message: 'Calculators dilarang memakai new Date() implisit; terima asOfDate sebagai argumen.',
        },
        {
          selector: 'CallExpression[callee.object.name="Date"][callee.property.name="now"]',
          message: 'Calculators dilarang memakai Date.now() implisit; terima tanggal sebagai argumen.',
        },
      ],
    },
  },
  // Layer: repositories — hanya config/db dan utils (dilarang services, integrations, axios, express)
  {
    files: ['src/repositories/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'express', message: 'Layer repositories dilarang mengimpor Express.' },
            { name: 'axios', message: 'Layer repositories dilarang mengimpor axios.' },
          ],
          patterns: [
            { group: ['../services', '../services/*', '**/services/**'], message: 'Layer repositories dilarang mengimpor services.' },
            { group: ['../integrations', '../integrations/*', '**/integrations/**'], message: 'Layer repositories dilarang mengimpor integrations.' },
            { group: ['../controllers', '../controllers/*'], message: 'Layer repositories dilarang mengimpor controllers.' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        forbidRequire('^express$', 'Layer repositories dilarang mengimpor Express.'),
        forbidRequire('^axios$', 'Layer repositories dilarang mengimpor axios.'),
        forbidRequire('(\\.\\./|/)services(/|$)', 'Layer repositories dilarang mengimpor services.'),
        forbidRequire('(\\.\\./|/)integrations(/|$)', 'Layer repositories dilarang mengimpor integrations.'),
        forbidRequire('(\\.\\./|/)controllers(/|$)', 'Layer repositories dilarang mengimpor controllers.'),
      ],
    },
  },
  // Layer: integrations — hanya config/env, utils, axios (dilarang repositories, DB, services)
  {
    files: ['src/integrations/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'pg', message: 'Layer integrations dilarang mengakses pg/DB.' },
          ],
          patterns: [
            { group: ['../repositories', '../repositories/*', '**/repositories/**'], message: 'Layer integrations dilarang mengimpor repositories.' },
            { group: ['../config/db', '**/config/db*'], message: 'Layer integrations dilarang mengakses config/db.' },
            { group: ['../services', '../services/*'], message: 'Layer integrations dilarang mengimpor services.' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        forbidRequire('^pg$', 'Layer integrations dilarang mengakses pg/DB.'),
        forbidRequire('(\\.\\./|/)repositories(/|$)', 'Layer integrations dilarang mengimpor repositories.'),
        forbidRequire('config/db', 'Layer integrations dilarang mengakses config/db.'),
        forbidRequire('(\\.\\./|/)services(/|$)', 'Layer integrations dilarang mengimpor services.'),
      ],
    },
  },
  // Test files: izinkan Jest globals
  {
    files: ['tests/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.jest,
      },
    },
  },
  // CLI scripts: izinkan console untuk output operasional skrip DB
  {
    files: ['scripts/**/*.js'],
    rules: {
      'no-console': 'off',
    },
  },
];
