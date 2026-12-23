<?php
/**
 * حذف تنظیمات هنگام حذف افزونه.
 *
 * @package AbanChat
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

delete_option( 'aban_chat_options' );
delete_site_transient( 'aban_chat_update_manifest' );
delete_site_transient( 'aban_chat_update_info' );
