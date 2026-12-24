import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import jQuery from 'jquery';

// Load the actual JS file content and execute it inside the jsdom window scope
// so that the `jQuery`, `window`, `document` and `PojoA11yOptions` globals it
// expects are resolved exactly as they would be in the browser.
const jsCode = fs.readFileSync(
	path.join(process.cwd(), 'assets/js/oneclickaccessibility.dev.js'),
	'utf8'
);

const TOOLBAR_HTML = `
	<div id="pojo-a11y-toolbar" class="pojo-a11y-toolbar">
		<div class="pojo-a11y-toolbar-toggle">
			<a href="#" class="pojo-a11y-toolbar-toggle-btn">Toggle</a>
		</div>
		<ul class="pojo-a11y-tools">
			<li><a href="#" class="pojo-a11y-toolbar-link pojo-a11y-btn-resize-plus" data-action="resize-plus" data-action-group="resize">Increase Font</a></li>
			<li><a href="#" class="pojo-a11y-toolbar-link pojo-a11y-btn-resize-minus" data-action="resize-minus" data-action-group="resize">Decrease Font</a></li>
			<li><a href="#" class="pojo-a11y-toolbar-link pojo-a11y-btn-high-contrast" data-action="high-contrast" data-action-group="toggle">High Contrast</a></li>
			<li><a href="#" class="pojo-a11y-toolbar-link pojo-a11y-btn-grayscale" data-action="grayscale" data-action-group="toggle">Grayscale</a></li>
			<li><a href="#" class="pojo-a11y-toolbar-link pojo-a11y-btn-invert-colors" data-action="invert-colors" data-action-group="toggle">Invert Colors</a></li>
			<li><a href="#" class="pojo-a11y-toolbar-link pojo-a11y-btn-light-scheme" data-action="light-scheme" data-action-group="schema">Light Scheme</a></li>
			<li><a href="#" class="pojo-a11y-toolbar-link pojo-a11y-btn-dark-scheme" data-action="dark-scheme" data-action-group="schema">Dark Scheme</a></li>
			<li><a href="#" class="pojo-a11y-toolbar-link pojo-a11y-btn-opendyslexic" data-action="opendyslexic" data-action-group="font">OpenDyslexic Font</a></li>
			<li><a href="#" class="pojo-a11y-reset pojo-a11y-toolbar-link" data-action="reset" data-action-group="reset">Reset</a></li>
		</ul>
	</div>
	<div id="pojo-a11y-toolbar-tap-target" class="pojo-a11y-toolbar-tap-target"></div>
	<a id="pojo-a11y-skip-content" href="#content">Skip to Content</a>
`;

function defaultOptions(overrides = {}) {
	return {
		enable_save: '1',
		maximum_zoom_level: 200,
		save_expiration: 12,
		focusable: '0',
		remove_link_target: '0',
		add_role_links: '0',
		...overrides
	};
}

/**
 * Boots the plugin script inside the jsdom window.
 * jQuery's $(document).ready() callback fires asynchronously even when the
 * document is already complete, so callers must `await initApp(...)` to make
 * sure event handlers are bound before interacting.
 *
 * @param {object} options - PojoA11yOptions overrides.
 * @param {string} extraHtml - Extra HTML appended to the body before boot.
 */
async function initApp(options = {}, extraHtml = '') {
	// Reset body element state between tests (innerHTML alone does not clear classes).
	document.body.className = '';
	document.body.innerHTML = TOOLBAR_HTML + extraHtml;
	window.PojoA11yOptions = defaultOptions(options);
	window.jQuery = window.$ = jQuery;

	// Execute the plugin in the window scope so its `/* global jQuery, PojoA11yOptions */`
	// references resolve against the jsdom window.
	window.eval(jsCode);

	// Let jQuery's ready queue flush.
	await new Promise((resolve) => setTimeout(resolve, 20));
}

describe('One Click Accessibility JS', () => {
	beforeEach(() => {
		localStorage.clear();
	});

	afterEach(() => {
		localStorage.clear();
		delete window.PojoA11yOptions;
	});

	describe('Toolbar toggle', () => {
		it('toggles the open class and tap target on click', async () => {
			await initApp();
			const $ = window.jQuery;
			const $toolbar = $('#pojo-a11y-toolbar');
			const $taptarget = $('#pojo-a11y-toolbar-tap-target');
			const $toggleBtn = $('.pojo-a11y-toolbar-toggle-btn');

			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(false);

			$toggleBtn.trigger('click');
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(true);
			expect($taptarget.hasClass('pojo-a11y-tap-target-active')).toBe(true);

			$toggleBtn.trigger('click');
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(false);
			expect($taptarget.hasClass('pojo-a11y-tap-target-active')).toBe(false);
		});

		it('sets tabindex on toolbar links when opened and -1 when closed', async () => {
			await initApp();
			const $ = window.jQuery;
			const $toggleBtn = $('.pojo-a11y-toolbar-toggle-btn');
			const $toolbarLinks = $('#pojo-a11y-toolbar').find('a.pojo-a11y-toolbar-link');

			$toggleBtn.trigger('click');
			$toolbarLinks.each((_, link) => {
				expect(link.getAttribute('tabindex')).toBe('0');
			});

			$toggleBtn.trigger('click');
			$toolbarLinks.each((_, link) => {
				expect(link.getAttribute('tabindex')).toBe('-1');
			});
		});

		it('closes the toolbar when Escape is pressed', async () => {
			await initApp();
			const $ = window.jQuery;
			const $toolbar = $('#pojo-a11y-toolbar');
			const $toggleBtn = $('.pojo-a11y-toolbar-toggle-btn');

			$toggleBtn.trigger('click');
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(true);

			$(document).trigger($.Event('keydown', { key: 'Escape' }));
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(false);
		});
	});

	describe('Resize', () => {
		it('increases font size in 10% steps on resize-plus', async () => {
			await initApp();
			const $ = window.jQuery;
			const $plusBtn = $('.pojo-a11y-btn-resize-plus');
			const $body = $('body');

			$plusBtn.trigger('click');
			expect($body.hasClass('pojo-a11y-resize-font-130')).toBe(true);
			expect($body.hasClass('pojo-a11y-font-reset')).toBe(true);

			$plusBtn.trigger('click');
			expect($body.hasClass('pojo-a11y-resize-font-130')).toBe(false);
			expect($body.hasClass('pojo-a11y-resize-font-140')).toBe(true);
		});

		it('does not exceed the maximum zoom level', async () => {
			await initApp({ maximum_zoom_level: 200 });
			const $ = window.jQuery;
			const $plusBtn = $('.pojo-a11y-btn-resize-plus');
			const $body = $('body');

			// 120 -> 200 is 8 steps; click well past the cap.
			for (let i = 0; i < 12; i++) {
				$plusBtn.trigger('click');
			}

			expect($body.hasClass('pojo-a11y-resize-font-200')).toBe(true);
			expect($body.hasClass('pojo-a11y-resize-font-210')).toBe(false);
		});

		it('decreases font size on resize-minus and clears the plus button', async () => {
			await initApp();
			const $ = window.jQuery;
			const $plusBtn = $('.pojo-a11y-btn-resize-plus');
			const $minusBtn = $('.pojo-a11y-btn-resize-minus');
			const $body = $('body');

			$plusBtn.trigger('click');
			expect($body.hasClass('pojo-a11y-resize-font-130')).toBe(true);

			$minusBtn.trigger('click');
			expect($body.hasClass('pojo-a11y-resize-font-130')).toBe(false);
			expect($body.hasClass('pojo-a11y-resize-font-120')).toBe(false);
			// Plus button no longer marked active.
			expect($plusBtn.hasClass('active')).toBe(false);
		});

		it('reset deactivates resize, restores font size and removes reset class', async () => {
			await initApp();
			const $ = window.jQuery;
			const $plusBtn = $('.pojo-a11y-btn-resize-plus');
			const $body = $('body');

			$plusBtn.trigger('click');
			expect($body.hasClass('pojo-a11y-font-reset')).toBe(true);

			// The reset button deactivates resize (deactivate = true path).
			$('.pojo-a11y-reset').trigger('click');
			expect($body.hasClass('pojo-a11y-font-reset')).toBe(false);
			expect($body.hasClass('pojo-a11y-resize-font-130')).toBe(false);
		});
	});

	describe('Toggle actions', () => {
		it('adds and removes the body class for toggle actions', async () => {
			await initApp();
			const $ = window.jQuery;
			const $btn = $('.pojo-a11y-btn-high-contrast');
			const $body = $('body');

			$btn.trigger('click');
			expect($body.hasClass('pojo-a11y-high-contrast')).toBe(true);
			expect($btn.hasClass('active')).toBe(true);

			$btn.trigger('click');
			expect($body.hasClass('pojo-a11y-high-contrast')).toBe(false);
			expect($btn.hasClass('active')).toBe(false);
		});
	});

	describe('localStorage persistence', () => {
		it('saves active actions and font size on change', async () => {
			await initApp();
			const $ = window.jQuery;

			$('.pojo-a11y-btn-resize-plus').trigger('click');
			$('.pojo-a11y-btn-high-contrast').trigger('click');

			const stored = localStorage.getItem('pojo-a11y');
			expect(stored).toBeTruthy();

			const data = JSON.parse(stored);
			expect(data.actions['resize-plus']).toBe(true);
			expect(data.actions['high-contrast']).toBe(true);
			expect(data.variables.currentFontSize).toBe(130);
			expect(data.variables.expires).toBeGreaterThan(Date.now());
		});

		it('does not save when enable_save is disabled', async () => {
			await initApp({ enable_save: '0' });
			const $ = window.jQuery;

			$('.pojo-a11y-btn-resize-plus').trigger('click');

			expect(localStorage.getItem('pojo-a11y')).toBeNull();
		});

		it('restores saved state on init', async () => {
			const expires = Date.now() + 60 * 60 * 1000; // 1 hour from now
			localStorage.setItem(
				'pojo-a11y',
				JSON.stringify({
					actions: {
						'high-contrast': true,
						'resize-plus': true
					},
					variables: {
						currentFontSize: 140,
						expires
					}
				})
			);

			await initApp();
			const $ = window.jQuery;
			const $body = $('body');

			expect($body.hasClass('pojo-a11y-high-contrast')).toBe(true);
			expect($('.pojo-a11y-btn-high-contrast').hasClass('active')).toBe(true);
			// Saved font size (140) is restored (minus the internal -10 offset the
			// script applies when reading storage, then re-applied on activation).
			expect($body.hasClass('pojo-a11y-resize-font-140')).toBe(true);
			expect($('.pojo-a11y-btn-resize-plus').hasClass('active')).toBe(true);
		});

		it('discards and removes expired state', async () => {
			localStorage.setItem(
				'pojo-a11y',
				JSON.stringify({
					actions: { 'high-contrast': true },
					variables: {
						currentFontSize: 140,
						expires: Date.now() - 60 * 60 * 1000 // 1 hour ago
					}
				})
			);

			await initApp();
			const $ = window.jQuery;

			expect($('body').hasClass('pojo-a11y-high-contrast')).toBe(false);
			expect(localStorage.getItem('pojo-a11y')).toBeNull();
		});

		it('does nothing when there is no saved state', async () => {
			await initApp();
			const $ = window.jQuery;

			expect($('body').hasClass('pojo-a11y-high-contrast')).toBe(false);
			expect($('body').hasClass('pojo-a11y-font-reset')).toBe(false);
		});
	});

	describe('Reset', () => {
		it('deactivates all actions and clears localStorage', async () => {
			await initApp();
			const $ = window.jQuery;
			const $body = $('body');

			$('.pojo-a11y-btn-resize-plus').trigger('click');
			$('.pojo-a11y-btn-high-contrast').trigger('click');
			expect($body.hasClass('pojo-a11y-high-contrast')).toBe(true);
			expect(localStorage.getItem('pojo-a11y')).toBeTruthy();

			$('.pojo-a11y-reset').trigger('click');

			expect($body.hasClass('pojo-a11y-high-contrast')).toBe(false);
			expect($body.hasClass('pojo-a11y-font-reset')).toBe(false);
			expect(localStorage.getItem('pojo-a11y')).toBeNull();
		});
	});

	describe('Global options', () => {
		it('adds focusable class when focusable option is enabled', async () => {
			await initApp({ focusable: '1' });
			expect(document.body.classList.contains('pojo-a11y-focusable')).toBe(true);
		});

		it('strips target from blank links when remove_link_target is enabled', async () => {
			await initApp(
				{ remove_link_target: '1' },
				'<a id="ext" href="https://example.com" target="_blank">Ext</a>'
			);

			expect(document.getElementById('ext').getAttribute('target')).toBe('');
		});
	});
});