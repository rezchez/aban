<?php
/**
 * مشتریان ووکامرس و وضعیت همگام‌سازی آبان
 *
 * @package    Aban_V2
 */

if (!defined('WPINC')) {
	die;
}
?>

<div class="wrap aban-v2-wrap aban-v2-customers-page">
	<h1><?php echo esc_html(get_admin_page_title()); ?></h1>

	<?php if (!get_option('aban_v2_enabled')) : ?>
		<div class="notice notice-warning"><p><?php esc_html_e('افزونه آبان غیرفعال است. آن را از تنظیمات فعال کنید.', 'aban-v2'); ?></p></div>
	<?php endif; ?>

	<div class="aban-v2-card aban-v2-customers-help">
		<p>
			<?php esc_html_e('لیست کاربران با نقش مشتری/مشترک فروشگاه را می‌بینید. از اینجا می‌توانید هر مشتری را به شخص در آبان بفرستید یا به‌روز کنید؛ اگر نگاشت از قبل موجود باشد، به‌روزرسانی می‌شود وگرنه شخص جدید ساخته می‌شود.', 'aban-v2'); ?>
		</p>
		<ul class="aban-v2-connection-notes-list" style="margin-top:8px;">
			<li><?php esc_html_e('خریدهای مهمان در این لیست نیستند؛ همگام‌سازی مهمان‌ها از مسیر سفارش انجام می‌شود.', 'aban-v2'); ?></li>
			<li><?php esc_html_e('در صورت ناهم‌خوانی واحد پول فروشگاه با تنظیمات ارز آبان، همگام‌سازی ممکن است متوقف شود؛ پیغام خطا نشان داده می‌شود.', 'aban-v2'); ?></li>
		</ul>
	</div>

	<div class="aban-v2-customers-toolbar aban-v2-card" style="margin:12px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
		<button type="button" class="button button-primary" id="aban-v2-customers-bulk-sync" <?php disabled(!get_option('aban_v2_enabled')); ?>>
			<?php esc_html_e('همگام‌سازی انتخاب‌شده‌ها با آبان', 'aban-v2'); ?>
		</button>
		<span class="description" id="aban-v2-customers-selection-hint"><?php esc_html_e('ابتدا مشتریان را با چک‌باکس انتخاب کنید.', 'aban-v2'); ?></span>
	</div>
	<div id="aban-v2-customers-ajax-feedback" class="aban-v2-orders-feedback aban-v2-customers-feedback" aria-live="polite"></div>

	<form method="get" action="<?php echo esc_url(admin_url('admin.php')); ?>">
		<input type="hidden" name="page" value="aban-v2-customers" />
		<?php $list_table->prepare_items(); ?>
		<?php $list_table->search_box(__('جستجو', 'aban-v2'), 'aban-v2-customer-search'); ?>
		<?php $list_table->display(); ?>
	</form>
</div>
