<?php
/**
 * قالب مرکزی ووکامرس — فروشگاه، دسته‌ها، تک‌محصول (woocommerce_content).
 *
 * @package Aban2
 */

defined( 'ABSPATH' ) || exit;

get_header();

if ( ! function_exists( 'aban2_is_woocommerce_active' ) || ! aban2_is_woocommerce_active() ) {
	while ( have_posts() ) :
		the_post();
		the_content();
	endwhile;
	get_footer();
	return;
}

$with_sidebar  = aban2_wc_show_shop_sidebar_column();
$breadcrumb    = aban2_wc_breadcrumb_args();
$grid_modifier = $with_sidebar ? 'aban-wc__grid--with-sidebar' : 'aban-wc__grid--solo';

?>
<div id="woocommerce-primary" class="aban-wc page-wrap woocommerce">
	<div class="page-outer">
		<div class="aban-wc__shell max-w-none mx-auto">
			<?php woocommerce_breadcrumb( $breadcrumb ); ?>

			<div class="aban-wc__grid <?php echo esc_attr( $grid_modifier ); ?>">
				<?php
				if ( $with_sidebar && is_rtl() ) :
					aban2_wc_render_sidebar();
					aban2_wc_render_main_column();
				else :
					aban2_wc_render_main_column();
					aban2_wc_render_sidebar();
				endif;
				?>
			</div>
		</div>
	</div>
</div>
<?php
get_footer();
