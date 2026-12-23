<?php
/**
 * فهرست محصولات ووکامرس و همگام‌سازی با آبان
 *
 * @package    Aban_V2
 */

if (!defined('WPINC')) {
	die;
}
?>

<div class="wrap aban-v2-wrap aban-v2-products-page">
	<h1><?php echo esc_html(get_admin_page_title()); ?></h1>

	<?php if (!get_option('aban_v2_enabled')) : ?>
		<div class="notice notice-warning"><p><?php esc_html_e('افزونه آبان غیرفعال است. آن را از تنظیمات فعال کنید.', 'aban-v2'); ?></p></div>
	<?php endif; ?>

	<div class="aban-v2-card aban-v2-products-help">
		<p>
			<?php esc_html_e('محصولات منتشرشدهٔ والد (شامل ساده و متغیر) را می‌بینید. برای هر کالا می‌توانید همگام‌سازی با آبان را دستی اجرا کنید؛ برای محصول متغیر، همهٔ واریانت‌ها در یک عملیات bulk ارسال می‌شوند.', 'aban-v2'); ?>
		</p>
		<ul class="aban-v2-connection-notes-list" style="margin-top:8px;">
			<li><?php esc_html_e('فیلتر «دارای همگام‌سازی موفق» هر محصولی را نشان می‌دهد که حداقل یک ردیف نگاشت با وضعیت «همگام شده» دارد.', 'aban-v2'); ?></li>
			<li><?php esc_html_e('فیلتر «بدون ردیف نگاشت» محصولاتی است که هنوز هیچ ردیفی در جدول نگاشت افزونه برای آن‌ها ثبت نشده است.', 'aban-v2'); ?></li>
			<li><?php esc_html_e('در صورت ناهم‌خوانی واحد پول فروشگاه با ارز فاکتور آبان، همگام‌سازی متوقف می‌شود؛ پیام خطا در خروجی عملیات نمایش داده می‌شود.', 'aban-v2'); ?></li>
		</ul>
	</div>

	<div class="aban-v2-card aban-v2-orphan-cleanup" style="margin:12px 0;">
		<h2 style="margin-top:0;"><?php esc_html_e('پاک‌سازی کالاهای یتیم (والد متغیر)', 'aban-v2'); ?></h2>
		<p class="description">
			<?php esc_html_e('اگر قبلاً محصول متغیر به‌اشتباه به‌عنوان یک کالای ساده در آبان ساخته شده، اینجا می‌توانید آن‌ها را پیدا کنید. فقط کالاهایی که در فاکتور/سند/انبار استفاده نشده‌اند حذف می‌شوند؛ در غیر این صورت فقط غیرفعال می‌شوند.', 'aban-v2'); ?>
		</p>
		<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0;">
			<button type="button" class="button" id="aban-v2-orphans-scan" <?php disabled(!get_option('aban_v2_enabled')); ?>>
				<?php esc_html_e('اسکن کاندیداها', 'aban-v2'); ?>
			</button>
			<label style="margin-inline-start:4px;">
				<input type="checkbox" id="aban-v2-orphans-include-heuristic" value="1" />
				<?php esc_html_e('شامل تشخیص نام (سطح متوسط — نیاز به تأیید)', 'aban-v2'); ?>
			</label>
		</div>
		<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0;">
			<button type="button" class="button" id="aban-v2-orphans-dry-run" disabled>
				<?php esc_html_e('پیش‌نمایش انتخاب‌شده‌ها', 'aban-v2'); ?>
			</button>
			<button type="button" class="button button-primary" id="aban-v2-orphans-cleanup" disabled>
				<?php esc_html_e('پاک‌سازی امن انتخاب‌شده‌ها', 'aban-v2'); ?>
			</button>
			<label style="margin-inline-start:4px;">
				<input type="checkbox" id="aban-v2-orphans-allow-medium" value="1" />
				<?php esc_html_e('اجازهٔ پاک‌سازی سطح متوسط', 'aban-v2'); ?>
			</label>
		</div>
		<div id="aban-v2-orphans-summary" class="description" style="margin:8px 0;"></div>
		<div id="aban-v2-orphans-table-wrap" style="overflow:auto;max-height:360px;display:none;">
			<table class="widefat striped" id="aban-v2-orphans-table">
				<thead>
					<tr>
						<td class="check-column"><input type="checkbox" id="aban-v2-orphans-select-all" /></td>
						<th><?php esc_html_e('شناسه آبان', 'aban-v2'); ?></th>
						<th><?php esc_html_e('محصول ووکامرس', 'aban-v2'); ?></th>
						<th><?php esc_html_e('سطح', 'aban-v2'); ?></th>
						<th><?php esc_html_e('منبع', 'aban-v2'); ?></th>
						<th><?php esc_html_e('وضعیت', 'aban-v2'); ?></th>
						<th><?php esc_html_e('توضیح', 'aban-v2'); ?></th>
					</tr>
				</thead>
				<tbody></tbody>
			</table>
		</div>
		<div id="aban-v2-orphans-feedback" class="aban-v2-orders-feedback" aria-live="polite" style="margin-top:8px;"></div>
	</div>

	<div class="aban-v2-products-toolbar aban-v2-card" style="margin:12px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
		<button type="button" class="button button-primary" id="aban-v2-products-bulk-sync" <?php disabled(!get_option('aban_v2_enabled')); ?>>
			<?php esc_html_e('همگام‌سازی انتخاب‌شده‌ها با آبان', 'aban-v2'); ?>
		</button>
		<span class="description" id="aban-v2-products-selection-hint"><?php esc_html_e('ابتدا محصولات را با چک‌باکس انتخاب کنید.', 'aban-v2'); ?></span>
	</div>
	<div id="aban-v2-products-ajax-feedback" class="aban-v2-orders-feedback aban-v2-products-feedback" aria-live="polite"></div>

	<form method="get" action="<?php echo esc_url(admin_url('admin.php')); ?>">
		<input type="hidden" name="page" value="aban-v2-products" />
		<?php $list_table->prepare_items(); ?>
		<?php $list_table->search_box(__('جستجو', 'aban-v2'), 'aban-v2-product-search'); ?>
		<?php $list_table->display(); ?>
	</form>
</div>
