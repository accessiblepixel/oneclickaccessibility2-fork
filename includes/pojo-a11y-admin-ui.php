<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly
}
/**
 * Class Admin
 */

class Pojo_A11y_Admin_UI {

	public function admin_footer_text( $footer_text ) {
		$current_screen = get_current_screen();

		// get_current_screen() can return null outside a proper admin screen
		// context, so guard before dereferencing it. The plugin's own admin
		// page slugs are defined by Pojo_A11y_Settings (SETTINGS_PAGE and
		// TOOLBAR_PAGE) and reused here so there is a single source of truth.
		if ( $current_screen && in_array( $current_screen->id, [ Pojo_A11y_Settings::SETTINGS_PAGE, Pojo_A11y_Settings::TOOLBAR_PAGE ], true ) ) {
			$footer_text = wp_kses_post( __( '<strong>One Click Accessibility 2 Fork</strong> - Please tell your friends ~ jcx', 'pojo-accessibility' ) );
		}

		return $footer_text;
	}

	public function __construct() {
		add_filter( 'admin_footer_text', [ $this, 'admin_footer_text' ] );
	}
}
