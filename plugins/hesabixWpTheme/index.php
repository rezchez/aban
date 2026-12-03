<?php
/**
 * قالب اصلی — تک‌ستون وقتی سایدبار خالی است
 *
 * @package Hesabix2
 */

get_header();

$layout_class = hesabix2_has_sidebar() ? 'layout-wrap layout--with-sidebar' : 'layout-wrap layout--single';
?>

<div class="<?php echo esc_attr($layout_class); ?>">
    <main class="site-main layout-main">
        <div class="container">
            <?php if (have_posts()) : ?>
                <?php while (have_posts()) : the_post(); ?>
                    <article>
                        <h2><a href="<?php the_permalink(); ?>"><?php the_title(); ?></a></h2>
                        <?php the_excerpt(); ?>
                    </article>
                <?php endwhile; ?>
            <?php else : ?>
                <p>محتوایی یافت نشد.</p>
            <?php endif; ?>
        </div>
    </main>
    <?php if (hesabix2_has_sidebar()) : ?>
        <aside class="layout-sidebar" role="complementary">
            <?php dynamic_sidebar('sidebar-1'); ?>
        </aside>
    <?php endif; ?>
</div>

<?php
get_footer();
