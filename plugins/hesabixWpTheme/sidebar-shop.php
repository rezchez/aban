<?php
/**
 * نوار کناری ویجت فروشگاه (فراخوان از WooCommerce یا قالب).
 *
 * @package Aban2
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! is_active_sidebar( 'aban2-shop-sidebar' ) ) {
	return;
}

dynamic_sidebar( 'aban2-shop-sidebar' );
