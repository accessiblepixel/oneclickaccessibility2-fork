/*!
 * @author: One Click Accessibility 2 Fork
 * @version: 2.3.0
 * @modified: 2026-12-25
 */
/* global jQuery, PojoA11yOptions */

( function( $, window, document, undefined ) {
	'use strict';

	var Pojo_Accessibility_App = {
		cache: {
			$document: $( document ),
			$window: $( window ),
			lastFocusedElement: null
		},

		cacheElements: function() {
			this.cache.$toolbar = $( '#pojo-a11y-toolbar' );
			this.cache.$taptarget = $( '#pojo-a11y-toolbar-tap-target');
			this.cache.$toolbarLinks = this.cache.$toolbar.find( 'a.pojo-a11y-toolbar-link' );
			this.cache.$toolbarToolsLinks = this.cache.$toolbar.find( '.pojo-a11y-tools a.pojo-a11y-toolbar-link' );
			this.cache.$btnToolbarToggle = this.cache.$toolbar.find( 'div.pojo-a11y-toolbar-toggle > a' );
			this.cache.$skipToContent = $( '#pojo-a11y-skip-content' );
			this.cache.$html = $( 'html' );
			this.cache.$body = $( 'body' );
		},

		tapGesture: null,
		tapClosedAt: 0,
		// True while a touch sequence that started with the toolbar open is in
		// flight. The synthetic click a browser may emit for that sequence must
		// be swallowed: without this, a tap or a sub-threshold drag over page
		// content can still activate a link underneath the dimmer.
		touchFreezeActive: false,

		settings: {
			minFontSize: 120,
			maxFontSize: PojoA11yOptions.maximum_zoom_level || 200,
			buttonsClassPrefix: 'pojo-a11y-btn-',
			bodyClassPrefix: 'pojo-a11y-',
			bodyFontClassPrefix: 'pojo-a11y-resize-font-',
			storageKey: 'pojo-a11y',
			expires: PojoA11yOptions.save_expiration ? PojoA11yOptions.save_expiration * 36e5 /* hours to ms */ : 43200000 // 12 hours
		},

		variables: {
			currentFontSize: 120,
			currentSchema: null,
			currentFont: null
		},

		activeActions: {},

		buildElements: function() {
			// Move the `toolbar/skip to content` to top
			this.cache.$body.prepend( this.cache.$toolbar );
			this.cache.$body.prepend( this.cache.$skipToContent );
		},

		bindEvents: function() {
			var $self = this;

		          $self.cache.$btnToolbarToggle.on('click', function() {
		              $self.cache.lastFocusedElement = document.activeElement;
		          });
			$self.cache.$btnToolbarToggle.on( 'click', function( event ) {
				event.preventDefault();

				$self.cache.$toolbar.toggleClass( 'pojo-a11y-toolbar-open' );
				$self.cache.$taptarget.toggleClass( 'pojo-a11y-tap-target-active' );

				if ( $self.cache.$toolbar.hasClass( 'pojo-a11y-toolbar-open' ) ) {
					$self.cache.$toolbarLinks.attr( 'tabindex', '0' );
				} else {
					$self.cache.$toolbarLinks.attr( 'tabindex', '-1' );
				}
			} );

			$( document ).on( 'keyup', function( event ) {
				var TAB_KEY = 9;

				if ( TAB_KEY !== event.which || ! $self.cache.$btnToolbarToggle.is( ':focus' ) ) {
					return;
				}
				$self.cache.$toolbar.addClass( 'pojo-a11y-toolbar-open' );
				$self.cache.$toolbarLinks.attr( 'tabindex', '0' );
			});
			$self.bindOutsideClick();
			$self.bindEscapeKey();
			$self.bindTapTarget();
			$self.bindToolbarButtons();
		},

		bindToolbarButtons: function() {
			var self = this;

			self.cache.$toolbarToolsLinks.on( 'click', function( event ) {
				event.preventDefault();

				var $this = $( this ),
					action = $this.data( 'action' ),
					actionGroup = $this.data( 'action-group' ),
					deactivate = false;

				if ( 'reset' === action ) {
					self.reset();
					return;
				}

				if ( -1 !== [ 'toggle', 'schema', 'font' ].indexOf( actionGroup ) ) {
					deactivate = $this.hasClass( 'active' );
				}

				self.activateButton( action, deactivate );
			});
		},

		activateButton: function( action, deactivate ) {
			var $button = this.getButtonByAction( action ),
				actionGroup = $button.data( 'action-group' );

			this.activeActions[ action ] = ! deactivate;

			this.actions[ actionGroup ].call( this, action, deactivate );

			this.saveToLocalStorage();
		},

		getActiveButtons: function() {
			return this.cache.$toolbarToolsLinks.filter( '.active' );
		},

		getButtonByAction: function( action ) {
			return this.cache.$toolbarToolsLinks.filter( '.' + this.settings.buttonsClassPrefix + action );
		},

		actions: {
			toggle: function( action, deactivate ) {
				var $button = this.getButtonByAction( action ),
					fn = deactivate ? 'removeClass' : 'addClass';

				if ( deactivate ) {
					$button.removeClass( 'active' );
				} else {
					$button.addClass( 'active' );
				}

				this.cache.$body[ fn ]( this.settings.bodyClassPrefix + action );
			},

			resize: function( action, deactivate ) {
				var oldFontSize = this.variables.currentFontSize;

				if ( 'resize-plus' === action && this.settings.maxFontSize > oldFontSize ) {
					this.variables.currentFontSize += 10;
				}

				if ( 'resize-minus' === action && this.settings.minFontSize < oldFontSize ) {
					this.variables.currentFontSize -= 10;
				}

				if ( deactivate ) {
					this.variables.currentFontSize = this.settings.minFontSize;
                    this.cache.$body.removeClass( 'pojo-a11y-font-reset' );
				}

				// For normal size changes
				this.cache.$body.removeClass( this.settings.bodyFontClassPrefix + oldFontSize );

				var isPlusActive = 120 < this.variables.currentFontSize,
					plusButtonAction = isPlusActive ? 'addClass' : 'removeClass';

				this.getButtonByAction( 'resize-plus' )[ plusButtonAction ]( 'active' );

				if ( isPlusActive ) {
				    this.cache.$body.addClass('pojo-a11y-font-reset');
					this.cache.$body.addClass( this.settings.bodyFontClassPrefix + this.variables.currentFontSize );
				}

				this.activeActions[ 'resize-minus' ] = false;
				this.activeActions[ 'resize-plus' ] = isPlusActive;
				this.cache.$window.trigger( 'resize' );
			},

			schema: function( action, deactivate ) {
				var currentSchema = this.variables.currentSchema;

				if ( currentSchema ) {
					this.cache.$html.removeClass( this.settings.bodyClassPrefix + currentSchema );
					this.getButtonByAction( currentSchema ).removeClass( 'active' );
					this.activeActions[ currentSchema ] = false;

					this.saveToLocalStorage();
				}

				if ( deactivate ) {
					this.variables.currentSchema = null;
					return;
				}

				currentSchema = this.variables.currentSchema = action;
				this.cache.$html.addClass( this.settings.bodyClassPrefix + currentSchema );
				this.getButtonByAction( currentSchema ).addClass( 'active' );
			},

			font: function( action, deactivate ) {
				var currentFont = this.variables.currentFont;

				if ( currentFont ) {
					this.cache.$body.removeClass( this.settings.bodyClassPrefix + currentFont );
					this.getButtonByAction( currentFont ).removeClass( 'active' );
					this.activeActions[ currentFont ] = false;

					this.saveToLocalStorage();
				}

				if ( deactivate ) {
					this.variables.currentFont = null;
					return;
				}

				currentFont = this.variables.currentFont = action;
				this.cache.$body.addClass( this.settings.bodyClassPrefix + currentFont );
				this.getButtonByAction( currentFont ).addClass( 'active' );
			}
		},

		reset: function() {
			for ( var action in this.activeActions ) {
				if ( this.activeActions.hasOwnProperty( action ) && this.activeActions[ action ] ) {
					this.activateButton( action, true );
				}
			}

			localStorage.removeItem( this.settings.storageKey );
		},

		saveToLocalStorage: function() {
			if ( '1' !== PojoA11yOptions.enable_save ) {
				return;
			}

			if ( ! this.variables.expires ) {
				this.variables.expires = ( new Date() ).getTime() + this.settings.expires;
			}

			var data = {
				actions: this.activeActions,
				variables: {
					currentFontSize: this.variables.currentFontSize,
					expires: this.variables.expires
				}
			};

			localStorage.setItem( this.settings.storageKey, JSON.stringify( data ) );
		},

		setFromLocalStorage: function() {
			if ( '1' !== PojoA11yOptions.enable_save ) {
				return;
			}

			var localData = JSON.parse( localStorage.getItem( this.settings.storageKey ) );
			if ( ! localData ) {
				return;
			}

			var currentDate = new Date(),
				expires = localData.variables.expires;

			if ( currentDate > expires ) {
				localStorage.removeItem( this.settings.storageKey );
				return;
			}

			var actions = localData.actions;

			if ( localData.variables.currentFontSize > 120 ) {
				localData.variables.currentFontSize -= 10;
			}

			$.extend( this.variables, localData.variables );

			for ( var action in actions ) {
				if ( actions.hasOwnProperty( action ) && actions[ action ] ) {
					this.activateButton( action, false );
				}
			}
		},

		handleGlobalOptions: function() {
			if ( '1' === PojoA11yOptions.focusable ) {
				this.cache.$body.addClass( 'pojo-a11y-focusable' );
			}

			if ( '1' === PojoA11yOptions.remove_link_target ) {
				$( 'a[target="_blank"]' ).attr( 'target', '' );
			}

			if ( '1' === PojoA11yOptions.add_role_links ) {
				$( 'a' ).attr( 'role', 'link' );
			}
		},

		bindOutsideClick: function() {
			var self = this;

			// Swallow the synthetic click that a browser may emit after a touch
			// sequence which started with the toolbar open.
			//
			// preventDefault() on touchstart suppresses mouse events and the
			// click per the Touch Events spec, but it is not universally
			// honoured: engines differ on whether a canceled touchstart blocks
			// the click when the touch target is not cancelable, and passive
			// listeners cannot cancel at all. Without this backstop, a tap -- or
			// a drag that stayed under the swipe threshold -- over page content
			// would still activate whatever sits underneath the dimmer, which is
			// precisely what the tap target exists to prevent.
			//
			// The flag is set on touchstart and cleared once the sequence's
			// click has been resolved, so genuine mouse clicks are unaffected
			// and the next real interaction works normally.
			$( document ).on( 'click.pojoA11y', function( event ) {
				if ( ! self.touchFreezeActive ) {
					return;
				}

				self.touchFreezeActive = false;
				event.preventDefault();
				// Other click handlers (theme, analytics) must not see this
				// click either; the gesture was already accounted for.
				event.stopImmediatePropagation();
			} );

			$( document ).on( 'click', function( event ) {
				// Touch gestures are handled by bindTapTarget(), which closes
				// the toolbar on touchend. When the browser later synthesises a
				// click for that touch, ignore it so a gesture that already
				// closed the toolbar (or re-opened it via the toggle) is not
				// undone. The window is time-bounded and self-clearing, so a
				// genuine later outside click still closes the toolbar.
				if ( Date.now() - self.tapClosedAt < 700 ) {
					return;
				}

				// If the click is NOT on the toolbar and NOT on the toggle button
				if ( !self.cache.$toolbar.is(event.target) &&
					self.cache.$toolbar.has(event.target).length === 0 &&
					!self.cache.$btnToolbarToggle.is(event.target) &&
					self.cache.$btnToolbarToggle.has(event.target).length === 0 ) {
						self.closeToolbar();
				}
			});
		},

		bindTapTarget: function() {
			var self = this;

			// Swipe recognition threshold in pixels. Below it a gesture is a
			// tap; at or above it the browser is scrolling and the toolbar
			// should clear immediately.
			var SWIPE_THRESHOLD_PX = 10;

			// On mobile the tap-target overlay covers the viewport while the
			// toolbar is open (pointer-events: auto). A "smeary tap" -- one the
			// browser would otherwise treat as a scroll gesture and never fire a
			// `click` for -- must still dismiss the toolbar, but the gesture may
			// instead be a scroll attempt that should close the toolbar at its
			// start and keep scrolling the page.
			//
			// The document-level handlers stay installed for the page's whole
			// lifetime; self.tapGesture is only non-null while the toolbar is
			// open (set on touchstart, cleared when it closes), so they are
			// inert otherwise and no listeners are ever added or removed.
			//
			// - touchstart: while the toolbar is open the overlay only covers
			//   the viewport under the mobile breakpoint; elsewhere the gesture
			//   lands directly on page content underneath. Record the origin and
			//   freeze page interaction with preventDefault(): per the Touch
			//   Events spec this tells the browser not to dispatch any mouse
			//   events or `click` for the sequence, and any :active styling.
			//   Starting a gesture over a link can therefore no longer activate
			//   it. It does not block scrolling because touch-action is
			//   untouched -- the browser still scrolls the document during the
			//   gesture. Mouse input is unaffected (no Touch object).
			// - touchmove: once the finger moves past the threshold the gesture
			//   is a scroll. Close the toolbar right away so the scroll
			//   continues uninterrupted and the toolbar clears at the start of
			//   the gesture, not on release.
			// - touchend: if the gesture never crossed the threshold it was a
			//   tap. Close the toolbar; the browser may still synthesise a
			//   click afterwards, which bindOutsideClick() ignores for a short
			//   window (self.tapClosedAt) so it cannot act on a gesture that
			//   already closed (or re-opened) the toolbar.
			// - touchcancel: the browser took over the gesture (e.g. overscroll
			//   navigation); discard the recorded gesture without closing.

			function isTouchOpen() {
				return self.cache.$toolbar.hasClass( 'pojo-a11y-toolbar-open' );
			}

			$( document ).on( 'touchstart.pojoA11y', function( event ) {
				// Touches that start on the toolbar itself (toggle, buttons)
				// must keep working: let them through untouched.
				var target = event.target;

				if ( self.cache.$toolbar.is( target ) ||
					self.cache.$toolbar.has( target ).length > 0 ) {
					return;
				}

				var touch = event.originalEvent.changedTouches[ 0 ];

				if ( ! touch ) {
					return;
				}

				// Clear any stale synthetic-click guard from a previous gesture.
				self.tapClosedAt = 0;

				// A gesture that started while the toolbar was closed must
				// behave like normal page interaction, even if an earlier
				// gesture in the same sequence had opened it.
				if ( ! isTouchOpen() ) {
					self.tapGesture = null;
					self.touchFreezeActive = false;
					return;
				}

				// Freeze page interaction for this gesture only. Scrolling is
				// still allowed by the browser; the synthetic click is not.
				//
				// The freeze covers the whole sequence and is only released once
				// the click it may produce has been resolved (see the click
				// handler in bindOutsideClick) or the sequence is abandoned. It
				// is deliberately NOT released when the swipe threshold is
				// crossed: the click decision is made per touch sequence at
				// finger-down, so releasing mid-gesture would reopen the hole.
				event.preventDefault();
				self.touchFreezeActive = true;

				self.tapGesture = {
					startX: touch.pageX,
					startY: touch.pageY,
					swiped: false
				};
			} );

			$( document ).on( 'touchmove.pojoA11y', function( event ) {
				var gesture = self.tapGesture;

				if ( ! gesture || gesture.swiped ) {
					return;
				}

				var touch = event.originalEvent.changedTouches[ 0 ];

				if ( ! touch ) {
					return;
				}

				var deltaX = Math.abs( touch.pageX - gesture.startX );
				var deltaY = Math.abs( touch.pageY - gesture.startY );

				if ( deltaX < SWIPE_THRESHOLD_PX && deltaY < SWIPE_THRESHOLD_PX ) {
					return;
				}

				// Scroll intent detected: close now, mid-gesture, so the
				// scroll continues uninterrupted.
				gesture.swiped = true;
				self.closeToolbar();
			} );

			$( document ).on( 'touchend.pojoA11y', function() {
				var gesture = self.tapGesture;

				if ( ! gesture ) {
					return;
				}

				// A gesture that already scrolled closed the toolbar in
				// touchmove produces no synthetic click, so there is no guard to
				// stamp -- but the freeze is still lifted here so a later click
				// is never mistaken for the tail of this sequence.
				if ( gesture.swiped ) {
					self.touchFreezeActive = false;
					return;
				}

				// Keep tapGesture set so bindOutsideClick() can ignore the
				// synthetic click the browser fires after this tap. The
				// time-bounded guard in bindOutsideClick() ensures a later
				// real outside click still closes the toolbar. The freeze flag
				// stays up until that click arrives (or the next touchstart
				// clears it) so a browser that ignored the touchstart
				// preventDefault cannot activate page content underneath.
				self.tapClosedAt = Date.now();
				self.closeToolbar();
			} );

			$( document ).on( 'touchcancel.pojoA11y', function() {
				// The browser took over the gesture (e.g. overscroll
				// navigation). No click will follow, so lift the freeze and
				// drop the recorded gesture.
				self.tapGesture = null;
				self.touchFreezeActive = false;
			} );
		},

		bindEscapeKey: function() {
			var self = this;
			$( document ).on( 'keydown', function( event ) {
				if ( event.key === "Escape" ) {
					self.closeToolbar();
				}
			});
		},

		closeToolbar: function() {
			var self = this;
			if ( self.cache.$toolbar.hasClass('pojo-a11y-toolbar-open') ) {
				self.cache.$toolbar.removeClass('pojo-a11y-toolbar-open');
				self.cache.$taptarget.removeClass('pojo-a11y-tap-target-active');
				self.cache.$toolbarLinks.attr('tabindex', '-1');
				// Return focus to the button that opened it
				if ( self.cache.lastFocusedElement ) {
					self.cache.lastFocusedElement.focus();
				}
			}
		},

		init: function() {
			this.cacheElements();
			this.buildElements();
			this.bindEvents();
			this.handleGlobalOptions();
		}
	};

	$( document ).ready( function( $ ) {
		Pojo_Accessibility_App.init();
		Pojo_Accessibility_App.setFromLocalStorage();
	});

}( jQuery, window, document ) );
