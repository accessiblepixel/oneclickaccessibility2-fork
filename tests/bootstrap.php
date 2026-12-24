<?php
/**
 * PHPUnit bootstrap file for WordPress plugin tests.
 *
 * Detects whether the WordPress test library is already installed
 * (via WP_TESTS_DIR or the Docker test setup) and, if not, installs
 * it automatically using bin/install-wp-tests.sh.
 */

$_tests_dir = getenv( 'WP_TESTS_DIR' );

if ( ! $_tests_dir ) {
	$_tests_dir = '/tmp/wordpress-tests-lib';
}

// Install the WP test suite automatically if it is missing.
if ( ! file_exists( $_tests_dir . '/includes/functions.php' ) ) {
	$_db_host = getenv( 'WORDPRESS_DB_HOST' );
	if ( ! $_db_host ) {
		$_db_host = '127.0.0.1';
	}
	// Normalise "host:port" style values (e.g. from Docker).
	if ( false !== strpos( $_db_host, ':' ) ) {
		list( $_db_host ) = explode( ':', $_db_host, 2 );
	}

	$_db_user    = getenv( 'WORDPRESS_DB_USER' ) ? getenv( 'WORDPRESS_DB_USER' ) : 'root';
	$_db_pass    = getenv( 'WORDPRESS_DB_PASSWORD' ) ? getenv( 'WORDPRESS_DB_PASSWORD' ) : '';
	$_db_name    = getenv( 'WP_TESTS_DB_NAME' ) ? getenv( 'WP_TESTS_DB_NAME' ) : 'wordpress_test';
	$_wp_version = getenv( 'WP_VERSION' ) ? getenv( 'WP_VERSION' ) : 'latest';

	$_script = dirname( __DIR__ ) . '/bin/install-wp-tests.sh';

	if ( file_exists( $_script ) ) {
		// phpcs:ignore WordPress.PHP.DirectlyExecutingExecutable
		$_return = 0;
		// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.system_calls_exec
		exec(
			escapeshellcmd(
				'bash ' . $_script . ' ' .
				escapeshellarg( $_db_name ) . ' ' .
				escapeshellarg( $_db_user ) . ' ' .
				escapeshellarg( $_db_pass ) . ' ' .
				escapeshellarg( $_db_host ) . ' ' .
				escapeshellarg( $_wp_version )
			),
			$_output,
			$_return
		);

		if ( 0 !== $_return ) {
			fwrite( STDERR, "Failed to install WordPress test suite:\n" . implode( "\n", $_output ) . "\n" );
			exit( 1 );
		}
	}
}

/**
 * Change PLUGIN_FILE env in phpunit.xml
 */
define( 'PLUGIN_FILE', getenv( 'PLUGIN_FILE' ) );
define( 'PLUGIN_FOLDER', basename( dirname( __DIR__ ) ) );
define( 'PLUGIN_PATH', PLUGIN_FOLDER . '/' . PLUGIN_FILE );

// Activates this plugin in WordPress so it can be tested.
$GLOBALS['wp_tests_options'] = array(
	'active_plugins' => array( PLUGIN_PATH ),
);

require_once $_tests_dir . '/includes/functions.php';

tests_add_filter(
	'muplugins_loaded',
	function () {
		// Manually load plugin
		require dirname( __DIR__ ) . '/' . PLUGIN_FILE;
	}
);

// Removes all sql tables on shutdown
// Do this action last
tests_add_filter( 'shutdown', 'drop_tables', 999999 );

require $_tests_dir . '/includes/bootstrap.php';
