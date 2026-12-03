<?php
/**
 * قالب پایه AnsPress — سازگار با hesabix2
 *
 * @package Hesabix2
 * @subpackage AnsPress
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

get_header();
?>

<main id="primary" class="site-main anspress-main">
	<div class="anspress-wrap max-w-6xl mx-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-6">
		<?php
		while ( have_posts() ) :
			the_post();
			the_content();
		endwhile;
		?>
	</div>
</main>

<?php
get_footer();
