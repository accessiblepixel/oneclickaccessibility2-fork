<?php

class Pojo_A11y_Test_Frontend extends WP_UnitTestCase {

	/**
	 * @var Pojo_A11y_Frontend
	 */
	private $frontend;

	public function set_up() {
		parent::set_up();
		$this->frontend = Pojo_Accessibility::$instance->frontend;

		// Set up default customizer options to prevent errors in print_toolbar()
		update_option(
			POJO_A11Y_CUSTOMIZER_OPTIONS,
			array(
				'a11y_toolbar_position' => 'left',
				'a11y_toolbar_width'    => '180px',
				'a11y_toolbar_icon'     => 'one-click',
			)
		);
	}

	/**
	 * get_toolbar_width() should clamp values to the 80px-300px range.
	 * Note: '0px' falls back to the default 180px because it parses to 0,
	 * which triggers the invalid-value fallback rather than clamping.
	 */
	public function test_get_toolbar_width_clamps_low_values() {
		$this->assertSame( '80px', $this->frontend->get_toolbar_width( '10px' ) );
		$this->assertSame( '80px', $this->frontend->get_toolbar_width( 50 ) );
		$this->assertSame( '80px', $this->frontend->get_toolbar_width( 1 ) );
	}

	public function test_get_toolbar_width_clamps_high_values() {
		$this->assertSame( '300px', $this->frontend->get_toolbar_width( '500px' ) );
		$this->assertSame( '300px', $this->frontend->get_toolbar_width( 1000 ) );
	}

	public function test_get_toolbar_width_accepts_valid_values() {
		$this->assertSame( '180px', $this->frontend->get_toolbar_width( '180px' ) );
		$this->assertSame( '200px', $this->frontend->get_toolbar_width( 200 ) );
		$this->assertSame( '160px', $this->frontend->get_toolbar_width( '160.4px' ) );
		$this->assertSame( '161px', $this->frontend->get_toolbar_width( '160.6px' ) );
	}

	/**
	 * get_toolbar_width() should fall back to 180px for invalid input,
	 * including values saved before sanitization was added.
	 * Note: '0px' also falls back to the default because it parses to 0.
	 */
	public function test_get_toolbar_width_falls_back_for_invalid_values() {
		$this->assertSame( '180px', $this->frontend->get_toolbar_width( '' ) );
		$this->assertSame( '180px', $this->frontend->get_toolbar_width( 'abc' ) );
		$this->assertSame( '180px', $this->frontend->get_toolbar_width( '180em' ) );
		$this->assertSame( '180px', $this->frontend->get_toolbar_width( null ) );
		$this->assertSame( '180px', $this->frontend->get_toolbar_width( '0px' ) );
		$this->assertSame( '180px', $this->frontend->get_toolbar_width( 0 ) );
	}

	/**
	 * The toolbar should be active unless the option is explicitly set to 'disable'.
	 */
	public function test_is_toolbar_active_default() {
		delete_option( 'pojo_a11y_toolbar' );
		$this->assertTrue( $this->frontend->is_toolbar_active() );
	}

	public function test_is_toolbar_active_when_disabled() {
		update_option( 'pojo_a11y_toolbar', 'disable' );
		$this->assertFalse( $this->frontend->is_toolbar_active() );
	}

	public function test_is_toolbar_active_when_enabled() {
		update_option( 'pojo_a11y_toolbar', 'enable' );
		$this->assertTrue( $this->frontend->is_toolbar_active() );
	}

	/**
	 * Assets should be enqueued with the correct handles and dependencies.
	 */
	public function test_enqueue_scripts_registers_assets() {
		// Remove any existing registrations
		wp_scripts()->remove( 'pojo-a11y' );
		wp_styles()->remove( 'pojo-a11y' );

		$this->frontend->enqueue_scripts();

		// Check that the script was registered
		$script = wp_scripts()->query( 'pojo-a11y' );
		$this->assertNotEmpty( $script, 'Script pojo-a11y should be registered' );
		$this->assertTrue( is_object( $script ), 'Script should be an object' );

		// Check dependencies if the object has them
		if ( isset( $script->deps ) ) {
			$this->assertContains( 'jquery', $script->deps );
		}

		// Check that the source contains the expected filename
		if ( isset( $script->src ) ) {
			$this->assertStringContainsString( 'oneclickaccessibility', $script->src );
		}

		// In release mode (default), minified assets should be used
		if ( isset( $script->src ) ) {
			$expected_suffix = POJO_A11Y_DEVELOPMENT_MODE ? '.dev' : '.min';
			$this->assertStringEndsWith( 'oneclickaccessibility' . $expected_suffix . '.js', $script->src );
		}

		// Check that the style was registered
		$style = wp_styles()->query( 'pojo-a11y' );
		$this->assertNotEmpty( $style, 'Style pojo-a11y should be registered' );

		if ( isset( $style->src ) ) {
			$this->assertStringContainsString( 'oneclickaccessibility', $style->src );
			$expected_suffix = POJO_A11Y_DEVELOPMENT_MODE ? '.dev' : '.min';
			$this->assertStringEndsWith( 'oneclickaccessibility' . $expected_suffix . '.css', $style->src );
		}
	}

	/**
	 * The localized PojoA11yOptions payload must carry the reading guide mode
	 * so the frontend can decide which overlay elements to create.
	 */
	public function test_localize_payload_includes_reading_guide_mode() {
		$payload = function () {
			wp_scripts()->remove( 'pojo-a11y' );
			$this->frontend->enqueue_scripts();

			$data = wp_scripts()->get_data( 'pojo-a11y', 'data' );
			$this->assertIsString( $data, 'Localize data should be registered for pojo-a11y' );
			$this->assertStringContainsString( 'reading_guide_mode', $data );

			// The data is a JS assignment wrapping a JSON object; extract it.
			$start = strpos( $data, '{' );
			$end   = strrpos( $data, '}' );
			$this->assertNotFalse( $start, 'Localize data should contain an object literal' );

			return json_decode( substr( $data, $start, $end - $start + 1 ), true );
		};

		// Saved option value wins.
		update_option( 'pojo_a11y_reading_guide_mode', 'mask' );
		$data = $payload();
		$this->assertSame( 'mask', $data['reading_guide_mode'] );

		// When the option was never saved, the settings-class default ('guide') applies.
		delete_option( 'pojo_a11y_reading_guide_mode' );
		$data = $payload();
		$this->assertSame( 'guide', $data['reading_guide_mode'] );
	}

	/**
	 * The toolbar HTML should contain the expected elements when active.
	 */
	public function test_print_toolbar_renders_toolbar() {
		update_option( 'pojo_a11y_toolbar', 'enable' );

		ob_start();
		$this->frontend->print_toolbar();
		$output = ob_get_clean();

		$this->assertStringContainsString( 'id="pojo-a11y-toolbar"', $output );
		$this->assertStringContainsString( 'pojo-a11y-toolbar-toggle', $output );
		$this->assertStringContainsString( 'data-action="resize-plus"', $output );
		$this->assertStringContainsString( 'data-action="reset"', $output );
	}

	/**
	 * The toolbar should not render when disabled.
	 */
	public function test_print_toolbar_renders_nothing_when_disabled() {
		update_option( 'pojo_a11y_toolbar', 'disable' );

		ob_start();
		$this->frontend->print_toolbar();
		$output = ob_get_clean();

		$this->assertEmpty( $output );
	}

	/**
	 * The skip-to-content link should render when enabled.
	 */
	public function test_print_skip_to_content_link_renders() {
		delete_option( 'pojo_a11y_skip_to_content_link' );

		ob_start();
		$this->frontend->print_skip_to_content_link();
		$output = ob_get_clean();

		$this->assertStringContainsString( 'id="pojo-a11y-skip-content"', $output );
		$this->assertStringContainsString( 'href="#content"', $output );
	}

	/**
	 * The skip-to-content link should not render when disabled.
	 */
	public function test_print_skip_to_content_link_renders_nothing_when_disabled() {
		update_option( 'pojo_a11y_skip_to_content_link', 'disable' );

		ob_start();
		$this->frontend->print_skip_to_content_link();
		$output = ob_get_clean();

		$this->assertEmpty( $output );
	}
}
