<?php

class Pojo_A11y_Test_Customizer extends WP_UnitTestCase {

	/**
	 * @var Pojo_A11y_Customizer
	 */
	private $customizer;

	public function set_up() {
		parent::set_up();
		$this->customizer = new Pojo_A11y_Customizer();

		// Force the "text field" color mode so that customize_a11y() registers
		// only text/select controls. The customizer classes (e.g.
		// WP_Customize_Color_Control) are not loaded in the WordPress test
		// suite, so the default "color" mode would trigger a fatal error.
		update_option( POJO_A11Y_COLOR_MODE_OPTION, 'text' );
	}

	/**
	 * A minimal stand-in for WP_Customize_Manager that records everything
	 * customize_a11y() registers. The real class is not loaded by the
	 * WordPress test suite, so we assert against this recorder instead.
	 *
	 * @return object
	 */
	private function create_customize_manager_stub() {
		return new class() {
			/**
			 * @var array
			 */
			public $sections = [];

			/**
			 * @var array
			 */
			public $settings = [];

			/**
			 * @var array
			 */
			public $controls = [];

			public function add_section( $id, $args = [] ) {
				$this->sections[ $id ] = $args;
			}

			public function add_setting( $id, $args = [] ) {
				$this->settings[ $id ] = $args;
			}

			public function add_control( $control, $args = [] ) {
				$this->controls[] = is_object( $control ) ? get_class( $control ) : $control;
			}
		};
	}

	/**
	 * sanitize_toolbar_width() should accept valid pixel values within
	 * the 80px-300px range unchanged (with rounding for decimals).
	 */
	public function test_sanitize_toolbar_width_accepts_valid_values() {
		$this->assertSame( '180px', $this->customizer->sanitize_toolbar_width( '180px' ) );
		$this->assertSame( '80px', $this->customizer->sanitize_toolbar_width( '80px' ) );
		$this->assertSame( '300px', $this->customizer->sanitize_toolbar_width( '300px' ) );
		$this->assertSame( '200px', $this->customizer->sanitize_toolbar_width( 200 ) );
		$this->assertSame( '160px', $this->customizer->sanitize_toolbar_width( '160.4px' ) );
		$this->assertSame( '161px', $this->customizer->sanitize_toolbar_width( '160.6px' ) );
	}

	/**
	 * Values outside the 80px-300px range should be clamped to the bounds.
	 */
	public function test_sanitize_toolbar_width_clamps_out_of_range_values() {
		$this->assertSame( '80px', $this->customizer->sanitize_toolbar_width( '10px' ) );
		$this->assertSame( '80px', $this->customizer->sanitize_toolbar_width( 50 ) );
		$this->assertSame( '80px', $this->customizer->sanitize_toolbar_width( 1 ) );
		$this->assertSame( '80px', $this->customizer->sanitize_toolbar_width( -100 ) );
		$this->assertSame( '300px', $this->customizer->sanitize_toolbar_width( '500px' ) );
		$this->assertSame( '300px', $this->customizer->sanitize_toolbar_width( 1000 ) );
	}

	/**
	 * Plain numeric input without a unit should be treated as pixels.
	 */
	public function test_sanitize_toolbar_width_accepts_numeric_input() {
		$this->assertSame( '180px', $this->customizer->sanitize_toolbar_width( '180' ) );
		$this->assertSame( '100px', $this->customizer->sanitize_toolbar_width( '100' ) );
	}

	/**
	 * Unparseable or empty values should fall back to the default of 180px,
	 * including values saved before sanitization was added.
	 * Note: '0px' also falls back to the default because it parses to 0.
	 */
	public function test_sanitize_toolbar_width_falls_back_to_default_for_invalid_values() {
		$this->assertSame( '180px', $this->customizer->sanitize_toolbar_width( '' ) );
		$this->assertSame( '180px', $this->customizer->sanitize_toolbar_width( 'abc' ) );
		$this->assertSame( '180px', $this->customizer->sanitize_toolbar_width( '180em' ) );
		$this->assertSame( '180px', $this->customizer->sanitize_toolbar_width( '1.5em' ) );
		$this->assertSame( '180px', $this->customizer->sanitize_toolbar_width( null ) );
		$this->assertSame( '180px', $this->customizer->sanitize_toolbar_width( '0px' ) );
		$this->assertSame( '180px', $this->customizer->sanitize_toolbar_width( 0 ) );
	}

	/**
	 * Trailing whitespace after the px unit should still parse correctly.
	 */
	public function test_sanitize_toolbar_width_handles_trailing_whitespace() {
		$this->assertSame( '200px', $this->customizer->sanitize_toolbar_width( '200px ' ) );
		$this->assertSame( '200px', $this->customizer->sanitize_toolbar_width( "200px\t" ) );
	}

	/**
	 * Leading whitespace prevents parsing because the pattern is anchored
	 * at the start, so such values fall back to the default of 180px.
	 */
	public function test_sanitize_toolbar_width_falls_back_for_leading_whitespace() {
		$this->assertSame( '180px', $this->customizer->sanitize_toolbar_width( '  200px' ) );
		$this->assertSame( '180px', $this->customizer->sanitize_toolbar_width( '  200px  ' ) );
	}

	/**
	 * customize_a11y() should register the accessibility section and attach
	 * sanitize_toolbar_width() as the sanitize callback for the toolbar
	 * width setting only.
	 */
	public function test_customize_a11y_registers_toolbar_width_sanitize_callback() {
		$stub = $this->create_customize_manager_stub();

		$this->customizer->customize_a11y( $stub );

		$this->assertArrayHasKey( 'accessibility', $stub->sections, 'The accessibility section should be registered' );

		$setting_id = POJO_A11Y_CUSTOMIZER_OPTIONS . '[a11y_toolbar_width]';
		$this->assertArrayHasKey( $setting_id, $stub->settings, 'The toolbar width setting should be registered' );
		$this->assertSame(
			[ $this->customizer, 'sanitize_toolbar_width' ],
			$stub->settings[ $setting_id ]['sanitize_callback'],
			'The toolbar width setting should use sanitize_toolbar_width()'
		);
	}

	/**
	 * Other settings should not get the width sanitizer attached, but every
	 * setting should carry some sanitize callback so nothing is stored raw.
	 */
	public function test_customize_a11y_does_not_use_width_callback_for_other_settings() {
		$stub = $this->create_customize_manager_stub();

		$this->customizer->customize_a11y( $stub );

		$icon_setting_id = POJO_A11Y_CUSTOMIZER_OPTIONS . '[a11y_toolbar_icon]';
		$this->assertArrayHasKey( $icon_setting_id, $stub->settings, 'The toolbar icon setting should be registered' );
		$this->assertNotSame(
			[ $this->customizer, 'sanitize_toolbar_width' ],
			isset( $stub->settings[ $icon_setting_id ]['sanitize_callback'] ) ? $stub->settings[ $icon_setting_id ]['sanitize_callback'] : null,
			'The toolbar icon setting should not use the width sanitizer'
		);

		// Every registered setting should carry a sanitize callback.
		$with_callback = array_filter(
			$stub->settings,
			static function ( $args ) {
				return isset( $args['sanitize_callback'] );
			}
		);
		$this->assertCount( count( $stub->settings ), $with_callback, 'Every setting should have a sanitize callback' );
	}

	/**
	 * The customizer fields list should include the toolbar width field.
	 */
	public function test_get_customizer_fields_includes_toolbar_width() {
		$fields       = $this->customizer->get_customizer_fields();
		$field_ids    = wp_list_pluck( $fields, 'id' );
		$width_fields = array_values(
			array_filter(
				$fields,
				static function ( $field ) {
					return 'a11y_toolbar_width' === $field['id'];
				}
			)
		);

		$this->assertContains( 'a11y_toolbar_width', $field_ids );
		$this->assertCount( 1, $width_fields );
		$this->assertSame( '180px', $width_fields[0]['std'] );
	}

	/**
	 * sanitize_css_value() should accept ordinary CSS colour values unchanged.
	 */
	public function test_sanitize_css_value_accepts_valid_colours() {
		$this->assertSame( '#ffffff', $this->customizer->sanitize_css_value( '#ffffff', '#000000' ) );
		$this->assertSame( 'red', $this->customizer->sanitize_css_value( 'red', '#000000' ) );
		$this->assertSame( 'rgb(255, 0, 0)', $this->customizer->sanitize_css_value( 'rgb(255, 0, 0)', '#000000' ) );
		$this->assertSame( 'hsl(120, 50%, 50%)', $this->customizer->sanitize_css_value( 'hsl(120, 50%, 50%)', '#000000' ) );
		$this->assertSame( 'var(--brand-color)', $this->customizer->sanitize_css_value( 'var(--brand-color)', '#000000' ) );
		$this->assertSame( '#fff', $this->customizer->sanitize_css_value( '  #fff  ', '#000000' ) );
	}

	/**
	 * sanitize_css_value() should strip HTML/script tags while leaving legal
	 * CSS untouched — in particular the child combinator, which uses ">".
	 */
	public function test_sanitize_css_value_strips_tags_but_keeps_child_combinator() {
		// A payload that breaks out of a <style> element has its angle-bracket
		// tags stripped. The residue is inert text that cannot execute or
		// break out of the <style> element.
		$result = $this->customizer->sanitize_css_value( '</style><script>alert(1)</script><style>#000000', '#000000' );
		$this->assertStringNotContainsString( '<', $result );
		$this->assertStringNotContainsString( '>', $result );
		$this->assertStringNotContainsString( 'script', $result );

		// An event-handler tag is stripped. Any residue is inert text with no
		// angle brackets — it cannot execute, and a browser CSS parser will
		// simply ignore the invalid declaration.
		$residue = $this->customizer->sanitize_css_value( '<img src=x onerror=alert(1)>#000000', '#000000' );
		$this->assertStringNotContainsString( '<', $residue );
		$this->assertStringNotContainsString( '>', $residue );
		$this->assertStringContainsString( '#000000', $residue );

		// An unclosed "<" consumes the remainder of the string (the regex
		// "<[^>]*>?" matches "<" plus zero non-">" characters), so no
		// angle-bracket syntax survives; only inert text remains.
		$unclosed = $this->customizer->sanitize_css_value( 'red <script>alert(1)', '#000000' );
		$this->assertStringNotContainsString( '<', $unclosed );
		$this->assertStringNotContainsString( '>', $unclosed );
		$this->assertStringNotContainsString( 'script', $unclosed );

		// A lone ">" — as used by the CSS child combinator — is legal and
		// must survive sanitisation untouched.
		$this->assertSame(
			'.menu > li',
			$this->customizer->sanitize_css_value( '.menu > li', '#000000' )
		);
	}

	/**
	 * sanitize_css_value() should reject suspicious constructs by falling
	 * back to the default value.
	 */
	public function test_sanitize_css_value_rejects_suspicious_constructs() {
		$this->assertSame( '#000000', $this->customizer->sanitize_css_value( 'expression(alert(1))', '#000000' ) );
		$this->assertSame( '#000000', $this->customizer->sanitize_css_value( 'url(javascript:alert(1))', '#000000' ) );
		$this->assertSame( '#000000', $this->customizer->sanitize_css_value( 'url(data:text/html,<script>alert(1)</script>)', '#000000' ) );
		$this->assertSame( '#000000', $this->customizer->sanitize_css_value( '@import "evil.css"', '#000000' ) );
		$this->assertSame( '#000000', $this->customizer->sanitize_css_value( 'red; } body { display: none', '#000000' ) );
		$this->assertSame( '#000000', $this->customizer->sanitize_css_value( '', '#000000' ) );
		$this->assertSame( '#000000', $this->customizer->sanitize_css_value( null, '#000000' ) );
		$this->assertSame( '#000000', $this->customizer->sanitize_css_value( [ 'x' ], '#000000' ) );
		// Non-string scalars are rejected outright (is_string check) rather
		// than being cast to CSS garbage like "1" or "".
		$this->assertSame( '#000000', $this->customizer->sanitize_css_value( true, '#000000' ) );
		$this->assertSame( '#000000', $this->customizer->sanitize_css_value( false, '#000000' ) );
		$this->assertSame( '#000000', $this->customizer->sanitize_css_value( 123, '#000000' ) );
	}

	/**
	 * sanitize_select_value() should accept allowed choices and fall back to
	 * the field default otherwise.
	 */
	public function test_sanitize_select_value_allows_choices_only() {
		$field = [
			'type'    => 'select',
			'std'     => 'one-click',
			'choices' => [
				'one-click'  => 'One Click',
				'wheelchair' => 'Wheelchair',
			],
		];

		$this->assertSame( 'wheelchair', $this->customizer->sanitize_select_value( 'wheelchair', $field ) );
		$this->assertSame( 'one-click', $this->customizer->sanitize_select_value( '<script>alert(1)</script>', $field ) );
		$this->assertSame( 'one-click', $this->customizer->sanitize_select_value( 'bogus', $field ) );
	}

	/**
	 * print_css_code() must not echo raw stored options: a value poisoned
	 * before sanitization existed must be neutralised in the output.
	 */
	public function test_print_css_code_neutralises_poisoned_stored_options() {
		$poisoned = '</style><script>alert(1)</script><style>';

		// Simulate options saved before sanitization existed, poisoning one
		// of the colour fields that get_custom_css_code() reads directly.
		$poisoned_options = [];
		foreach ( $this->customizer->get_customizer_fields() as $field ) {
			$poisoned_options[ $field['id'] ] = $field['std'];
		}
		$poisoned_options['a11y_toggle_button_bg_color'] = $poisoned;
		update_option( POJO_A11Y_CUSTOMIZER_OPTIONS, $poisoned_options );

		$fresh_customizer = new Pojo_A11y_Customizer();
		ob_start();
		$fresh_customizer->print_css_code();
		$output = ob_get_clean();

		$this->assertStringNotContainsString( '<script>', $output );
		$this->assertSame( 1, substr_count( $output, '<style' ), 'Output should contain exactly one <style> opening tag' );
	}
}
