#!/usr/bin/env node
/**
 * Build script for One Click Accessibility 2 Fork
 * Minifies JavaScript and CSS assets and syncs the version
 * and build date from the plugin header into asset banners.
 *
 * Banner formats managed here:
 *   JS:  * @version: X.Y.Z  /  * @modified: YYYY-MM-DD
 *   CSS: /*! One Click Accessibility 2 Fork vX.Y.Z - YYYY-MM-DD *\/
 */

const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const { bundle } = require('lightningcss');

const ROOT = __dirname;
const ASSETS_JS = path.join(ROOT, 'assets', 'js');
const ASSETS_CSS = path.join(ROOT, 'assets', 'css');

function getPluginVersion() {
	const php = fs.readFileSync(path.join(ROOT, 'pojo-accessibility.php'), 'utf8');
	const match = php.match(/^\s*\*\s*Version:\s*(\S+)/m);
	if (!match) {
		throw new Error('Could not find "Version:" header in pojo-accessibility.php');
	}
	return match[1];
}

function getBuildDate() {
	return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

/**
 * Update the @version and @modified lines in a JS banner comment.
 */
function syncJSBanner(content, version, date) {
	return content
		.replace(/@version:\s*\S+/, `@version: ${version}`)
		.replace(/@modified:\s*\S+/, `@modified: ${date}`);
}

/**
 * Update the CSS banner comment:
 * /*! One Click Accessibility 2 Fork vX.Y.Z - YYYY-MM-DD *\/
 */
function syncCSSBanner(content, version, date) {
	const banner = `/*! One Click Accessibility 2 Fork v${version} - ${date} */`;
	return content.replace(
		/\/\*!\s*One Click Accessibility 2 Fork\s+v\S+\s*-\s*\S+\s*\*\//,
		banner
	);
}

async function buildJS() {
	const src = path.join(ASSETS_JS, 'oneclickaccessibility.dev.js');
	const dest = path.join(ASSETS_JS, 'oneclickaccessibility.min.js');
	const version = getPluginVersion();
	const date = getBuildDate();

	// Rewrite the @version and @modified lines in the dev source header
	// (Option A: mutate source so it stays in sync with the plugin header).
	const devContent = fs.readFileSync(src, 'utf8');
	fs.writeFileSync(src, syncJSBanner(devContent, version, date));

	const result = await esbuild.build({
		entryPoints: [src],
		minify: true,
		bundle: false,
		write: false,
		format: 'iife',
		target: ['es2015'],
	});

	// Also sync the banner in the minified output.
	const output = syncJSBanner(result.outputFiles[0].text, version, date);

	fs.writeFileSync(dest, output);
	console.log('✓ Built ' + path.relative(ROOT, dest) + ' (v' + version + ', ' + date + ')');
	console.log('✓ Synced ' + path.relative(ROOT, src) + ' header to v' + version + ', ' + date);
}

async function buildCSS() {
	const src = path.join(ASSETS_CSS, 'oneclickaccessibility.dev.css');
	const dest = path.join(ASSETS_CSS, 'oneclickaccessibility.min.css');
	const version = getPluginVersion();
	const date = getBuildDate();

	// Rewrite the version/date in the dev source banner (Option A: mutate source).
	const devContent = fs.readFileSync(src, 'utf8');
	fs.writeFileSync(src, syncCSSBanner(devContent, version, date));

	const input = fs.readFileSync(src);
	const result = bundle({
		filename: src,
		code: input,
		minify: true,
	});

	// Also sync the banner in the minified output.
	let output = syncCSSBanner(result.code.toString(), version, date);

	//
	// Work around a LightningCSS minification bug: filter functions with a
	// 100% argument (e.g. `grayscale(100%)`, `invert(100%)`) are collapsed
	// to their no-argument form (`grayscale()`), which is INVALID CSS per
	// spec — browsers discard the whole declaration, silently breaking the
	// grayscale/invert modes (see the 2.3.0 greyscale regression). Restore
	// the argument for filter functions that minification stripped.
	// https://github.com/parcel-bundler/lightningcss (minifier percent collapse)
	//
	const FILTER_FUNCTIONS = ['grayscale', 'invert', 'sepia', 'saturate', 'hue-rotate', 'opacity', 'blur', 'brightness', 'contrast', 'drop-shadow'];
	const percentCollapse = new RegExp(
		`\\b(filter|-webkit-filter)\\s*:\\s*([^;}]*)`,
		'g'
	);
	output = output.replace(percentCollapse, (match, prop, value) => {
		const fixed = value.replace(
			new RegExp(`\\b(${FILTER_FUNCTIONS.join('|')})\\s*\\(\\s*\\)`, 'g'),
			'$1(100%)'
		);
		return `${prop}:${fixed}`;
	});

	fs.writeFileSync(dest, output);
	console.log('✓ Built ' + path.relative(ROOT, dest) + ' (v' + version + ', ' + date + ')');
	console.log('✓ Synced ' + path.relative(ROOT, src) + ' banner to v' + version + ', ' + date);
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