<?php
/**
 * Plugin Name:       Aban Web Chat
 * Plugin URI:        https://hesabix.ir
 * Description:       اتصال سایت وردپرس به چت وب CRM آبان؛ ارتباط بازدیدکننده با کسب‌وکار از طریق API عمومی.
 * Version:           1.1.72
 * Requires at least: 5.8
 * Requires PHP:      7.4
 * Author:            Aban
 * License:           GPL v2 or later
 * Text Domain:       aban-chat
 * Domain Path:       /languages
 *
 * @package AbanChat
 */

defined( 'ABSPATH' ) || exit;

define( 'ABAN_CHAT_VERSION', '1.1.72' );
define( 'ABAN_CHAT_FILE', __FILE__ );
define( 'ABAN_CHAT_PATH', plugin_dir_path( __FILE__ ) );
define( 'ABAN_CHAT_URL', plugin_dir_url( __FILE__ ) );

/**
 * به‌روزرسانی: نسخه از فایل اصلی به‌صورت raw، بسته از archive همان شاخه (آدرس ثابت).
 * اختیاری: ABAN_CHAT_UPDATE_MANIFEST_URL برای مانیفست JSON (اگر خالی باشد استفاده نمی‌شود).
 * برای مخزن اختصاصی: قبل از بارگذاری این فایل در wp-config مقدار ABAN_CHAT_UPDATE_RAW_PHP_URL و ABAN_CHAT_UPDATE_ARCHIVE_ZIP_URL را تعریف کنید.
 */
if ( ! defined( 'ABAN_CHAT_UPDATE_RAW_PHP_URL' ) ) {
	define(
		'ABAN_CHAT_UPDATE_RAW_PHP_URL',
		'https://source.hesabix.ir/aban/AbanChatPlugin/raw/branch/master/aban-chat.php'
	);
}
if ( ! defined( 'ABAN_CHAT_UPDATE_ARCHIVE_ZIP_URL' ) ) {
	define(
		'ABAN_CHAT_UPDATE_ARCHIVE_ZIP_URL',
		'https://source.hesabix.ir/aban/AbanChatPlugin/archive/master.zip'
	);
}

require_once ABAN_CHAT_PATH . 'includes/class-aban-chat-updater.php';
require_once ABAN_CHAT_PATH . 'includes/class-aban-chat-debug.php';
require_once ABAN_CHAT_PATH . 'includes/class-aban-chat-hours.php';
require_once ABAN_CHAT_PATH . 'includes/class-aban-chat.php';

Aban_Chat_Debug::init();

Aban_Chat_Business_Hours::init();

Aban_Chat_Updater::init();

add_action( 'plugins_loaded', 'aban_chat_load_textdomain', 0 );

/**
 * بارگذاری فایل‌های ترجمه (.mo) از پوشه languages
 */
function aban_chat_load_textdomain() {
	load_plugin_textdomain(
		'aban-chat',
		false,
		dirname( plugin_basename( ABAN_CHAT_FILE ) ) . '/languages'
	);
}

Aban_Chat::instance();
