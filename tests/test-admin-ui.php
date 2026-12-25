<?php
/**
 * Tests for Pojo_A11y_Admin_UI.
 *
 * Covers the admin_footer_text filter: it should rewrite the footer text
 * only on the plugin's own admin screens, pass it through unchanged
 * everywhere else, and never fatal when get_current_screen() is null.
 */
class Pojo_A11y_Test_Admin_UI extends WP_UnitTestCase {

	/**
	 * @var Pojo_A11y_Admin_UI
	 */
	private $admin_ui;

	/**
	 * Set up a fresh Admin UI instance for each test.
	 */
	public function set_up() {
		parent::set_up();
		$this->admin_ui = new Pojo_A11y_Admin_UI();
	}

	/**
	 * The fork message should be returned on the plugin's own admin screens,
	 * reusing the screen slugs defined by Pojo_A11y_Settings.
	 */
	public function test_admin_footer_text_returns_fork_message_on_plugin_screens() {
		$expected = wp_kses_post( __( '<strong>One Click Accessibility 2 Fork</strong> - Please tell your friends ~ jcx', 'pojo-accessibility' ) );

		foreach ( [ Pojo_A11y_Settings::SETTINGS_PAGE, Pojo_A11y_Settings::TOOLBAR_PAGE ] as $screen_id ) {
			// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- test fixture
			$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
			set_current_screen( 'admin.php' );
			$GLOBALS['current_screen']->id = $screen_id;

			$this->assertSame( $expected, $this->admin_ui->admin_footer_text( 'original footer' ) );
		}
	}

	/**
	 * On any other admin screen the incoming footer text must be returned
	 * unchanged.
	 */
	public function test_admin_footer_text_passes_through_on_other_screens() {
		set_current_screen( 'dashboard' );

		$this->assertSame( 'original footer', $this->admin_ui->admin_footer_text( 'original footer' ) );
	}

	/**
	 * get_current_screen() can return null (e.g. during some AJAX requests).
	 * The filter must not fatal and must pass the footer text through.
	 */
	public function test_admin_footer_text_handles_null_current_screen() {
		set_current_screen( 'dashboard' );
		$GLOBALS['current_screen'] = null;

		$this->assertSame( 'original footer', $this->admin_ui->admin_footer_text( 'original footer' ) );
	}

	/**
	 * The filter should be registered on admin_footer_text.
	 */
	public function test_admin_footer_text_filter_is_registered() {
		$this->assertNotFalse(
			has_filter( 'admin_footer_text', [ $this->admin_ui, 'admin_footer_text' ] ),
			'Expected admin_footer_text filter to be registered.'
		);
	}

	/**
	 * The legacy Elementor install-nag AJAX endpoint must no longer exist.
	 */
	public function test_elementor_notice_ajax_endpoint_removed() {
		$this->assertFalse(
			has_action( 'wp_ajax_a11y_install_elementor_set_admin_notice_viewed' ),
			'The Elementor notice AJAX handler should have been removed.'
		);
	}
}
