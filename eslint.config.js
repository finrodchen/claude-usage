'use strict';

const js = require('@eslint/js');

const nodeGlobals = {
	require: 'readonly',
	module: 'readonly',
	exports: 'writable',
	process: 'readonly',
	__dirname: 'readonly',
	__filename: 'readonly',
	Buffer: 'readonly',
	console: 'readonly',
	setInterval: 'readonly',
	clearInterval: 'readonly',
	setTimeout: 'readonly',
	clearTimeout: 'readonly',
};

const browserGlobals = {
	window: 'readonly',
	document: 'readonly',
};

module.exports = [
	js.configs.recommended,
	{
		files: ['**/*.js'],
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'commonjs',
			globals: nodeGlobals,
		},
		rules: {
			'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
		},
	},
	{
		files: ['preload.js', 'renderer.js'],
		languageOptions: {
			globals: { ...nodeGlobals, ...browserGlobals },
		},
	},
	{
		ignores: ['node_modules/**'],
	},
];
