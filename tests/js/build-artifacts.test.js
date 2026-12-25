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

	describe('New feature classes survive minification', () => {
		// 2.3.x feature set: text spacing and the reading guide. The JS toggles
		// these classes on <body>/<html>; the styling is all CSS-side, so the
		// shipped min.css must contain matching rules.
		const featureClasses = [
			'pojo-a11y-text-spacing-1',
			'pojo-a11y-text-spacing-2',
			'pojo-a11y-text-spacing-3',
			'pojo-a11y-reading-guide',
		];

		it.each(featureClasses)('%s has rules in the minified CSS', (featureClass) => {
			// Look for the class name anywhere in a selector (before a { or ,)
			const pattern = new RegExp(`\\.${featureClass}[\\s,{:]`);
			expect(
				pattern.test(minCssText),
				`no rules found for .${featureClass} in minified CSS`
			).toBe(true);
		});

		it('text-spacing modes declare letter-spacing and word-spacing', () => {
			for (const n of [1, 2, 3]) {
				// The rule targets `*:not(#pojo-a11y-toolbar, ...)` so the
				// toolbar itself keeps the default spacing; match any selector
				// that starts with the body class.
				const match = minCssText.match(
					new RegExp(`body\\.pojo-a11y-text-spacing-${n}[^{]*\\{([^}]*)\\}`)
				);
				expect(
					match,
					`no body.pojo-a11y-text-spacing-${n} rule found in minified CSS`
				).toBeTruthy();
				expect(match[1], `text-spacing-${n} is missing letter-spacing`).toMatch(/letter-spacing:/);
				expect(match[1], `text-spacing-${n} is missing word-spacing`).toMatch(/word-spacing:/);
			}
		});

		it('reading guide overlay pieces are present', () => {
			expect(minCssText).toMatch(/\.pojo-a11y-reading-guide-line\s*\{/);
			expect(minCssText).toMatch(/\.pojo-a11y-reading-guide-top\s*\{/);
			expect(minCssText).toMatch(/\.pojo-a11y-reading-guide-bottom\s*\{/);
		});

		it('text-spacing toolbar exclusion keeps a concrete line-height (regression: inherit collapse)', () => {
			// History: LightningCSS once optimised `line-height: inherit` away in
			// this stylesheet. The text-spacing toolbar exclusion must therefore
			// ship with a line-height declaration that is neither missing nor
			// `inherit` — it uses an explicit value (currently 1.4).
			const rules = minCssText.match(/[^{}]*\{[^}]*letter-spacing[^}]*\}/g) || [];

			const exclusion = rules.find((rule) => {
				const selector = rule.slice(0, rule.indexOf('{'));
				return (
					selector.includes('pojo-a11y-text-spacing') &&
					selector.includes('#pojo-a11y-toolbar')
				);
			});
			expect(
				exclusion,
				'text-spacing toolbar exclusion rule missing from minified CSS'
			).toBeTruthy();

			const body = exclusion.slice(exclusion.indexOf('{') + 1, -1);
			expect(
				body,
				'text-spacing toolbar exclusion has no line-height declaration'
			).toMatch(/line-height:/);
			expect(
				body,
				'text-spacing toolbar exclusion line-height collapsed to inherit'
			).not.toMatch(/line-height:\s*inherit\b/);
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