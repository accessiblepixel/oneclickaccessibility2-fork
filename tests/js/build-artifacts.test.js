/**
 * Build artifact tests.
 *
 * These tests guard the SHIPPED (minified) assets, not the sources. The
 * 2.3.0 greyscale regression slipped through because every other test reads
 * the .dev sources, while production serves the .min files:
 *
 *  - LightningCSS deduplication dropped the valid `filter: grayscale(100%)`
 *    when an invalid `filter: gray` appeared later in the same rule, and
 *  - LightningCSS minifies `grayscale(100%)` to `grayscale()`, which is
 *    invalid CSS that browsers discard (fixed in build.js post-processing).
 *
 * The checks here inspect the committed min.css directly and assert that
 * every accessibility mode still has a working declaration in the shipped
 * artifact, and that the artifact is not stale relative to the dev source.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { transform } from 'lightningcss';

const ROOT = path.resolve(__dirname, '..', '..');
const DEV_CSS = path.join(ROOT, 'assets', 'css', 'oneclickaccessibility.dev.css');
const MIN_CSS = path.join(ROOT, 'assets', 'css', 'oneclickaccessibility.min.css');

function readMinCSS() {
	return fs.readFileSync(MIN_CSS, 'utf8');
}

describe('Minified CSS artifact', () => {
	const minCssText = readMinCSS();

	describe('Greyscale mode (regression: v2.3.0)', () => {
		it('contains a grayscale rule with a valid filter declaration', () => {
			// Extract the rule body for html.pojo-a11y-grayscale
			const match = minCssText.match(/html\.pojo-a11y-grayscale\s*\{([^}]*)\}/);
			expect(match, 'no html.pojo-a11y-grayscale rule found in minified CSS').toBeTruthy();

			const body = match[1];
			expect(body, 'grayscale rule has no filter declaration').toMatch(/filter:/);
			expect(body, 'grayscale rule filter is not grayscale()').toMatch(/grayscale\(/);
		});

		it('grayscale filter argument is not stripped to an empty ()', () => {
			// LightningCSS minifies grayscale(100%) -> grayscale(), which is
			// invalid CSS. build.js post-processes this; guard the output.
			expect(minCssText).not.toMatch(/filter:\s*(?:-webkit-)?grayscale\(\s*\)/);
		});

		it('does not contain the invalid legacy `filter: gray` declaration', () => {
			expect(minCssText).not.toMatch(/filter:\s*gray\b/);
		});
	});

	describe('Mode classes survive minification', () => {
		// Each class the JS adds must have at least one rule in the min CSS.
		const modeClasses = [
			'pojo-a11y-grayscale',
			'pojo-a11y-high-contrast',
			'pojo-a11y-negative-contrast',
			'pojo-a11y-light-background',
			'pojo-a11y-links-underline',
			'pojo-a11y-readable-font',
			'pojo-a11y-opendyslexic',
			'pojo-a11y-font-reset',
		];

		it.each(modeClasses)('%s has rules in the minified CSS', (modeClass) => {
			// Look for the class name anywhere in a selector (before a { or ,)
			const pattern = new RegExp(`\\.${modeClass}[\\s,{:]`);
			expect(
				pattern.test(minCssText),
				`no rules found for .${modeClass} in minified CSS`
			).toBe(true);
		});
	});

	describe('Artifact is not stale', () => {
		it('committed min.css matches a fresh build of the dev source', () => {
			// Rebuild from the dev source exactly as build.js does (minus the
			// banner sync), applying the same post-processing fix for the
			// grayscale() collapse, then compare against the committed file.
			const devCode = fs.readFileSync(DEV_CSS);
			const result = transform({
				filename: 'oneclickaccessibility.dev.css',
				code: devCode,
				minify: true,
			});

			const FILTER_FUNCTIONS = [
				'grayscale', 'invert', 'sepia', 'saturate', 'hue-rotate',
				'opacity', 'blur', 'brightness', 'contrast', 'drop-shadow',
			];
			let rebuilt = result.code.toString().replace(
				/\b(filter|-webkit-filter)\s*:\s*([^;}]*)/g,
				(match, prop, value) => {
					const fixed = value.replace(
						new RegExp(`\\b(${FILTER_FUNCTIONS.join('|')})\\s*\\(\\s*\\)`, 'g'),
						'$1(100%)'
					);
					return `${prop}:${fixed}`;
				}
			);

			// Normalise the version/date banner: it differs between builds
			// by design (build date), so compare the body only.
			const stripBanner = (css) => css.replace(/^\/\*![\s\S]*?\*\//, '').trim();

			expect(
				stripBanner(rebuilt),
				'min.css is stale — run `npm run build` and commit the result'
			).toBe(stripBanner(minCssText));
		});
	
		describe('RTL support (logical properties)', () => {
			it('toolbar icons use padding-inline-end instead of padding-right', () => {
				// Check that logical properties are used for RTL compatibility
				const pattern = /padding-inline-end:\s*6px/;
				expect(
					pattern.test(minCssText),
					'toolbar icons should use padding-inline-end for RTL support'
				).toBe(true);
			});
	
			it('skip link uses inset-inline-start instead of left', () => {
				// Check that logical properties are used for RTL compatibility
				const pattern = /inset-inline-start:\s*50px/;
				expect(
					pattern.test(minCssText),
					'skip link should use inset-inline-start for RTL support'
				).toBe(true);
			});
	
			it('does not contain directional padding-right on toolbar icons', () => {
				// Ensure we're not using physical properties where logical ones should be
				const toolbarIconPattern = /\.pojo-a11y-toolbar-item\s+a\s+svg\s*\{[^}]*padding-right/s;
				expect(
					toolbarIconPattern.test(minCssText),
					'toolbar icons should not use physical padding-right'
				).toBe(false);
			});
		});
	});
});