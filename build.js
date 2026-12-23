#!/usr/bin/env node
/**
 * Build script for One Click Accessibility 2 Fork
 * Minifies JavaScript and CSS assets.
 */

const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const { bundle } = require('lightningcss');

const ROOT = __dirname;
const ASSETS_JS = path.join(ROOT, 'assets', 'js');
const ASSETS_CSS = path.join(ROOT, 'assets', 'css');

async function buildJS() {
	const src = path.join(ASSETS_JS, 'oneclickaccessibility.dev.js');
	const dest = path.join(ASSETS_JS, 'oneclickaccessibility.min.js');

	const result = await esbuild.build({
		entryPoints: [src],
		minify: true,
		bundle: false,
		write: false,
		format: 'iife',
		target: ['es2015'],
	});

	fs.writeFileSync(dest, result.outputFiles[0].text);
	console.log('✓ Built ' + path.relative(ROOT, dest));
}

async function buildCSS() {
	const src = path.join(ASSETS_CSS, 'oneclickaccessibility.dev.css');
	const dest = path.join(ASSETS_CSS, 'oneclickaccessibility.min.css');

	const input = fs.readFileSync(src);
	const result = bundle({
		filename: src,
		code: input,
		minify: true,
	});

	fs.writeFileSync(dest, result.code);
	console.log('✓ Built ' + path.relative(ROOT, dest));
}

async function main() {
	try {
		await buildJS();
		await buildCSS();
		console.log('Build complete.');
	} catch (err) {
		console.error('Build failed:', err);
		process.exit(1);
	}
}

main();