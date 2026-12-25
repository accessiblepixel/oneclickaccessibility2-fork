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
			<li><a href="#" class="pojo-a11y-toolbar-link pojo-a11y-btn-pause-animations" data-action="pause-animations" data-action-group="toggle">Pause Animations</a></li>
			<li><a href="#" class="pojo-a11y-toolbar-link pojo-a11y-btn-text-spacing" data-action="text-spacing" data-action-group="toggle">Text Spacing</a></li>
			<li><a href="#" class="pojo-a11y-toolbar-link pojo-a11y-btn-reading-guide" data-action="reading-guide" data-action-group="toggle">Reading Guide</a></li>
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
 * Like defaultOptions() but always carries the reading guide mode.
 * Most reading-guide tests want a deterministic mode; the suite default
 * is 'both' so the original overlay tests (which expect all three divs)
 * keep passing. Tests that exercise a specific mode pass it explicitly,
 * and one test deletes the key to simulate an old cached payload.
 */
function guideOptions(mode = 'both', overrides = {}) {
	const options = defaultOptions(overrides);
	options.reading_guide_mode = mode;
	return options;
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

	describe('Pause Animations', () => {
		beforeEach(async () => {
			await initApp();
		});

		it('adds pause-animations class when button is clicked', async () => {
			const $ = window.jQuery;
			const $pauseBtn = $('.pojo-a11y-btn-pause-animations');
			
			$pauseBtn.trigger('click');
			expect(document.body.classList.contains('pojo-a11y-pause-animations')).toBe(true);
		});

		it('removes pause-animations class when button is clicked again', async () => {
			const $ = window.jQuery;
			const $pauseBtn = $('.pojo-a11y-btn-pause-animations');
			
			$pauseBtn.trigger('click');
			expect(document.body.classList.contains('pojo-a11y-pause-animations')).toBe(true);
			
			$pauseBtn.trigger('click');
			expect(document.body.classList.contains('pojo-a11y-pause-animations')).toBe(false);
		});
	});

	describe('Text Spacing', () => {
		beforeEach(async () => {
			await initApp();
		});

		it('activates level 1 and marks the button active on first click', async () => {
			const $ = window.jQuery;
			const $textSpacingBtn = $('.pojo-a11y-btn-text-spacing');

			$textSpacingBtn.trigger('click');
			expect(document.body.classList.contains('pojo-a11y-text-spacing-1')).toBe(true);
			expect(document.body.classList.contains('pojo-a11y-text-spacing-2')).toBe(false);
			expect(document.body.classList.contains('pojo-a11y-text-spacing-3')).toBe(false);
			expect($textSpacingBtn.hasClass('active')).toBe(true);
		});

		it('cycles through levels 2 and 3 on repeated clicks', async () => {
			const $ = window.jQuery;
			const $textSpacingBtn = $('.pojo-a11y-btn-text-spacing');

			$textSpacingBtn.trigger('click'); // level 1
			$textSpacingBtn.trigger('click'); // level 2
			expect(document.body.classList.contains('pojo-a11y-text-spacing-2')).toBe(true);
			expect(document.body.classList.contains('pojo-a11y-text-spacing-1')).toBe(false);
			expect($textSpacingBtn.hasClass('active')).toBe(true);

			$textSpacingBtn.trigger('click'); // level 3
			expect(document.body.classList.contains('pojo-a11y-text-spacing-3')).toBe(true);
			expect(document.body.classList.contains('pojo-a11y-text-spacing-2')).toBe(false);
			expect($textSpacingBtn.hasClass('active')).toBe(true);
		});

		it('deactivates when clicked at the final level', async () => {
			const $ = window.jQuery;
			const $textSpacingBtn = $('.pojo-a11y-btn-text-spacing');

			// Reach level 3.
			$textSpacingBtn.trigger('click');
			$textSpacingBtn.trigger('click');
			$textSpacingBtn.trigger('click');
			expect(document.body.classList.contains('pojo-a11y-text-spacing-3')).toBe(true);

			// Clicking at the final level deactivates instead of wrapping.
			$textSpacingBtn.trigger('click');
			expect(document.body.classList.contains('pojo-a11y-text-spacing-1')).toBe(false);
			expect(document.body.classList.contains('pojo-a11y-text-spacing-2')).toBe(false);
			expect(document.body.classList.contains('pojo-a11y-text-spacing-3')).toBe(false);
			expect($textSpacingBtn.hasClass('active')).toBe(false);

			// activeActions reflects the deactivated state in storage.
			const data = JSON.parse(localStorage.getItem('pojo-a11y'));
			expect(data.actions['text-spacing']).toBe(false);
			expect(data.variables.textSpacingLevel).toBeNull();
		});

		it('persists the level and restores it on init', async () => {
			const $ = window.jQuery;
			const $textSpacingBtn = $('.pojo-a11y-btn-text-spacing');

			// Activate and cycle to level 2.
			$textSpacingBtn.trigger('click');
			$textSpacingBtn.trigger('click');

			const stored = JSON.parse(localStorage.getItem('pojo-a11y'));
			expect(stored.variables.textSpacingLevel).toBe(2);
			expect(stored.actions['text-spacing']).toBe(true);

			// A fresh boot re-applies the saved level class and button state.
			await initApp();
			const $body = $('body');
			expect($body.hasClass('pojo-a11y-text-spacing-2')).toBe(true);
			expect($body.hasClass('pojo-a11y-text-spacing-1')).toBe(false);
			expect($body.hasClass('pojo-a11y-text-spacing-3')).toBe(false);
			expect($('.pojo-a11y-btn-text-spacing').hasClass('active')).toBe(true);
		});

		it('reset removes text spacing classes and button state', async () => {
			const $ = window.jQuery;
			const $textSpacingBtn = $('.pojo-a11y-btn-text-spacing');

			$textSpacingBtn.trigger('click');
			expect(document.body.classList.contains('pojo-a11y-text-spacing-1')).toBe(true);

			$('.pojo-a11y-reset').trigger('click');
			expect(document.body.classList.contains('pojo-a11y-text-spacing-1')).toBe(false);
			expect($textSpacingBtn.hasClass('active')).toBe(false);
		});
	});

	describe('Reading Guide', () => {
		// The plugin positions the overlay against $(window).height(), which
		// jQuery implements as document.documentElement.clientHeight. jsdom
		// always reports 0 there, so stub it to a deterministic viewport size
		// before booting and restore it afterwards.
		const VIEWPORT_HEIGHT = 800;

		beforeEach(() => {
			Object.defineProperty(document.documentElement, 'clientHeight', {
				configurable: true,
				get() {
					return VIEWPORT_HEIGHT;
				}
			});
		});

		afterEach(() => {
			delete document.documentElement.clientHeight;
		});

		// The style property may arrive as camelCase or lowercase depending
		// on how the value was set; accept either.
		function getStyle(el, prop) {
			return el.style[prop] || el.style[prop.toLowerCase()];
		}

		it('creates reading guide overlay when activated', async () => {
			await initApp(guideOptions('both'));
			const $ = window.jQuery;
			const $readingGuideBtn = $('.pojo-a11y-btn-reading-guide');
			
			$readingGuideBtn.trigger('click');
			
			expect(document.body.classList.contains('pojo-a11y-reading-guide-active')).toBe(true);
			expect($('div.pojo-a11y-reading-guide').length).toBe(1);
			expect($('div.pojo-a11y-reading-guide-line').length).toBe(1);
			expect($('div.pojo-a11y-reading-guide-top').length).toBe(1);
			expect($('div.pojo-a11y-reading-guide-bottom').length).toBe(1);
		});

		it('mode "guide" creates only the line (no dimmer bands)', async () => {
			await initApp(guideOptions('guide'));
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');

			expect(document.body.classList.contains('pojo-a11y-reading-guide-active')).toBe(true);
			expect($('div.pojo-a11y-reading-guide').length).toBe(1);
			expect($('div.pojo-a11y-reading-guide-line').length).toBe(1);
			expect($('div.pojo-a11y-reading-guide-top').length).toBe(0);
			expect($('div.pojo-a11y-reading-guide-bottom').length).toBe(0);
		});

		it('mode "mask" creates dimmer bands but no line', async () => {
			await initApp(guideOptions('mask'));
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');

			expect(document.body.classList.contains('pojo-a11y-reading-guide-active')).toBe(true);
			expect($('div.pojo-a11y-reading-guide').length).toBe(1);
			expect($('div.pojo-a11y-reading-guide-line').length).toBe(0);
			expect($('div.pojo-a11y-reading-guide-top').length).toBe(1);
			expect($('div.pojo-a11y-reading-guide-bottom').length).toBe(1);
		});

		it('mode "both" creates line and dimmer bands', async () => {
			await initApp(guideOptions('both'));
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');

			expect($('div.pojo-a11y-reading-guide-line').length).toBe(1);
			expect($('div.pojo-a11y-reading-guide-top').length).toBe(1);
			expect($('div.pojo-a11y-reading-guide-bottom').length).toBe(1);
		});

		it('missing mode option falls back to "guide" (line only)', async () => {
			// No reading_guide_mode key at all: simulate an old cached payload.
			await initApp(defaultOptions());
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');

			expect($('div.pojo-a11y-reading-guide-line').length).toBe(1);
			expect($('div.pojo-a11y-reading-guide-top').length).toBe(0);
			expect($('div.pojo-a11y-reading-guide-bottom').length).toBe(0);
		});

		it('paints an initial centred position with a clear reading window', async () => {
			await initApp(guideOptions('both'));
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');
			// The overlay must not wait for the first mousemove to look right:
			// the line sits at half the viewport and the bands are pre-sized
			// around a clear reading window (half = 75px by default).
			const lineHeight = getStyle(
				document.querySelector('div.pojo-a11y-reading-guide-line'),
				'top'
			);
			const halfWindow = Math.round($(window).height() / 2);

			expect(halfWindow).toBeGreaterThan(0); // guard against a zero-height stub
			expect(lineHeight).toBe(halfWindow + 'px');
			// Regression: bands used to tile the whole overlay (top = y,
			// bottom = H - y - 2), leaving no clear window at all. They must
			// now stop half a window short of the line on both sides. The
			// app object is not exported, so mirror the implementation constant.
			const half = 75; // readingGuideWindowHalf
			expect(
				getStyle(
					document.querySelector('div.pojo-a11y-reading-guide-top'),
					'height'
				)
			).toBe((halfWindow - half) + 'px');
			expect(
				getStyle(
					document.querySelector('div.pojo-a11y-reading-guide-bottom'),
					'height'
				)
			).toBe(($(window).height() - halfWindow - half - 2) + 'px');
		});

		it('updates the overlay on mousemove and skips the toolbar', async () => {
			await initApp(guideOptions('both'));
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');
			const $line = $('div.pojo-a11y-reading-guide-line');
			const half = 75; // readingGuideWindowHalf

			const move = $.Event('mousemove', { clientY: 300, target: document.body });
			$(document).trigger(move);

			expect(getStyle($line[0], 'top')).toBe('300px');
			expect(
				getStyle(document.querySelector('div.pojo-a11y-reading-guide-top'), 'height')
			).toBe((300 - half) + 'px');

			// Over the toolbar the position must not change.
			const overToolbar = $.Event('mousemove', {
				clientY: 50,
				target: document.getElementById('pojo-a11y-toolbar')
			});
			$(document).trigger(overToolbar);

			expect(getStyle($line[0], 'top')).toBe('300px');
		});

		it('updates the overlay on touchmove', async () => {
			await initApp(guideOptions('both'));
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');
			const $line = $('div.pojo-a11y-reading-guide-line');

			const native = { changedTouches: [{ clientY: 250 }] };
			const move = $.Event('touchmove', { originalEvent: native });
			move.target = document.body;
			$(document).trigger(move);

			expect(getStyle($line[0], 'top')).toBe('250px');
		});

		it('re-centres the overlay on window scroll in viewport space', async () => {
			// Regression 1: on touch devices and trackpad-only setups no
			// mousemove ever fires, so without a scroll handler the guide
			// line froze at its initial position.
			// Regression 2: re-centering used `scrollTop + height/2`, a
			// document coordinate fed into a viewport-fixed overlay, so the
			// line grew without bound while scrolling and pinned to the
			// bottom edge. Scroll must keep the guide at the viewport centre.
			await initApp(guideOptions('both'));
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');
			const $line = $('div.pojo-a11y-reading-guide-line');

			Object.defineProperty(window, 'pageYOffset', { value: 400, configurable: true });
			$(window).trigger('scroll');

			const winH = $(window).height();
			const halfWindow = Math.round(winH / 2);
			// scrollTop is irrelevant: viewport space means the centre.
			expect(parseFloat(getStyle($line[0], 'top'))).toBe(halfWindow);
		});

		it('does not leak scroll handlers across deactivate/reactivate cycles', async () => {
			await initApp(guideOptions('both'));
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');

			Object.defineProperty(window, 'pageYOffset', { value: 400, configurable: true });
			$(window).trigger('scroll');

			// Deactivate: the overlay is removed and tracking unbound.
			$('.pojo-a11y-btn-reading-guide').trigger('click');
			expect($('div.pojo-a11y-reading-guide').length).toBe(0);

			// A scroll while deactivated must not throw or touch removed nodes.
			Object.defineProperty(window, 'pageYOffset', { value: 800, configurable: true });
			expect(() => $(window).trigger('scroll')).not.toThrow();

			// Reactivation binds exactly one fresh handler (jQuery would stack
			// duplicates if unbindReadingGuideTracking() missed the window).
			$('.pojo-a11y-btn-reading-guide').trigger('click');
			const $line2 = $('div.pojo-a11y-reading-guide-line');

			Object.defineProperty(window, 'pageYOffset', { value: 900, configurable: true });
			$(window).trigger('scroll');

			const winH = $(window).height();
			expect(parseFloat(getStyle($line2[0], 'top'))).toBe(Math.round(winH / 2));
		});

		it('clamps the guide position so band heights can never go negative', async () => {
			// Regression: band heights were computed from raw clientY / scrollTop
			// values with no bounds. A value beyond the overlay box produced
			// negative band heights and an off-screen guide.
			await initApp(guideOptions('both'));
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');
			const $line = $('div.pojo-a11y-reading-guide-line');
			const winH = $(window).height();

			// Pointer far below the overlay: must clamp, never invert.
			let move = $.Event('mousemove', { clientY: 99999, target: document.body });
			$(document).trigger(move);

			const topBand = parseFloat(getStyle(document.querySelector('div.pojo-a11y-reading-guide-top'), 'height'));
			const bottomBand = parseFloat(getStyle(document.querySelector('div.pojo-a11y-reading-guide-bottom'), 'height'));
			const lineTop = parseFloat(getStyle($line[0], 'top'));

			expect(topBand).toBeGreaterThanOrEqual(0);
			expect(bottomBand).toBeGreaterThanOrEqual(0);
			expect(lineTop).toBeLessThanOrEqual(winH - 3);
			// A clear reading window must survive even at the clamped edge.
			const half = 75; // readingGuideWindowHalf
			expect(topBand + 2 * half + 2 + bottomBand).toBeGreaterThanOrEqual(winH);

			// Pointer above the overlay: same invariant on the other side.
			move = $.Event('mousemove', { clientY: -50, target: document.body });
			$(document).trigger(move);
			expect(parseFloat(getStyle($line[0], 'top'))).toBeGreaterThanOrEqual(1);
			expect(parseFloat(getStyle(document.querySelector('div.pojo-a11y-reading-guide-bottom'), 'height'))).toBeGreaterThanOrEqual(0);
		});

		it('leaves a clear reading window between the dimmer bands', async () => {
			// The core feature: content between the bands must stay undimmed.
			// Bands tiling the whole overlay (top + line + bottom === container)
			// was the "whole page dimmed, no window" defect.
			await initApp(guideOptions('both'));
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');
			const $line = $('div.pojo-a11y-reading-guide-line');
			const half = 75; // readingGuideWindowHalf

			const move = $.Event('mousemove', { clientY: 300, target: document.body });
			$(document).trigger(move);

			const overlayH = $(window).height();
			const topBand = parseFloat(getStyle(document.querySelector('div.pojo-a11y-reading-guide-top'), 'height'));
			const bottomBand = parseFloat(getStyle(document.querySelector('div.pojo-a11y-reading-guide-bottom'), 'height'));

			// Clear window around the line: [300 - half, 300 + half + 2].
			const clearWindow = overlayH - topBand - bottomBand;
			expect(clearWindow).toBeGreaterThanOrEqual(2 * half);
			// Bands must not tile the container.
			expect(topBand + 2 + bottomBand).toBeLessThan(overlayH);
		});

		it('sizes bands from the overlay rect when it differs from the window height', async () => {
			// Regression: the bands must be laid out inside the overlay's own
			// measured box. A container whose used height drifted from
			// $(window).height() (scrollbar gutters, zoom) previously made the
			// bottom band overflow and dim everything visible.
			await initApp(guideOptions('both'));
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');
			const overlay = document.querySelector('div.pojo-a11y-reading-guide');

			// Stub the measured rect: overlay box is half the window height.
			const realRect = overlay.getBoundingClientRect();
			overlay.getBoundingClientRect = () => ({
				x: 0, y: 0, top: 0, left: 0,
				width: realRect.width || 1920,
				height: Math.floor(($(window).height() || 800) / 2),
				right: 1920, bottom: 0,
				toJSON: () => ({})
			});

			const move = $.Event('mousemove', { clientY: 300, target: document.body });
			$(document).trigger(move);

			const topBand = parseFloat(getStyle(document.querySelector('div.pojo-a11y-reading-guide-top'), 'height'));
			const bottomBand = parseFloat(getStyle(document.querySelector('div.pojo-a11y-reading-guide-bottom'), 'height'));

			expect(topBand).toBeGreaterThan(0);
			expect(bottomBand).toBeGreaterThan(0);
			// Both bands fit inside the measured overlay box, never past it.
			expect(topBand + 2 + bottomBand).toBeLessThanOrEqual(Math.floor(($(window).height() || 800) / 2));
		});

		it('closes the toolbar on outside clicks while the reading guide is active', async () => {
			await initApp(guideOptions('both'));
			const $ = window.jQuery;
			const $toolbar = $('#pojo-a11y-toolbar');

			$('.pojo-a11y-btn-reading-guide').trigger('click');
			expect(document.body.classList.contains('pojo-a11y-reading-guide-active')).toBe(true);

			// Clicking page content (outside the toolbar) closes the toolbar,
			// matching normal behaviour while the guide is on. Use a concrete
			// element target: a targetless trigger leaves event.target as the
			// document, which jQuery .has() treats ambiguously and real
			// browser clicks never do.
			$('.pojo-a11y-toolbar-toggle-btn').trigger('click'); // open toolbar
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(true);

			const outsideClick = $.Event('click', { target: document.body });
			$(document).trigger(outsideClick);
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(false);

			// Clicks ON the toolbar itself still toggle/close normally.
			$('.pojo-a11y-toolbar-toggle-btn').trigger('click'); // reopen
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(true);
			$('.pojo-a11y-btn-resize-plus').trigger('click'); // toolbar-internal click
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(true);
		});

		it('closes the toolbar on scroll even while the guide is active', async () => {
			await initApp(guideOptions('both'));
			const $ = window.jQuery;
			const $toolbar = $('#pojo-a11y-toolbar');

			$('.pojo-a11y-btn-reading-guide').trigger('click');
			expect(document.body.classList.contains('pojo-a11y-reading-guide-active')).toBe(true);

			$('.pojo-a11y-toolbar-toggle-btn').trigger('click'); // open toolbar
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(true);

			Object.defineProperty(window, 'pageYOffset', { value: 300, configurable: true });
			$(window).trigger('scroll');

			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(false);
			// The guide overlay itself must survive the scroll dismissal.
			expect($('div.pojo-a11y-reading-guide').length).toBe(1);
		});

		it('normal outside clicks still close the toolbar when inactive', async () => {
			await initApp(defaultOptions());
			const $ = window.jQuery;
			const $toolbar = $('#pojo-a11y-toolbar');

			$('.pojo-a11y-toolbar-toggle-btn').trigger('click');
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(true);

			$(document).trigger('click');
			expect($toolbar.hasClass('pojo-a11y-toolbar-open')).toBe(false);
		});

		it('does not yank focus back to the toolbar while the guide is active', async () => {
			await initApp(guideOptions('both'));
			const $ = window.jQuery;

			// Simulate a keyboard-driven session: some element captured focus
			// before the toolbar was opened via the TAB handler. Opening the
			// toggle records the currently focused element as lastFocusedElement.
			const focusedSpy = [];
			const dummy = document.createElement('a');
			dummy.href = '#';
			document.body.appendChild(dummy);
			dummy.addEventListener('focus', () => focusedSpy.push(dummy));

			dummy.focus();
			$('.pojo-a11y-toolbar-toggle-btn').trigger('click'); // open toolbar
			expect($('#pojo-a11y-toolbar').hasClass('pojo-a11y-toolbar-open')).toBe(true);

			// Activate the guide, then close the toolbar through the app's own
			// path (Escape). The focus restore inside closeToolbar() must be
			// skipped while the guide is active.
			$('.pojo-a11y-btn-reading-guide').trigger('click');
			expect(document.body.classList.contains('pojo-a11y-reading-guide-active')).toBe(true);

			focusedSpy.length = 0;
			$(document).trigger($.Event('keydown', { key: 'Escape' }));
			expect($('#pojo-a11y-toolbar').hasClass('pojo-a11y-toolbar-open')).toBe(false);
			expect(focusedSpy).toHaveLength(0);

			// Once the guide is off, closing again must restore focus. Use a
			// fresh element: jsdom focuses whatever was focused before the
			// document was rebuilt between boots, and only a newly focused
			// element produces an observable focus event here.
			$('.pojo-a11y-btn-reading-guide').trigger('click'); // deactivate guide
			const dummy2 = document.createElement('a');
			dummy2.href = '#';
			document.body.appendChild(dummy2);
			dummy2.addEventListener('focus', () => focusedSpy.push(dummy2));
			dummy2.focus();

			$('.pojo-a11y-toolbar-toggle-btn').trigger('click'); // reopen (records focus)
			$(document).trigger('click'); // outside click closes it
			expect($('#pojo-a11y-toolbar').hasClass('pojo-a11y-toolbar-open')).toBe(false);
			expect(focusedSpy).toHaveLength(1);
		});

		it('removes reading guide overlay when deactivated', async () => {
			await initApp(guideOptions('both'));
			const $ = window.jQuery;
			const $readingGuideBtn = $('.pojo-a11y-btn-reading-guide');
			
			// Activate first
			$readingGuideBtn.trigger('click');
			expect(document.body.classList.contains('pojo-a11y-reading-guide-active')).toBe(true);
			
			// Deactivate
			$readingGuideBtn.trigger('click');
			expect(document.body.classList.contains('pojo-a11y-reading-guide-active')).toBe(false);
			expect($('.pojo-a11y-reading-guide').length).toBe(0);
		});

		it('removes tracking handlers on deactivation so the overlay stops updating', async () => {
			await initApp(guideOptions('both'));
			const $ = window.jQuery;

			$('.pojo-a11y-btn-reading-guide').trigger('click');
			$('.pojo-a11y-btn-reading-guide').trigger('click'); // deactivate

			const move = $.Event('mousemove', { clientY: 300, target: document.body });
			$(document).trigger(move);

			// No overlay exists any more and nothing throws from a stale
			// handler: re-activating starts fresh at the centred position.
			expect($('div.pojo-a11y-reading-guide').length).toBe(0);

			$('.pojo-a11y-btn-reading-guide').trigger('click');
			const lineHeight = getStyle(
				document.querySelector('div.pojo-a11y-reading-guide-line'),
				'top'
			);
			expect(lineHeight).toBe(Math.round($(window).height() / 2) + 'px');
		});
	});

	describe('Reading Guide CSS structure', () => {
		beforeEach(async () => {
			await initApp();
		});

		// Structural guards on the stylesheet source: jsdom does not compute
		// cross-rule cascade for external stylesheets reliably, so assert that
		// the required selectors exist instead of testing computed styles. The
		// authoritative minified-artifact guard lives in build-artifacts.test.js.
		describe('CSS selector structure', () => {
			const css = fs.readFileSync(
				path.join(process.cwd(), 'assets/css/oneclickaccessibility.dev.css'),
				'utf8'
			);

			// The reading-guide overlay rules must be scoped with div. because
			// actions.toggle() also puts pojo-a11y-reading-guide on <body>; an
			// unscoped rule would turn body into a fixed overflow:hidden viewport
			// box whenever the guide is active.
			it('scopes the reading guide overlay rule to div', () => {
				expect(css).toContain('div.pojo-a11y-reading-guide {');
			});

			// The contrast modes paint a solid background over every element via
			// `*:not(#pojo-a11y-toolbar, ...)`. Without a reading-guide exclusion
			// the overlay dimmers/line get repainted (black or white) and the
			// guide becomes invisible against the page.
			it('excludes the reading guide overlay from all contrast mode resets', () => {
				const modes = ['high-contrast', 'negative-contrast', 'light-background'];
				for (const mode of modes) {
					// Grab the first `*:not( ... )` reset rule for this mode.
					const re = new RegExp(
						'html\\.pojo-a11y-' + mode + '[\\s\\S]*?\\*:not\\(([^)]*)\\)'
					);
					const match = css.match(re);
					expect(match, `no *:not() reset found for ${mode}`).toBeTruthy();
					// The exclusion must be div.-scoped: <body> also carries the
					// pojo-a11y-reading-guide class while the guide is active, and
					// an unscoped entry would exempt <body> from the contrast
					// repaint, breaking the mode whenever guide + theme combine.
					expect(
						match[1],
						`${mode} reset does not exclude the reading guide overlay`
					).toMatch(/div\.pojo-a11y-reading-guide\b/);
					expect(
						match[1],
						`${mode} reset does not exclude the reading guide descendants`
					).toMatch(/div\.pojo-a11y-reading-guide \*/);
					expect(
						match[1],
						`${mode} reset contains an unscoped .pojo-a11y-reading-guide entry that would exempt <body>`
					).not.toMatch(/(^|[^\w.-])\.pojo-a11y-reading-guide\b/);
				}
			});

			it('has no unscoped .pojo-a11y-reading-guide { rule', () => {
				// Strip every div.-scoped occurrence first so the scoped selector
				// itself cannot satisfy or defeat this check; remaining occurrences
				// must not start at a selector boundary.
				const withoutDivScoped = css.replace(/div\.pojo-a11y-reading-guide/g, '');
				expect(withoutDivScoped).not.toMatch(
					/(^|[\s,>+~])\.pojo-a11y-reading-guide\s*\{/
				);
			});

			it('scopes the reading guide descendant rule to div only', () => {
				const withoutDivScoped = css.replace(/div\.pojo-a11y-reading-guide/g, '');
				expect(withoutDivScoped).not.toMatch(
					/(^|[\s,>+~])\.pojo-a11y-reading-guide\s+\*\s*\{/
				);
				expect(css).toContain('div.pojo-a11y-reading-guide * {');
			});
		});
	});
});