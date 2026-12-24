<?php

class Pojo_A11y_Test_Customizer extends WP_UnitTestCase {

	/**
	 * @var Pojo_A11y_Customizer
	 */
	private $customizer;

	public function set_up() {
		parent::set_up();
		$this->customizer = Pojo_Accessibility::$instance->customizer;

		// Force the "text field" color mode so that customize_a11y() registers
		// only text/select controls. The customizer classes (e.g.
		// WP_Customize_Color_Control) are not loaded in the WordPress test
		// suite, so the default "color" mode would trigger a fatal error.
		update_option( 'pojo_a11y_color_text_or_picker', 'text' );
	}

	/**
	 * A minimal stand-in for WP_Customize_Manager that records everything
	 * customize_a11y() registers. The real class is not loaded by the
	 * WordPress test suite, so we assert against this recorder instead.
	 *
	 * @return object
	 */
	private function create_customize_manager_stub() {
		return new class {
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
	 * Other settings should not get the width sanitizer attached.
	 */
	public function test_customize_a11y_does_not_sanitize_other_settings_with_width_callback() {
		$stub = $this->create_customize_manager_stub();

		$this->customizer->customize_a11y( $stub );

		$icon_setting_id = POJO_A11Y_CUSTOMIZER_OPTIONS . '[a11y_toolbar_icon]';
		$this->assertArrayHasKey( $icon_setting_id, $stub->settings, 'The toolbar icon setting should be registered' );
		$this->assertArrayNotHasKey(
			'sanitize_callback',
			$stub->settings[ $icon_setting_id ],
			'The toolbar icon setting should not use the width sanitizer'
		);

		// Exactly one setting (the toolbar width) should carry a sanitize callback.
		$with_callback = array_filter(
			$stub->settings,
			static function ( $args ) {
				return isset( $args['sanitize_callback'] );
			}
		);
		$this->assertCount( 1, $with_callback, 'Only the toolbar width setting should have a sanitize callback' );
	}

	/**
	 * The customizer fields list should include the toolbar width field,
	 * which is the only field with a dedicated sanitize callback.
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
}