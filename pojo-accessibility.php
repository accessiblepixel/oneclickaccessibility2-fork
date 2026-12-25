<?php
/**
 * Plugin Name:       One Click Accessibility 2 Fork
 * Plugin URI:        https://oneclickaccessibility.com
 * Description:       The 'One Click Accessibility' fork without the online account and GDPR implications of the Elementor version. Designed help you make your WordPress website more accessible.
 * Version:           2.3.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Tested up to:      7.1
 * Author:            jcx
 * Author URI:        https://jcx.life
 * License:           GPLv2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       pojo-accessibility
 * Domain Path:       /languages/
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly
}

use YahnisElsts\PluginUpdateChecker\v5\PucFactory;

// Load the bundled Plugin Update Checker library. If it is missing or fails
// to load (broken deploy, partial zip, PHP too old for the bundled code),
// the plugin keeps working — only the automatic update check is disabled
// (see setup_update_checker(), which degrades gracefully).
$pojo_a11y_updater_file = __DIR__ . '/modules/plugin-update-checker/plugin-update-checker.php';
if ( is_readable( $pojo_a11y_updater_file ) ) {
	require_once $pojo_a11y_updater_file;
	unset( $pojo_a11y_updater_file );
}

// Fallback version used if the plugin header cannot be read (e.g. get_file_data()
// is unavailable, as in bare PHPUnit or other non-WordPress contexts). Keep in
// sync with the "Version:" header above; "node release.js check" catches drift.
if ( ! defined( 'POJO_A11Y_VERSION_FALLBACK' ) ) {
	define( 'POJO_A11Y_VERSION_FALLBACK', '2.3.0' );
}

// Development mode can be enabled from wp-config.php by defining:
// define( 'POJO_A11Y_DEVELOPMENT_MODE', true );
// When enabled, unminified .dev assets are used and updates are pulled
// from the "dev" branch. When disabled (default), minified assets are
// used and updates come from GitHub releases (via release assets).
if ( ! defined( 'POJO_A11Y_DEVELOPMENT_MODE' ) ) {
	define( 'POJO_A11Y_DEVELOPMENT_MODE', false );
}

if ( ! defined( 'POJO_A11Y_VERSION' ) ) {
	$pojo_a11y_ver = POJO_A11Y_VERSION_FALLBACK;

	// get_file_data() is a WordPress function; it may be unavailable in bare
	// PHPUnit or other non-WordPress contexts. Degrade to the fallback rather
	// than fatal.
	if ( function_exists( 'get_file_data' ) ) {
		$pojo_a11y_meta = get_file_data( __FILE__, [ 'Version' => 'Version' ] );
		if ( ! empty( $pojo_a11y_meta['Version'] ) ) {
			$pojo_a11y_ver = $pojo_a11y_meta['Version'];
		}
	}

	define( 'POJO_A11Y_VERSION', $pojo_a11y_ver );
	unset( $pojo_a11y_ver, $pojo_a11y_meta );
}

define( 'POJO_A11Y__FILE__', __FILE__ );
define( 'POJO_A11Y_BASE', plugin_basename( POJO_A11Y__FILE__ ) );
define( 'POJO_A11Y_URL', plugins_url( '/', POJO_A11Y__FILE__ ) );
define( 'POJO_A11Y_ASSETS_PATH', plugin_dir_path( POJO_A11Y__FILE__ ) . 'assets/' );
define( 'POJO_A11Y_ASSETS_URL', POJO_A11Y_URL . 'assets/' );
define( 'POJO_A11Y_CUSTOMIZER_OPTIONS', 'pojo_a11y_customizer_options' );
define( 'POJO_A11Y_COLOR_MODE_OPTION', 'pojo_a11y_color_text_or_picker' );

final class Pojo_Accessibility {

	/**
	 * @var Pojo_Accessibility The one true Pojo_Accessibility
	 * @since 1.0.0
	 */
	public static $instance = null;

	/**
	 * @var Pojo_A11y_Frontend
	 */
	public $frontend;

	/**
	 * @var Pojo_A11y_Customizer
	 */
	public $customizer;

	/**
	 * @var Pojo_A11y_Settings
	 */
	public $settings;

	/**
	 * @var Pojo_A11y_Admin_UI
	 */
	public $admin_ui;

	public function load_textdomain() {
		load_plugin_textdomain( 'pojo-accessibility' );
	}

	/**
	 * Throw error on object clone
	 *
	 * The whole idea of the singleton design pattern is that there is a single
	 * object therefore, we don't want the object to be cloned.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function __clone() {
		// Cloning instances of the class is forbidden
		_doing_it_wrong( __FUNCTION__, __( 'Cheatin&#8217; huh?', 'pojo-accessibility' ), '1.0.0' );
	}

	/**
	 * Disable unserializing of the class
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function __wakeup() {
		// Unserializing instances of the class is forbidden
		_doing_it_wrong( __FUNCTION__, __( 'Cheatin&#8217; huh?', 'pojo-accessibility' ), '1.0.0' );
	}

	/**
	 * @return Pojo_Accessibility
	 */
	public static function instance() {
		if ( is_null( self::$instance ) ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	public function bootstrap() {
		require 'includes/pojo-a11y-frontend.php';
		require 'includes/pojo-a11y-customizer.php';
		require 'includes/pojo-a11y-settings.php';
		require 'includes/pojo-a11y-admin-ui.php';

		$this->frontend   = new Pojo_A11y_Frontend();
		$this->customizer = new Pojo_A11y_Customizer();
		$this->settings   = new Pojo_A11y_Settings();
		$this->admin_ui   = new Pojo_A11y_Admin_UI();
	}

	public function backwards_compatibility() {
		// The customizer is instantiated during bootstrap() on "init". Guard
		// against it being unavailable (e.g. bootstrap never ran) so a
		// migration can never fatal the admin.
		if ( ! $this->customizer instanceof Pojo_A11y_Customizer ) {
			return;
		}

		if ( false === get_option( POJO_A11Y_CUSTOMIZER_OPTIONS, false ) ) {
			$customizer_fields = $this->customizer->get_customizer_fields();
			$options           = [];
			$mods              = get_theme_mods();
			foreach ( $customizer_fields as $field ) {
				if ( isset( $mods[ $field['id'] ] ) ) {
					$options[ $field['id'] ] = $mods[ $field['id'] ];
				} else {
					$options[ $field['id'] ] = $field['std'];
				}
			}
			update_option( POJO_A11Y_CUSTOMIZER_OPTIONS, $options );
		}
	}

	public function setup_update_checker() {
		// Graceful degradation: if the bundled updater module is missing
		// (broken deploy, partial zip) or WordPress is too old to load it,
		// skip the update check rather than fataling the whole plugin.
		if ( ! class_exists( 'YahnisElsts\PluginUpdateChecker\v5\PucFactory' ) ) {
			return;
		}

		$update_checker = PucFactory::buildUpdateChecker(
			'https://github.com/accessiblepixel/oneclickaccessibility2-fork/',
			POJO_A11Y__FILE__,
			'oneclickaccessibility'
		);

		if ( POJO_A11Y_DEVELOPMENT_MODE ) {
			// Development channel: track the "dev" branch.
			$update_checker->setBranch( 'dev' );
		} else {
			// Release channel: use GitHub releases/tags and prefer
			// release assets (attached zip files) over auto-generated
			// source archives.
			$update_checker->getVcsApi()->enableReleaseAssets( '/\.zip($|[?&#])/i' );
		}
	}

	private function __construct() {
		add_action( 'init', [ &$this, 'bootstrap' ] );
		add_action( 'plugins_loaded', [ &$this, 'setup_update_checker' ] );
		add_action( 'admin_init', [ &$this, 'backwards_compatibility' ] );
		add_action( 'plugins_loaded', [ &$this, 'load_textdomain' ] );
	}
}

Pojo_Accessibility::instance();
