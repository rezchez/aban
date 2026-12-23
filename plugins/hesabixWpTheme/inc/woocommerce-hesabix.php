<?php
/**
 * ادغام ووکامرس با Aban2 — فقط وقتی افزونه فعال است.
 *
 * @package Aban2
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * آیا ووکامرس در دسترس است؟
 */
function aban2_is_woocommerce_active() {
	return class_exists( 'WooCommerce', false );
}

/**
 * صفحات برگهٔ وردپرس که بدنهٔ مختصر دارند (سبد، پرداخت، حساب).
 */
function aban2_wc_is_secondary_page_layout() {
	if ( ! aban2_is_woocommerce_active() ) {
		return false;
	}
	return function_exists( 'is_cart' ) && ( is_cart() || is_checkout() || is_account_page() );
}

/**
 * نمایش ستون کناری فقط در فروشگاه و آرشیوهای محصول؛ نه PDP، نه صفحات فرعی.
 */
function aban2_wc_show_shop_sidebar_column() {
	if ( ! aban2_is_woocommerce_active() || ! is_active_sidebar( 'aban2-shop-sidebar' ) ) {
		return false;
	}
	if ( function_exists( 'is_cart' ) && ( is_cart() || is_checkout() || is_account_page() ) ) {
		return false;
	}
	if ( function_exists( 'is_product' ) && is_product() ) {
		return false;
	}
	if ( function_exists( 'is_product_taxonomy' ) && is_product_taxonomy() ) {
		return true;
	}
	if ( function_exists( 'is_shop' ) && is_shop() ) {
		return true;
	}
	if ( function_exists( 'is_post_type_archive' ) && is_post_type_archive( 'product' ) ) {
		return true;
	}
	return false;
}

/**
 * پشتیبانی تم و گالری محصول.
 */
function aban2_wc_setup_theme() {
	if ( ! aban2_is_woocommerce_active() ) {
		return;
	}
	add_theme_support( 'woocommerce' );
	add_theme_support( 'wc-product-gallery-zoom' );
	add_theme_support( 'wc-product-gallery-lightbox' );
	add_theme_support( 'wc-product-gallery-slider' );
}
add_action( 'after_setup_theme', 'aban2_wc_setup_theme', 11 );

/**
 * استایل‌های پیش‌فرض ووکامرس غیرفعال — قالب استایل اختصاصی دارد.
 */
function aban2_wc_dequeue_plugin_styles( $styles ) {
	if ( ! aban2_is_woocommerce_active() ) {
		return $styles;
	}
	return array();
}
add_filter( 'woocommerce_enqueue_styles', 'aban2_wc_dequeue_plugin_styles' );

/**
 * حذف لفاف‌های پیش‌فرض و نان‌ریزهٔ جایگزین با قالب aban2 (در woocommerce.php فراخوانی دستی).
 */
function aban2_wc_remove_default_wrappers() {
	if ( ! aban2_is_woocommerce_active() ) {
		return;
	}
	remove_action( 'woocommerce_before_main_content', 'woocommerce_output_content_wrapper', 10 );
	remove_action( 'woocommerce_after_main_content', 'woocommerce_output_content_wrapper_end', 10 );
	remove_action( 'woocommerce_before_main_content', 'woocommerce_breadcrumb', 20 );
}
add_action( 'wp', 'aban2_wc_remove_default_wrappers', 5 );

/**
 * بارگذاری استایل اختصاصی فروشگاه.
 */
function aban2_wc_enqueue_assets() {
	if ( ! aban2_is_woocommerce_active() ) {
		return;
	}

	$dir = get_template_directory();
	$url = get_template_directory_uri();

	$file_css = $dir . '/assets/css/woocommerce.css';
	wp_enqueue_style(
		'aban2-woocommerce',
		$url . '/assets/css/woocommerce.css',
		array( 'aban2-style' ),
		file_exists( $file_css ) ? (string) filemtime( $file_css ) : '1.0.1'
	);

	$file_js = $dir . '/assets/js/woocommerce-front.js';
	if ( file_exists( $file_js ) ) {
		$deps = array( 'jquery' );
		if ( wp_script_is( 'wc-cart-fragments', 'registered' ) ) {
			$deps[] = 'wc-cart-fragments';
		}
		wp_enqueue_script(
			'aban2-wc-front',
			$url . '/assets/js/woocommerce-front.js',
			$deps,
			(string) filemtime( $file_js ),
			true
		);
	}
}
add_action( 'wp_enqueue_scripts', 'aban2_wc_enqueue_assets', 110 );

/**
 * کلاس بدنهٔ صفحات ووکامرس.
 *
 * @param string[] $classes کلاس‌ها.
 * @return string[]
 */
function aban2_wc_body_classes( $classes ) {
	if ( ! aban2_is_woocommerce_active() ) {
		return $classes;
	}

	if ( aban2_wc_is_secondary_page_layout() ) {
		$classes[] = 'aban-wc-secondary-page';
	}

	if ( function_exists( 'is_woocommerce' ) && is_woocommerce() ) {
		$classes[] = 'woocommerce aban-woocommerce';
	} elseif ( is_singular( 'product' ) || ( function_exists( 'is_shop' ) && is_shop() ) ) {
		$classes[] = 'woocommerce aban-woocommerce';
	}

	if ( aban2_wc_show_shop_sidebar_column() ) {
		$classes[] = 'aban-wc-with-sidebar';
	}

	if ( function_exists( 'is_cart' ) && is_cart() ) {
		$classes[] = 'aban-wc-cart';
	}
	if ( function_exists( 'is_checkout' ) && is_checkout() ) {
		$classes[] = 'aban-wc-checkout';
	}
	if ( function_exists( 'is_account_page' ) && is_account_page() ) {
		$classes[] = 'aban-wc-account';
	}
	if ( function_exists( 'is_product' ) && is_product() ) {
		$classes[] = 'aban-wc-single-product';
	}

	if ( function_exists( 'is_shop' ) && is_shop() ) {
		$classes[] = 'aban-wc-shop-archive';
	}
	if ( function_exists( 'is_product_taxonomy' ) && is_product_taxonomy() ) {
		$classes[] = 'aban-wc-shop-archive';
	}
	if ( function_exists( 'is_post_type_archive' ) && is_post_type_archive( 'product' ) ) {
		$classes[] = 'aban-wc-shop-archive';
	}

	return $classes;
}
add_filter( 'body_class', 'aban2_wc_body_classes' );

/**
 * تعداد ستون‌های گرید آرشیو (ریسپانسیو از CSS کنترل می‌شود؛ این عدد پایه است).
 *
 * @return int ستون‌ها.
 */
function aban2_wc_loop_columns() {
	return (int) apply_filters( 'aban2_wc_shop_columns', 3 );
}

/**
 * ستون آرشیو.
 *
 * @return int
 */
function aban2_wc_product_columns() {
	return aban2_wc_loop_columns();
}
add_filter( 'loop_shop_columns', 'aban2_wc_product_columns', 20 );

/**
 * ستون اصلی محتوای WooCommerce در woocommerce.php.
 */
function aban2_wc_render_main_column() {
	?>
	<main id="woocommerce-main" class="aban-wc__main" role="main">
		<div class="page-card aban-wc__card">
			<?php
			/**
			 * woocommerce_before_main_content — شامل دادهٔ ساختاری بدون لفاف پیش‌فرض تم.
			 */
			do_action( 'woocommerce_before_main_content' );

			woocommerce_content();

			do_action( 'woocommerce_after_main_content' );
			?>
		</div>
	</main>
	<?php
}

/**
 * رندر ستون کناری ویجت فروشگاه.
 */
function aban2_wc_render_sidebar() {
	if ( ! aban2_wc_show_shop_sidebar_column() ) {
		return;
	}

	echo '<aside class="aban-wc__sidebar sticky top-28 self-start" aria-label="' . esc_attr__( 'فیلتر و ابزارهای فروشگاه', 'aban2' ) . '" role="complementary">';
	echo '<div class="aban-wc__sidebar-inner">';
	get_sidebar( 'shop' );
	echo '</div></aside>';
}

/**
 * قطعه HTML نشانٔ تعداد سبد برای AJAX fragments ووکامرس.
 *
 * @return string
 */
function aban2_wc_get_cart_count_badge_html() {
	if ( ! aban2_is_woocommerce_active() || null === WC()->cart ) {
		return '';
	}
	$count = WC()->cart->get_cart_contents_count();
	if ( $count < 1 ) {
		return '';
	}

	return sprintf(
		'<span class="aban-wc-header-cart__badge aban-wc-header-cart__badge--count" aria-hidden="true">%s</span>',
		esc_html( number_format_i18n( min( $count, 99 ) ) . ( $count > 99 ? '+' : '' ) )
	);
}

/**
 * بدنهٔ مینی‌سبد (محتوایی که با AJAX بازتولید می‌شود — بدون لفاف خارجی قطعهٔ replace).
 *
 * @return string
 */
function aban2_wc_get_mini_cart_inner_markup() {
	ob_start();

	echo '<div class="aban-wc-mini-cart__frag aban-wc-mini-cart__frag--inner">';
	woocommerce_mini_cart();
	echo '</div>';

	return ob_get_clean();
}

/**
 * ناحیهٔ سبد در هدر: دکمه کشوی مینی‌سبد + لینک سریع (فقط lg+).
 */
function aban2_wc_render_header_cart() {
	if ( ! aban2_is_woocommerce_active() ) {
		return;
	}

	$cart_url     = wc_get_cart_url();
	$checkout_url = wc_get_checkout_url();
	$qty          = ( WC()->cart && ! WC()->cart->is_empty() ) ? WC()->cart->get_cart_contents_count() : 0;

	?>

	<div class="aban-wc-mini-cart-wrap hidden lg:flex items-center shrink-0 relative">
		<button
			type="button"
			class="aban-wc-mini-cart__trigger flex items-center justify-center gap-2 relative rounded-xl border border-slate-200/90 bg-white hover:bg-light-50 hover:border-brand-200 text-slate-700 hover:text-brand-600 transition-all duration-200 px-3 py-2 min-h-[2.625rem] cursor-pointer"
			id="aban-wc-mini-cart-trigger"
			aria-expanded="false"
			aria-haspopup="dialog"
			aria-controls="aban-wc-mini-cart-panel"
			aria-label="<?php echo esc_attr__( 'سبد خرید — باز کردن پیش‌نمایش', 'aban2' ); ?>"
		>
			<span class="aban-wc-header-cart__icon" aria-hidden="true">
				<svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"/><path stroke-linecap="round" stroke-linejoin="round" d="M9 21a1 1 0 100-2 1 1 0 000 2zm6 0a1 1 0 100-2 1 1 0 000 2z"/></svg>
			</span>
			<span class="aban-wc-header-cart__counts text-sm font-semibold tabular-nums aban-wc-fragment-desktop"><?php echo aban2_wc_get_cart_count_badge_html(); ?></span>
		</button>

		<div
			class="aban-wc-mini-cart-panel rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/12 ring-1 ring-black/5 z-[120]"
			id="aban-wc-mini-cart-panel"
			role="dialog"
			aria-label="<?php echo esc_attr__( 'پیش‌نمایش سبد خرید', 'aban2' ); ?>"
			aria-modal="false"
			hidden
		>
			<div class="aban-wc-mini-cart-panel__head flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 bg-gradient-to-l from-brand-500/12 via-transparent to-accent-500/8">
				<span class="text-sm font-bold text-slate-800"><?php esc_html_e( 'سبد شما', 'aban2' ); ?></span>
				<?php if ( $qty > 0 ) : ?>
					<span class="aban-wc-mini-cart-panel__pill text-xs font-semibold tabular-nums px-2.5 py-1 rounded-full bg-brand-500 text-white"><?php echo esc_html( sprintf( __( '%s قلم', 'aban2' ), number_format_i18n( $qty ) ) ); ?></span>
				<?php else : ?>
					<span class="aban-wc-mini-cart-panel__pill aban-wc-mini-cart-panel__pill--empty inline-block min-h-[1.5rem]" aria-hidden="true"></span>
				<?php endif; ?>
			</div>
			<div class="aban-wc-mini-cart-panel__body max-h-[min(70vh,28rem)] overflow-y-auto overscroll-contain px-3 py-2">
				<div class="aban-wc-mini-cart__ajax"><?php echo aban2_wc_get_mini_cart_inner_markup(); ?></div>
			</div>
			<div class="aban-wc-mini-cart-panel__foot flex gap-2 p-3 border-t border-slate-100 bg-slate-50/90">
				<a href="<?php echo esc_url( $cart_url ); ?>" class="flex-1 text-center text-xs sm:text-sm font-semibold px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-600 transition no-underline">
					<?php esc_html_e( 'مشاهده سبد', 'aban2' ); ?>
				</a>
				<a href="<?php echo esc_url( $checkout_url ); ?>" class="flex-1 text-center text-xs sm:text-sm font-semibold px-3 py-2.5 rounded-xl bg-gradient-to-l from-brand-500 to-brand-600 text-white shadow-md shadow-brand-500/25 hover:shadow-lg transition no-underline">
					<?php esc_html_e( 'پرداخت', 'aban2' ); ?>
				</a>
			</div>
		</div>

	</div>
	<?php
}

/**
 * لینک سبد در دراور موبایل.
 */
function aban2_wc_render_mobile_cart_link() {
	if ( ! aban2_is_woocommerce_active() ) {
		return;
	}

	$url = wc_get_cart_url();
	?>

	<a href="<?php echo esc_url( $url ); ?>" class="aban-mobile-link aban-wc-mobile-cart flex items-center gap-3 py-4 px-4 rounded-xl text-slate-700 hover:text-brand-600 hover:bg-light-100 font-medium transition">
		<span class="aban-wc-header-cart__icon flex-shrink-0" aria-hidden="true">
			<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"/><path stroke-linecap="round" stroke-linejoin="round" d="M9 21a1 1 0 100-2 1 1 0 000 2zm6 0a1 1 0 100-2 1 1 0 000 2z"/></svg>
		</span>
		<span><?php esc_html_e( 'سبد خرید', 'aban2' ); ?></span>
		<span class="aban-wc-mobile-cart__badge ms-auto text-sm aban-wc-fragment-mobile"><?php echo aban2_wc_get_cart_count_badge_html(); ?></span>
	</a>
	<?php
}

/**
 * به‌روزرسانی قطعات سبد پس از AJAX.
 *
 * @param array<string, string> $fragments قطعات موجود.
 * @return array<string, string>
 */
function aban2_wc_add_cart_fragments( $fragments ) {
	if ( ! aban2_is_woocommerce_active() ) {
		return $fragments;
	}

	$b = aban2_wc_get_cart_count_badge_html();

	$fragments['.aban-wc-fragment-desktop'] = sprintf(
		'<span class="aban-wc-header-cart__counts text-sm font-semibold tabular-nums aban-wc-fragment-desktop">%s</span>',
		$b
	);
	$fragments['.aban-wc-fragment-mobile'] = sprintf(
		'<span class="aban-wc-mobile-cart__badge ms-auto text-sm aban-wc-fragment-mobile">%s</span>',
		$b
	);

	$qty = WC()->cart && ! WC()->cart->is_empty() ? WC()->cart->get_cart_contents_count() : 0;

	if ( $qty > 0 ) {
		$fragments['.aban-wc-mini-cart-panel__pill'] = sprintf(
			'<span class="aban-wc-mini-cart-panel__pill text-xs font-semibold tabular-nums px-2.5 py-1 rounded-full bg-brand-500 text-white">%s</span>',
			esc_html( sprintf( __( '%s قلم', 'aban2' ), number_format_i18n( $qty ) ) )
		);
	} else {
		$fragments['.aban-wc-mini-cart-panel__pill'] =
			'<span class="aban-wc-mini-cart-panel__pill aban-wc-mini-cart-panel__pill--empty inline-block min-h-[1.5rem]" aria-hidden="true"></span>';
	}

	$fragments['.aban-wc-mini-cart__ajax'] = sprintf(
		'<div class="aban-wc-mini-cart__ajax">%s</div>',
		aban2_wc_get_mini_cart_inner_markup()
	);

	return $fragments;
}
add_filter( 'woocommerce_add_to_cart_fragments', 'aban2_wc_add_cart_fragments' );

/**
 * آرایهٔ نان‌محلی فروشگاه (یکپارچه با woocommerce.php و برگه‌های ثانویه).
 *
 * @return array<string, string>
 */
function aban2_wc_breadcrumb_args() {
	return array(
		'delimiter'   => '<span class="aban-wc-bc-sep" aria-hidden="true">›</span>',
		'wrap_before' => '<nav class="woocommerce-breadcrumb aban-wc-breadcrumb-nav" aria-label="' . esc_attr__( 'مسیر دسترسی', 'aban2' ) . '"><div class="aban-wc-breadcrumb__trail">',
		'wrap_after'  => '</div></nav>',
		'before'      => '',
		'after'       => '',
		'home'        => __( 'خانه', 'aban2' ),
	);
}

/**
 * ویجت ناحیهٔ کناری آرشیو فروشگاه.
 */
function aban2_wc_register_shop_sidebar_region() {
	if ( ! aban2_is_woocommerce_active() ) {
		return;
	}

	register_sidebar(
		array(
			'name'          => __( 'فروشگاه — ستون کناری', 'aban2' ),
			'id'            => 'aban2-shop-sidebar',
			'description'   => __( 'فیلترها، جستجو و ویجت‌های دستهٔ محصول؛ فقط در صفحهٔ فروشگاه و دسته‌ها نشان داده می‌شود.', 'aban2' ),
			'before_widget' => '<div id="%1$s" class="aban-wc-widget widget %2$s">',
			'after_widget'  => '</div>',
			'before_title'  => '<p class="aban-wc-widget__title widget-title">',
			'after_title'   => '</p>',
		)
	);
}
add_action( 'widgets_init', 'aban2_wc_register_shop_sidebar_region', 15 );
