<?php

class Pojo_A11y_Test_Settings extends WP_UnitTestCase {

	/**
	 * @var Pojo_A11y_Settings
	 */
	private $settings;

	public function set_up() {
		parent::set_up();
		$this->settings = Pojo_Accessibility::$instance->settings;
	}

	/**
	 * sanitize_toolbar_display() should accept every valid option value unchanged.
	 */
	public function test_sanitize_toolbar_display_accepts_valid_values() {
		$valid = [
			'enable',
			'visible-desktop',
			'visible-tablet',
			'visible-phone',
			'hidden-desktop',
			'hidden-tablet',
			'hidden-phone',
			'disable',
		];

		foreach ( $valid as $value ) {
			$this->assertSame( $value, $this->settings->sanitize_toolbar_display( $value ) );
		}
	}

	/**
	 * Invalid non-empty values should fall back to 'enable'.
	 */
	public function test_sanitize_toolbar_display_falls_back_to_enable_for_invalid_values() {
		$this->assertSame( 'enable', $this->settings->sanitize_toolbar_display( 'invalid' ) );
		$this->assertSame( 'enable', $this->settings->sanitize_toolbar_display( 'ENABLE' ) );
		$this->assertSame( 'enable', $this->settings->sanitize_toolbar_display( 'hidden-all' ) );
		$this->assertSame( 'enable', $this->settings->sanitize_toolbar_display( 123 ) );
	}

	/**
	 * Empty values should pass through unchanged so the default applies elsewhere.
	 */
	public function test_sanitize_toolbar_display_passes_empty_values_through() {
		$this->assertSame( '', $this->settings->sanitize_toolbar_display( '' ) );
		$this->assertNull( $this->settings->sanitize_toolbar_display( null ) );
	}

	/**
	 * sanitize_enabled_disabled() should accept 'enable' and 'disable' unchanged.
	 */
	public function test_sanitize_enabled_disabled_accepts_valid_values() {
		$this->assertSame( 'enable', $this->settings->sanitize_enabled_disabled( 'enable' ) );
		$this->assertSame( 'disable', $this->settings->sanitize_enabled_disabled( 'disable' ) );
	}

	/**
	 * Invalid non-empty values should become an empty string.
	 */
	public function test_sanitize_enabled_disabled_returns_empty_string_for_invalid_values() {
		$this->assertSame( '', $this->settings->sanitize_enabled_disabled( 'invalid' ) );
		$this->assertSame( '', $this->settings->sanitize_enabled_disabled( 'yes' ) );
		$this->assertSame( '', $this->settings->sanitize_enabled_disabled( 'ENABLE' ) );
		$this->assertSame( '', $this->settings->sanitize_enabled_disabled( 1 ) );
	}

	/**
	 * Empty values should pass through unchanged.
	 */
	public function test_sanitize_enabled_disabled_passes_empty_values_through() {
		$this->assertSame( '', $this->settings->sanitize_enabled_disabled( '' ) );
		$this->assertNull( $this->settings->sanitize_enabled_disabled( null ) );
	}

	/**
	 * sanitize_color_or_text() should accept 'color' and 'text' unchanged.
	 */
	public function test_sanitize_color_or_text_accepts_valid_values() {
		$this->assertSame( 'color', $this->settings->sanitize_color_or_text( 'color' ) );
		$this->assertSame( 'text', $this->settings->sanitize_color_or_text( 'text' ) );
	}

	/**
	 * Invalid non-empty values should fall back to 'color'.
	 */
	public function test_sanitize_color_or_text_falls_back_to_color_for_invalid_values() {
		$this->assertSame( 'color', $this->settings->sanitize_color_or_text( 'invalid' ) );
		$this->assertSame( 'color', $this->settings->sanitize_color_or_text( '#ffffff' ) );
		$this->assertSame( 'color', $this->settings->sanitize_color_or_text( 123 ) );
	}

	/**
	 * Empty values should pass through unchanged.
	 */
	public function test_sanitize_color_or_text_passes_empty_values_through() {
		$this->assertSame( '', $this->settings->sanitize_color_or_text( '' ) );
		$this->assertNull( $this->settings->sanitize_color_or_text( null ) );
	}

	/**
	 * sanitize_expiration() should accept every allowed time option unchanged.
	 */
	public function test_sanitize_expiration_accepts_valid_values() {
		$valid = [ '1', '6', '12', '24', '48', '72', '168', '720' ];

		foreach ( $valid as $value ) {
			$this->assertSame( $value, $this->settings->sanitize_expiration( $value ) );
		}
	}

	/**
	 * Invalid non-empty values should fall back to '12' (12 hours).
	 */
	public function test_sanitize_expiration_falls_back_to_12_for_invalid_values() {
		$this->assertSame( '12', $this->settings->sanitize_expiration( 'invalid' ) );
		$this->assertSame( '12', $this->settings->sanitize_expiration( 3 ) );
		$this->assertSame( '12', $this->settings->sanitize_expiration( '100' ) );
	}

	/**
	 * Empty values (including null and arrays) should fall back to '12'.
	 */
	public function test_sanitize_expiration_falls_back_to_12_for_empty_values() {
		$this->assertSame( '12', $this->settings->sanitize_expiration( '' ) );
		$this->assertSame( '12', $this->settings->sanitize_expiration( null ) );
		$this->assertSame( '12', $this->settings->sanitize_expiration( [] ) );
	}

	/**
	 * sanitize_maximumzoom() should accept every allowed zoom level unchanged.
	 */
	public function test_sanitize_maximumzoom_accepts_valid_values() {
		$valid = [ '130', '140', '150', '160', '170', '180', '200' ];

		foreach ( $valid as $value ) {
			$this->assertSame( $value, $this->settings->sanitize_maximumzoom( $value ) );
		}
	}

	/**
	 * Invalid non-empty values should fall back to '200' (maximum zoom).
	 */
	public function test_sanitize_maximumzoom_falls_back_to_200_for_invalid_values() {
		$this->assertSame( '200', $this->settings->sanitize_maximumzoom( 'invalid' ) );
		$this->assertSame( '200', $this->settings->sanitize_maximumzoom( 100 ) );
		$this->assertSame( '200', $this->settings->sanitize_maximumzoom( 190 ) );
	}

	/**
	 * Empty values (including null and arrays) should fall back to '200'.
	 */
	public function test_sanitize_maximumzoom_falls_back_to_200_for_empty_values() {
		$this->assertSame( '200', $this->settings->sanitize_maximumzoom( '' ) );
		$this->assertSame( '200', $this->settings->sanitize_maximumzoom( null ) );
		$this->assertSame( '200', $this->settings->sanitize_maximumzoom( [] ) );
	}

	/**
	 * field_html() should strip disallowed HTML (e.g. script tags) while
	 * preserving allowed markup such as paragraphs.
	 */
	public function test_field_html_strips_disallowed_html() {
		$input  = '<script>alert("XSS")</script><p>Safe paragraph</p>';
		$output = Pojo_A11y_Settings::field_html( $input );

		$this->assertStringNotContainsString( '<script>', $output );
		$this->assertStringNotContainsString( '</script>', $output );
		$this->assertStringContainsString( '<p>Safe paragraph</p>', $output );
	}

	/**
	 * field_html() should unescape slashes added by addslashes().
	 */
	public function test_field_html_unescapes_slashes() {
		$input  = "It's a test with \\ quotes";
		$output = Pojo_A11y_Settings::field_html( $input );

		$this->assertStringContainsString( "It's", $output );
		$this->assertStringContainsString( '\\', $output );
		$this->assertStringNotContainsString( "\\'", $output );
	}

	/**
	 * field_checkbox_list() should return arrays unchanged.
	 */
	public function test_field_checkbox_list_returns_array_unchanged() {
		$input = [ 'option1', 'option2' ];
		$this->assertSame( $input, Pojo_A11y_Settings::field_checkbox_list( $input ) );

		$empty = [];
		$this->assertSame( $empty, Pojo_A11y_Settings::field_checkbox_list( $empty ) );
	}

	/**
	 * field_checkbox_list() should normalise empty input to an empty array.
	 */
	public function test_field_checkbox_list_normalises_empty_input() {
		$this->assertSame( [], Pojo_A11y_Settings::field_checkbox_list( '' ) );
		$this->assertSame( [], Pojo_A11y_Settings::field_checkbox_list( null ) );
	}

	/**
	 * admin_init() should register every settings field with a sanitize callback,
	 * and saving invalid values should be corrected on the round trip.
	 */
	public function test_admin_init_registers_settings_with_sanitize_callbacks() {
		$this->settings->admin_init();

		$registered = $GLOBALS['wp_registered_settings'];

		$this->assertArrayHasKey( 'pojo_a11y_toolbar', $registered );
		$this->assertArrayHasKey( 'pojo_a11y_maximum_zoom_level', $registered );
		$this->assertArrayHasKey( 'pojo_a11y_save_expiration', $registered );
		$this->assertArrayHasKey( 'pojo_a11y_color_text_or_picker', $registered );

		foreach ( [ 'pojo_a11y_toolbar', 'pojo_a11y_maximum_zoom_level', 'pojo_a11y_save_expiration', 'pojo_a11y_color_text_or_picker' ] as $option ) {
			$this->assertArrayHasKey( 'sanitize_callback', $registered[ $option ], "Option {$option} should have a sanitize_callback" );
			$this->assertNotEmpty( $registered[ $option ]['sanitize_callback'], "Option {$option} sanitize_callback should not be empty" );
		}
	}

	/**
	 * Saving an invalid toolbar display value should be sanitized on save.
	 */
	public function test_invalid_toolbar_display_is_sanitized_on_update() {
		update_option( 'pojo_a11y_toolbar', 'garbage-value' );

		$this->settings->admin_init();

		$registered = $GLOBALS['wp_registered_settings'];
		$callback   = $registered['pojo_a11y_toolbar']['sanitize_callback'];

		$this->assertSame( 'enable', call_user_func( $callback, 'garbage-value' ) );
	}

	/**
	 * Saving an invalid zoom level should be sanitized on save.
	 */
	public function test_invalid_maximum_zoom_is_sanitized_on_update() {
		$this->settings->admin_init();

		$registered = $GLOBALS['wp_registered_settings'];
		$callback   = $registered['pojo_a11y_maximum_zoom_level']['sanitize_callback'];

		$this->assertSame( '200', call_user_func( $callback, 'garbage-value' ) );
	}

	/**
		* Capture the HTML output of render_text_field() for a given field array.
		*
		* @param array $field Field definition.
		* @return string Rendered HTML.
		*/
	private function render_text_field_html( array $field ) {
		ob_start();
		$this->settings->render_text_field( $field );
		return trim( ob_get_clean() );
	}

	/**
		* render_text_field() should render the value attribute without any
		* surrounding whitespace inside the quotes.
		*
		* Regression test: the value used to be split across multiple lines in the
		* template, which made the newlines/indentation become part of the input's
		* literal value (e.g. "Skip to Content Element ID" showed whitespace).
		*/
	public function test_render_text_field_value_has_no_surrounding_whitespace() {
		update_option( 'pojo_a11y_skip_to_content_link_element_id', 'content' );

		$html = $this->render_text_field_html(
			[
				'id'   => 'pojo_a11y_skip_to_content_link_element_id',
				'std'  => 'content',
				'type' => Pojo_A11y_Settings::FIELD_TEXT,
			]
		);

		$this->assertStringContainsString( 'value="content"', $html );
		$this->assertStringNotContainsString( "value=\"\n", $html );
		$this->assertStringNotContainsString( "value=\" ", $html );
		$this->assertStringNotContainsString( " \"", $html );
	}

	/**
		* render_text_field() should fall back to the field's std default when the
		* option has never been saved, again without surrounding whitespace.
		*/
	public function test_render_text_field_uses_std_default_without_whitespace() {
		delete_option( 'pojo_a11y_skip_to_content_link_element_id' );

		$html = $this->render_text_field_html(
			[
				'id'   => 'pojo_a11y_skip_to_content_link_element_id',
				'std'  => 'content',
				'type' => Pojo_A11y_Settings::FIELD_TEXT,
			]
		);

		$this->assertStringContainsString( 'value="content"', $html );
	}

	/**
	 * render_text_field() should render the saved option value and escape it.
	 */
	public function test_render_text_field_renders_and_escapes_saved_value() {
		update_option( 'pojo_test_text_field', 'He said "hi" & left' );

		$html = $this->render_text_field_html(
			[
				'id'   => 'pojo_test_text_field',
				'std'  => '',
				'type' => Pojo_A11y_Settings::FIELD_TEXT,
			]
		);

		$amp  = chr( 38 ); // Ampersand, built via chr() so the entity below cannot be decoded in transit.
		$quot = $amp . 'quot;';
		$and  = $amp . 'amp;';

		$expected = 'value="He said ' . $quot . 'hi' . $quot . ' ' . $and . ' left"';
		$this->assertStringContainsString( $expected, $html );
	}

	/**
	 * render_text_field() should render the placeholder attribute and escape it.
	 */
	public function test_render_text_field_renders_escaped_placeholder() {
		$html = $this->render_text_field_html(
			[
				'id'          => 'pojo_test_text_field',
				'std'         => '',
				'placeholder' => 'say "content"',
				'type'        => Pojo_A11y_Settings::FIELD_TEXT,
			]
		);

		$amp  = chr( 38 ); // Ampersand, built via chr() so the entity below cannot be decoded in transit.
		$quot = $amp . 'quot;';

		$expected = 'placeholder="say ' . $quot . 'content' . $quot . '"';
		$this->assertStringContainsString( $expected, $html );
	}

	/**
		* render_text_field() should not render a placeholder attribute when none
		* is provided.
		*/
	public function test_render_text_field_omits_placeholder_when_empty() {
		$html = $this->render_text_field_html(
			[
				'id'   => 'pojo_test_text_field',
				'std'  => '',
				'type' => Pojo_A11y_Settings::FIELD_TEXT,
			]
		);

		$this->assertStringNotContainsString( 'placeholder', $html );
	}

	/**
		* render_text_field() should default to the regular-text class.
		*/
	public function test_render_text_field_defaults_to_regular_text_class() {
		$html = $this->render_text_field_html(
			[
				'id'   => 'pojo_test_text_field',
				'std'  => '',
				'type' => Pojo_A11y_Settings::FIELD_TEXT,
			]
		);

		$this->assertStringContainsString( 'class="regular-text"', $html );
	}

	/**
		* render_text_field() should render custom classes when provided.
		*/
	public function test_render_text_field_renders_custom_classes() {
		$html = $this->render_text_field_html(
			[
				'id'      => 'pojo_test_text_field',
				'std'     => '',
				'classes' => [ 'pojo-a11y-toolbar-button', 'pojo-settings-child-row' ],
				'type'    => Pojo_A11y_Settings::FIELD_TEXT,
			]
		);

		$this->assertStringContainsString( 'class="pojo-a11y-toolbar-button pojo-settings-child-row"', $html );
	}

	/**
	 * sanitize_reading_guide_mode() should accept valid mode values unchanged.
	 */
	public function test_sanitize_reading_guide_mode_accepts_valid_values() {
		$valid = [ 'guide', 'mask', 'both' ];

		foreach ( $valid as $value ) {
			$this->assertSame( $value, $this->settings->sanitize_reading_guide_mode( $value ) );
		}
	}

	/**
	 * Invalid non-empty values should fall back to 'guide'.
	 */
	public function test_sanitize_reading_guide_mode_falls_back_to_guide_for_invalid_values() {
		$this->assertSame( 'guide', $this->settings->sanitize_reading_guide_mode( 'invalid' ) );
		$this->assertSame( 'guide', $this->settings->sanitize_reading_guide_mode( 'GUIDE' ) );
		$this->assertSame( 'guide', $this->settings->sanitize_reading_guide_mode( 'overlay' ) );
		$this->assertSame( 'guide', $this->settings->sanitize_reading_guide_mode( 123 ) );
	}

	/**
	 * Empty values should fall back to 'guide'.
	 */
	public function test_sanitize_reading_guide_mode_falls_back_to_guide_for_empty_values() {
		$this->assertSame( 'guide', $this->settings->sanitize_reading_guide_mode( '' ) );
		$this->assertSame( 'guide', $this->settings->sanitize_reading_guide_mode( null ) );
		$this->assertSame( 'guide', $this->settings->sanitize_reading_guide_mode( [] ) );
	}
}
