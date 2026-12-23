<?php
/**
 * هسته افزونه.
 *
 * @package AbanChat
 */

defined( 'ABSPATH' ) || exit;

require_once ABAN_CHAT_PATH . 'includes/class-aban-chat-admin.php';
require_once ABAN_CHAT_PATH . 'includes/class-aban-chat-frontend.php';

/**
 * Singleton اصلی.
 */
final class Aban_Chat {

	/**
	 * @var Aban_Chat|null
	 */
	private static $instance = null;

	/**
	 * @return Aban_Chat
	 */
	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	private function __construct() {
		if ( is_admin() ) {
			new Aban_Chat_Admin();
		}
		new Aban_Chat_Frontend();
	}
}
