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

	describe('Tap target touch gestures', () => {
		// jsdom does not implement Touch constructors, so build minimal
		// touch-like objects the handlers only read changedTouches[0] and
		// target from. Touch events are dispatched on document because the
		// plugin binds document-level handlers that work whether the gesture
		// lands on the overlay or on page content underneath.
		function makeTouchEvent(type, x, y, target) {
			const touch = { pageX: x, pageY: y };
			// Mirror a real jQuery.Event wrapping a native touch event:
			// originalEvent is the native-like object (with preventDefault),
			// and trigger() copies props (including originalEvent) onto it.
			const syntheticNative = {
				changedTouches: [touch],
				preventDefault() {}
			};
			const event = window.jQuery.Event(type, {
				originalEvent: syntheticNative
			});
			// jQuery does not copy `target` from props; set it after creation.
			event.target = target || document.body;
			return event;
		}

		function trackPreventDefault(event) {
			let prevented = false;
			// Spy on the jQuery Event itself: jQuery's trigger() reuses the
			// passed event object and calls its preventDefault(), which
			// delegates to originalEvent.preventDefault(). Overriding the
			// jQuery Event method is what handlers' event.preventDefault()
			// calls resolve to under trigger().
			event.preventDefault = () => { prevented = true; };
			return () => prevented;
		}

		function openToolbar($) {
			$('.pojo-a11y-toolbar-toggle-btn').trigger('click');
		}

		it('freezes page interaction on touchstart while the toolbar is open', async () => {
			await initApp();
			const $ = window.jQuery;

			openToolbar($);

			// Touch begins over page content (e.g. a link): the plugin must
			// preventDefault so no synthetic click can activate it.
			const event = makeTouchEvent('touchstart', 100, 400);
			const wasPrevented = trackPreventDefault(event);

			$(document).trigger(event);
			expect(wasPrevented()).toBe(true);
			// Toolbar must still be open: closing waits for tap vs swipe.
			expect($('#pojo-a11y-toolbar').hasClass('pojo-a11y-toolbar-open')).toBe(true);
		});

		it('swallows the synthetic click after a tap so page content is not activated', async () => {
			await initApp();
			const $ = window.jQuery;

			openToolbar($);
			$(document).trigger(makeTouchEvent('touchstart', 100, 400));
			$(document).trigger(makeTouchEvent('touchend', 100, 400));
			expect($('#pojo-a11y-toolbar').hasClass('pojo-a11y-toolbar-open')).toBe(false);

			// The browser may still emit a click for the tap it just ended. It
			// must be cancelled outright rather than left to bubble to page
			// handlers (a link under the dimmer would otherwise navigate).
			const click = $.Event('click');
			let prevented = false;
			let stopped = false;
			click.preventDefault = () => { prevented = true; };
			click.stopImmediatePropagation = () => { stopped = true; };

			$(document).trigger(click);

			expect(prevented).toBe(true);
			expect(stopped).toBe(true);
		});

		it('swallows the synthetic click after a sub-threshold drag', async () => {
			await initApp();
			const $ = window.jQuery;

			openToolbar($);
			$(document).trigger(makeTouchEvent('touchstart', 100, 400));
			// Movement below the swipe threshold: still a tap, so the toolbar
			// stays open and the freeze must survive until the click resolves.
			$(document).trigger(makeTouchEvent('touchmove', 103, 404));
			$(document).trigger(makeTouchEvent('touchend', 103, 404));

			const click = window.jQuery.Event('click');
			let prevented = false;
			click.preventDefault = () => { prevented = true; };
			$(document).trigger(click);

			expect(prevented).toBe(true);
		});

		it('does not swallow clicks once a swiped gesture has ended', async () => {
			await initApp();
			const $ = window.jQuery;

			openToolbar($);
			$(document).trigger(makeTouchEvent('touchstart', 100, 500));
			// Past the threshold: the toolbar closes mid-gesture and the freeze
			// is lifted on release, so later clicks behave normally.
			$(document).trigger(makeTouchEvent('touchmove', 100, 300));
			$(document).trigger(makeTouchEvent('touchend', 100, 200));

			const click = window.jQuery.Event('click');
			let prevented = false;
			click.preventDefault = () => { prevented = true; };
			$(document).trigger(click);

			expect(prevented).toBe(false);
		});

		it('lifts the freeze on touchcancel so the gesture leaves no residue', async () => {
			await initApp();
			const $ = window.jQuery;

			openToolbar($);
			$(document).trigger(makeTouchEvent('touchstart', 100, 400));
			// Browser takes the gesture over (e.g. overscroll navigation).
			$(document).trigger(makeTouchEvent('touchcancel', 100, 200));

			const click = window.jQuery.Event('click');
			let prevented = false;
			click.preventDefault = () => { prevented = true; };
			$(document).trigger(click);

			expect(prevented).toBe(false);
		});

		it('does not preventDefault on touchstart when the toolbar is closed', async () => {
			await initApp();
			const $ = window.jQuery;

			// Toolbar closed: the plugin's freeze path must not run, so normal
			// page interaction stays untouched. jQuery's trigger() calls
			// preventDefault() on every event itself, so spying on the event
			// object cannot distinguish plugin calls; instead verify the
			// freeze's observable side effect did not happen: the plugin only
			// records a gesture inside the freeze, and the toolbar must stay
			// closed and the overlay inactive.
			$(document).trigger(makeTouchEvent('touchstart', 100, 400));

			expect($('#pojo-a11y-toolbar').hasClass('pojo-a11y-toolbar-open')).toBe(false);
			expect($('#pojo-a11y-toolbar-tap-target').hasClass('pojo-a11y-tap-target-active')).toBe(false);
			// A follow-up swipe must also be inert: no gesture was recorded,
			// so touchmove/touchend must not close (or re-open) anything.
			$(document).trigger(makeTouchEvent('touchmove', 100, 200));
			$(document).trigger(makeTouchEvent('touchend', 100, 200));
			expect($('#pojo-a11y-toolbar').hasClass('pojo-a11y-toolbar-open')).toBe(false);
		});

		it('lets touches that start on the toolbar through untouched', async () => {
			await initApp();
			const $ = window.jQuery;

			openToolbar($);

			const toolbarEl = document.getElementById('pojo-a11y-toolbar');
			const event = makeTouchEvent('touchstart', 10, 10, toolbarEl);
			const wasPrevented = trackPreventDefault(event);

			$(document).trigger(event);
			expect(wasPrevented()).toBe(false);
		});

		it('closes the toolbar on touchend (tap)', async () => {
			await initApp();
			const $ = window.jQuery;
			const $toolbar = $('#pojo-a11y-toolbar');
			const $taptarget = $('#pojo-a11y-toolbar-tap-target');

			openToolbar($);
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(true);

			$(document).trigger(makeTouchEvent('touchstart', 100, 400));
			$(document).trigger(makeTouchEvent('touchend', 102, 401));

			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(false);
			expect($taptarget.hasClass('pojo-a11y-tap-target-active')).toBe(false);
		});

		it('closes the toolbar mid-swipe on touchmove without preventDefault', async () => {
			await initApp();
			const $ = window.jQuery;
			const $toolbar = $('#pojo-a11y-toolbar');

			openToolbar($);

			$(document).trigger(makeTouchEvent('touchstart', 100, 500));

			// Movement past the swipe threshold: the toolbar must close at the
			// start of the scroll, not on release, and the move event must not
			// be suppressed.
			const move = makeTouchEvent('touchmove', 100, 400);
			const wasPrevented = trackPreventDefault(move);

			$(document).trigger(move);

			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(false);
			expect(wasPrevented()).toBe(false);

			// The release after a swipe must not re-trigger the tap path.
			$(document).trigger(makeTouchEvent('touchend', 100, 300));
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(false);
		});

		it('keeps the toolbar open while the finger stays under the swipe threshold', async () => {
			await initApp();
			const $ = window.jQuery;
			const $toolbar = $('#pojo-a11y-toolbar');

			openToolbar($);

			$(document).trigger(makeTouchEvent('touchstart', 100, 500));
			// Small jitter within the 10px threshold is not a swipe.
			$(document).trigger(makeTouchEvent('touchmove', 104, 506));
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(true);
		});

		it('ignores synthetic clicks right after a touch gesture', async () => {
			await initApp();
			const $ = window.jQuery;
			const $toolbar = $('#pojo-a11y-toolbar');

			openToolbar($);
			$(document).trigger(makeTouchEvent('touchstart', 100, 400));
			$(document).trigger(makeTouchEvent('touchend', 100, 400));
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(false);

			// Re-open via toggle, then fire the synthetic click the browser
			// would emit for the touch: it must not close the toolbar again.
			$('.pojo-a11y-toolbar-toggle-btn').trigger('click');
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(true);

			$(document).trigger('click');
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(true);
		});

		it('still closes on a genuine outside click after the guard window', async () => {
			await initApp();
			const $ = window.jQuery;
			const $toolbar = $('#pojo-a11y-toolbar');

			openToolbar($);
			$(document).trigger(makeTouchEvent('touchstart', 100, 400));
			$(document).trigger(makeTouchEvent('touchend', 100, 400));

			// Shift the clock 1s forward so the synthetic-click guard window
			// (700ms) stamped on touchend has elapsed. Date.now is resolved at
			// call time inside the plugin handlers, so overriding it here
			// expires the guard without waiting in real time.
			const RealDateNow = Date.now;
			const shift = 1000;
			Date.now = () => RealDateNow.call(Date) + shift;
			try {
				$(document).trigger('click');
				expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(false);
			} finally {
				Date.now = RealDateNow;
			}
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