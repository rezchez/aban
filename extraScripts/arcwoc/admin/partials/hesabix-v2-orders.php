<?php
/**
 * فهرست سفارش‌ها — وضعیت آبان، ارسال دسته‌ای، توقف همگام خودکار
 *
 * @package    Aban_V2
 */

if (!defined('WPINC')) {
	die;
}
?>

<div class="wrap aban-v2-wrap aban-v2-orders-page">
	<h1><?php echo esc_html(get_admin_page_title()); ?></h1>

	<?php
	if (class_exists('Aban_V2_Marketplace_License')) {
		Aban_V2_Marketplace_License::render_admin_notices('orders');
	}
	?>

	<?php if (!get_option('aban_v2_enabled')) : ?>
		<div class="notice notice-warning"><p><?php esc_html_e('افزونه آبان غیرفعال است. آن را از تنظیمات فعال کنید.', 'aban-v2'); ?></p></div>
	<?php endif; ?>

	<div class="aban-v2-card aban-v2-orders-help">
		<p>
			<?php esc_html_e('از اینجا می‌توانید سفارش‌ها را به‌صورت دستی به آبان بفرستید یا به‌روز کنید، ارسال را لغو کنید، و در صورت ویرایش دستی فاکتور در آبان، همگام‌سازی خودکار ووکامرس را برای همان سفارش متوقف کنید.', 'aban-v2'); ?>
		</p>
		<ul class="aban-v2-connection-notes-list" style="margin-top:8px;">
			<li><?php esc_html_e('«توقف خودکار» فقط رویدادهای خودکار (چک‌اوت، پرداخت، تغییر وضعیت و صف پس‌زمینه) را رد می‌کند؛ دکمهٔ ارسال دستی همچنان کار می‌کند.', 'aban-v2'); ?></li>
			<li><?php esc_html_e('با «از سرگیری خودکار»، در چرخهٔ بعدی دوباره همان قوانین تنظیمات افزونه اعمال می‌شود؛ در صورت ویرایش دستی در آبان، ممکن است دادهٔ ووکامرس فاکتور را بازنویسی کند.', 'aban-v2'); ?></li>
			<li><?php esc_html_e('«لغو ارسال» فاکتور را در آبان حذف می‌کند (در صورت پذیرش API). اسناد جانبی بسته به قوانین آبان است.', 'aban-v2'); ?></li>
			<li><?php esc_html_e('ستون «سود» همان سود نهایی فاکتور در آبان است و پس از همگام‌سازی یا با دکمهٔ تازه‌سازی به‌روز می‌شود.', 'aban-v2'); ?></li>
		</ul>
	</div>

	<div class="aban-v2-orders-toolbar aban-v2-card" style="margin:12px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
		<button type="button" class="button button-primary" id="aban-v2-bulk-sync" <?php disabled(!get_option('aban_v2_enabled')); ?>>
			<?php esc_html_e('ارسال / به‌روزرسانی انتخاب‌شده‌ها', 'aban-v2'); ?>
		</button>
		<button type="button" class="button" id="aban-v2-bulk-profit" <?php disabled(!get_option('aban_v2_enabled')); ?>>
			<?php esc_html_e('دریافت سود انتخاب‌شده‌ها', 'aban-v2'); ?>
		</button>
		<button type="button" class="button" id="aban-v2-bulk-unsync" <?php disabled(!get_option('aban_v2_enabled')); ?>>
			<?php esc_html_e('لغو ارسال انتخاب‌شده‌ها', 'aban-v2'); ?>
		</button>
		<span class="description" id="aban-v2-orders-selection-hint"><?php esc_html_e('ابتدا سفارش‌ها را با چک‌باکس انتخاب کنید.', 'aban-v2'); ?></span>
	</div>
	<div id="aban-v2-orders-ajax-feedback" class="aban-v2-orders-feedback" aria-live="polite"></div>

	<form method="get" action="<?php echo esc_url(admin_url('admin.php')); ?>">
		<input type="hidden" name="page" value="aban-v2-orders" />
		<?php $list_table->prepare_items(); ?>
		<?php $list_table->display(); ?>
	</form>
</div>
