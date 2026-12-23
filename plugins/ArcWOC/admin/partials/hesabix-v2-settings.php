<?php
/**
 * Settings view
 *
 * @since      2.0.0
 * @package    Aban_V2
 */

if (!defined('WPINC')) {
	die;
}

$sync_settings = Aban_V2_Invoice_Helper::normalize_sync_settings(get_option('aban_v2_sync_settings', array()));
$wc_status_choices = Aban_V2_Invoice_Helper::get_wc_order_status_choices();
$debug_mode = get_option('aban_v2_debug_mode', false);
$add_checkout_fields = get_option('aban_v2_add_checkout_fields', false);
$delete_data_on_uninstall = (bool) get_option('aban_v2_delete_data_on_uninstall', false);
$api_key = get_option('aban_v2_api_key');
$api_base_url = get_option('aban_v2_api_base_url', ABAN_V2_API_BASE_URL);
$ob_inv_done = (bool) get_option('aban_v2_opening_inventory_completed');
$ob_inv_prefs = get_option('aban_v2_opening_inventory_prefs', array());
if (!is_array($ob_inv_prefs)) {
	$ob_inv_prefs = array();
}
$ob_inv_prefs = wp_parse_args(
	$ob_inv_prefs,
	array(
		'include_tax' => false,
		'cost_basis' => 'regular',
		'auto_balance_to_equity' => true,
		'do_post' => false,
		'batch_size' => 12,
		'inventory_account_id' => 0,
		'equity_account_id' => 0,
		'warehouse_override' => 0,
	)
);
$invoice_payment_destination = get_option('aban_v2_invoice_payment_destination', 'bank');
if ($invoice_payment_destination !== 'cash_register') {
	$invoice_payment_destination = 'bank';
}

$stock_pull_opts = Aban_V2_Stock_Pull_Service::get_options();
$inventory_policy = Aban_V2_Inventory_Policy::get_options();
$inventory_status = Aban_V2_Inventory_Policy::status_summary();
$stock_pull_last = isset($inventory_status['last_stock_pull']) && is_array($inventory_status['last_stock_pull'])
	? $inventory_status['last_stock_pull']
	: array();
$inv_wh_cfg = Aban_V2_Invoice_Warehouse_Service::get_config();
$inv_wh_saved_wids = array();
for ($iwp = 0; $iwp < 12; $iwp++) {
	$rww = isset($inv_wh_cfg['rules'][ $iwp ]['warehouse_id']) ? absint($inv_wh_cfg['rules'][ $iwp ]['warehouse_id']) : 0;
	$inv_wh_saved_wids[] = $rww;
}
$saved_cash_register_id = get_option('aban_v2_default_cash_register_id', '');
$saved_currency_id = (int) get_option('aban_v2_currency_id', 0);
$saved_shipping_adjustment_account_id = isset($sync_settings['shipping_adjustment_account_id']) ? (int) $sync_settings['shipping_adjustment_account_id'] : 0;
$saved_fee_adjustment_account_id = isset($sync_settings['fee_adjustment_account_id']) ? (int) $sync_settings['fee_adjustment_account_id'] : 0;
$saved_fee_deduction_account_id = isset($sync_settings['fee_deduction_account_id']) ? (int) $sync_settings['fee_deduction_account_id'] : 0;
$fee_line_mode = isset($sync_settings['fee_line_mode']) ? (string) $sync_settings['fee_line_mode'] : 'service';
$fee_negative_mode = isset($sync_settings['fee_negative_mode']) ? (string) $sync_settings['fee_negative_mode'] : 'line_discount';
$fee_exclude_from_profit = !empty($sync_settings['fee_exclude_from_profit']);
$gateway_settlement_mode = isset($sync_settings['gateway_settlement_mode']) ? (string) $sync_settings['gateway_settlement_mode'] : 'off';
$gateway_settlement_percent = isset($sync_settings['gateway_settlement_percent']) ? (float) $sync_settings['gateway_settlement_percent'] : 0;
$gateway_settlement_fixed = isset($sync_settings['gateway_settlement_fixed']) ? (float) $sync_settings['gateway_settlement_fixed'] : 0;
$gateway_settlement_rules = '';
if (isset($sync_settings['gateway_settlement_rules'])) {
	if (is_array($sync_settings['gateway_settlement_rules'])) {
		foreach ($sync_settings['gateway_settlement_rules'] as $rule) {
			if (!is_array($rule) || empty($rule['payment_method'])) {
				continue;
			}
			$gateway_settlement_rules .= sprintf(
				"%s|%s|%s\n",
				$rule['payment_method'],
				isset($rule['percent']) ? $rule['percent'] : 0,
				isset($rule['fixed']) ? $rule['fixed'] : 0
			);
		}
	} else {
		$gateway_settlement_rules = (string) $sync_settings['gateway_settlement_rules'];
	}
}
$gateway_settlement_meta_key = isset($sync_settings['gateway_settlement_meta_key'])
	? (string) $sync_settings['gateway_settlement_meta_key']
	: '_gateway_settlement_fee';
$aban_v2_upd_defaults = array(
	'current_version' => defined('ABAN_V2_VERSION') ? ABAN_V2_VERSION : '',
	'remote_version' => '',
	'remote_loaded' => false,
	'configured' => false,
	'configured_raw_zip' => false,
	'configured_manifest_only' => false,
	'source_kind' => '',
	'download_available' => false,
	'wp_compatible' => true,
	'php_compatible' => true,
	'env_compatible' => true,
	'requires_wp' => '',
	'requires_php' => '',
	'update_available' => false,
	'newer_than_local' => false,
	'can_install' => false,
);
$aban_v2_upd_state = $aban_v2_upd_defaults;
if (class_exists('Aban_V2_Updater', false)) {
	$aban_v2_upd_state = array_merge($aban_v2_upd_defaults, Aban_V2_Updater::instance()->get_update_dashboard_state(false));
}

global $wpdb, $wp_version;
$hsx_plugin_version = defined('ABAN_V2_VERSION') ? ABAN_V2_VERSION : '';
$hsx_mysql_version = isset($wpdb) && method_exists($wpdb, 'db_version') ? $wpdb->db_version() : '';
$hsx_php_ver = phpversion();

$hsx_wp_ver = $wp_version;
if ($hsx_wp_ver === '') {
	$hsx_wp_ver = get_bloginfo('version');
}

$hsx_wc_ver = '—';
if (defined('WC_VERSION')) {
	$hsx_wc_ver = WC_VERSION;
} elseif (function_exists('WC') && is_callable(array('WC', 'instance'))) {
	$maybe = WC();
	if ($maybe && isset($maybe->version)) {
		$hsx_wc_ver = $maybe->version;
	}
}

$hsx_conn_ok = !empty(get_option('aban_v2_api_key'));

$hsx_bridge_enabled = class_exists('Aban_V2_Bridge_Rest', false) && (bool) get_option(Aban_V2_Bridge_Rest::OPT_ENABLED);
$hsx_bridge_token_set = class_exists('Aban_V2_Bridge_Rest', false) && (string) get_option(Aban_V2_Bridge_Rest::OPT_TOKEN_HASH, '') !== '';
$hsx_bridge_base = class_exists('Aban_V2_Bridge_Rest', false) ? rest_url(Aban_V2_Bridge_Rest::NS) : '';

$hsx_max_exec = (string) ini_get('max_execution_time');
$saved_invoice_extra_tag_ids = Aban_V2_Invoice_Helper::parse_extra_tag_ids(
	isset($sync_settings['invoice_extra_tag_ids']) ? (string) $sync_settings['invoice_extra_tag_ids'] : ''
);

if ($hsx_max_exec === '' || $hsx_max_exec === false) {
	$hsx_max_exec_disp = '—';
} elseif ($hsx_max_exec === '0') {
	$hsx_max_exec_disp = __('۰ (بدون محدودیت اعلامی با این کاربر وب)', 'aban-v2');
} else {
	$hsx_max_exec_disp = sprintf(
		/* translators: %s: max_execution_time from php.ini */
		__('%s ثانیه', 'aban-v2'),
		$hsx_max_exec
	);
}

$mem_wp = '';
if (defined('WP_MEMORY_LIMIT')) {
	$mem_wp = (string) WP_MEMORY_LIMIT;
}

$mem_ini = ini_get('memory_limit');
$hsx_upload = ini_get('upload_max_filesize') ?: '';
$hsx_post = ini_get('post_max_size') ?: '';
?>

<div class="wrap aban-v2-wrap">
	<h1><?php echo esc_html(get_admin_page_title()); ?></h1>

	<?php
	if (class_exists('Aban_V2_Marketplace_License')) {
		Aban_V2_Marketplace_License::render_admin_notices('settings');
	}
	?>

	<?php settings_errors('aban_v2_messages'); ?>

	<form method="post" action="">
		<?php wp_nonce_field('aban_v2_settings'); ?>

		<style>
			.aban-v2-settings-tabs { margin: 1em 0 0; padding-top: 4px; }
			.aban-v2-tab-panel { margin-top: 0.5em; }
			.aban-v2-tab-panel[hidden] { display: none !important; }
			.aban-v2-settings-submit-wrap {
				margin-top: 1.5em;
				padding: 14px 0 6px;
				border-top: 1px solid #c3c4c7;
				position: sticky;
				bottom: 0;
				background: #fff;
				box-shadow: 0 -6px 16px rgba(0, 0, 0, 0.06);
				z-index: 100;
			}
			.aban-v2-settings-submit-wrap .submit { margin: 0; padding: 0; }
			.aban-v2-sysinfo { max-width: 920px; margin-top: 0.75em; }
			.aban-v2-sysinfo-intro {
				display: flex; flex-wrap: wrap; gap: 12px;
				align-items: center; justify-content: space-between;
				margin-bottom: 16px;
			}
			.aban-v2-sysinfo-badge {
				display: inline-flex; align-items: center; gap: 8px;
				padding: 8px 14px; border-radius: 999px;
				font-weight: 600; font-size: 13px;
			}
			.aban-v2-sysinfo-badge.connected { background: #d5f5e3; color: #14532d; border: 1px solid #a7dcb5; }
			.aban-v2-sysinfo-badge.offline { background: #fde8ea; color: #7f1d1d; border: 1px solid #f5c6cb; }
			.aban-v2-sysinfo-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
			.aban-v2-sysinfo-card {
				background: #fff; border: 1px solid #dcdcde; border-radius: 8px;
				box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
				overflow: hidden;
			}
			.aban-v2-sysinfo-card h3 {
				margin: 0; padding: 10px 14px; font-size: 13px; font-weight: 700;
				background: linear-gradient(to bottom, #f6f7f7 0%, #f0f0f1 100%);
				border-bottom: 1px solid #e0e0e0;
			}
			.aban-v2-sysinfo-card dl {
				margin: 0; padding: 12px 14px;
			}
			.aban-v2-sysinfo-card dt {
				float: left; clear: left; font-weight: 600; font-size: 12px;
				color: #50575e; width: 48%; padding: 6px 0 6px;
			}
			.aban-v2-sysinfo-card dd {
				margin: 0 0 0 50%; padding: 6px 0;
				text-align: left; direction: ltr;
				font-size: 12px;
				word-break: break-word;
				color: #1d2327;
			}
			@media (max-width: 600px) {
				.aban-v2-sysinfo-card dt,
				.aban-v2-sysinfo-card dd {
					width: auto; margin: 0; float: none; text-align: right; direction: rtl;
				}
			}
		</style>
		<h2 class="nav-tab-wrapper aban-v2-settings-tabs wp-clearfix">
			<a href="#" class="nav-tab nav-tab-active" role="tab" aria-selected="true" data-tab="connection"><?php esc_html_e('اتصال', 'aban-v2'); ?></a>
			<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="sync"><?php esc_html_e('همگام‌سازی', 'aban-v2'); ?></a>
			<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="invoice"><?php esc_html_e('فاکتور', 'aban-v2'); ?></a>
			<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="inventory"><?php esc_html_e('موجودی', 'aban-v2'); ?></a>
			<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="opening_inv"><?php esc_html_e('موجودی افتتاحیه', 'aban-v2'); ?></a>
			<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="extra"><?php esc_html_e('سایر', 'aban-v2'); ?></a>
			<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="update"><?php esc_html_e('به‌روزرسانی افزونه', 'aban-v2'); ?></a>
			<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="system"><?php esc_html_e('اطلاعات سیستم', 'aban-v2'); ?></a>
		</h2>

		<div class="aban-v2-tab-panel" data-tab="connection">
			<h2 class="screen-reader-text"><?php esc_html_e('تنظیمات اتصال', 'aban-v2'); ?></h2>

			<div class="notice notice-warning aban-v2-connection-notes" role="region" aria-labelledby="aban-v2-connection-notes-title">
				<p id="aban-v2-connection-notes-title"><strong><?php esc_html_e('نکات مهم', 'aban-v2'); ?></strong></p>
				<ul class="aban-v2-connection-notes-list">
					<li><?php esc_html_e('برای اتصال به API آبان و فعال‌سازی این افزونه، باید کلید API خود را در ویزارد راه‌اندازی وارد کنید.', 'aban-v2'); ?></li>
					<li><?php esc_html_e('برای یافتن کلید API، در آبان به مسیر تنظیمات حساب ← کلیدهای API مراجعه کنید.', 'aban-v2'); ?></li>
					<li><?php esc_html_e('برای تعویض کسب‌وکار از دکمه «تغییر کسب‌وکار» استفاده کنید؛ افزونه ابتدا اتصال قبلی را قطع و نگاشت‌ها را پاک می‌کند، سپس ویزارد را باز می‌کند. حذف و نصب مجدد لازم نیست.', 'aban-v2'); ?></li>
				</ul>
				<p class="aban-v2-connection-notes-ark">
					<?php esc_html_e('این نسخه برای اتصال به آبان (صرفاً نسخهٔ آرک) طراحی شده است و به نسخه‌های دیگر از جمله نسخهٔ شادمان متصل نخواهد شد.', 'aban-v2'); ?>
				</p>
			</div>

		<?php if (!empty($_GET['aban_disconnected'])) : ?>
			<div class="notice notice-success is-dismissible"><p><?php esc_html_e('اتصال از آبان قطع شد و داده‌های لینک کسب‌وکار قبلی پاک شدند.', 'aban-v2'); ?></p></div>
		<?php endif; ?>

		<table class="form-table">
			<tr>
				<th scope="row"><?php _e('آدرس سرور API', 'aban-v2'); ?></th>
				<td>
					<input type="url" name="api_base_url" id="api_base_url" value="<?php echo esc_attr($api_base_url); ?>" class="regular-text" dir="ltr">
					<p class="description"><?php _e('آدرس پایه سرور API آبان (مثال: https://hsxn.hesabix.ir/api/v1). مطابق مستندات OpenAPI در آدرس سرور باید مسیر /api/v1 قرار گیرد.', 'aban-v2'); ?></p>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php _e('وضعیت API', 'aban-v2'); ?></th>
				<td>
					<?php if ($api_key): ?>
						<span style="color: green;">✓ <?php _e('متصل', 'aban-v2'); ?></span>
						<div
							id="aban-v2-settings-connection-live"
							class="aban-v2-connection-panel aban-v2-connection-panel--settings"
							aria-live="polite"
						>
							<p class="aban-v2-muted"><?php esc_html_e('در حال دریافت جزئیات کسب‌وکار…', 'aban-v2'); ?></p>
						</div>
						<p class="description aban-v2-connection-actions" style="margin-top:10px;">
							<button
								type="button"
								class="button aban-v2-test-connection"
								data-aban-connection-result="#aban-v2-settings-connection-test-result"
								data-aban-connection-extra="#aban-v2-settings-connection-live"
							><?php esc_html_e('تست اتصال', 'aban-v2'); ?></button>
							<a href="<?php echo esc_url(admin_url('admin.php?page=aban-v2-setup')); ?>" class="button aban-v2-change-connection-trigger">
								<?php _e('تغییر کسب‌وکار', 'aban-v2'); ?>
							</a>
							<button type="button" class="button button-link-delete aban-v2-disconnect-trigger">
								<?php esc_html_e('قطع اتصال', 'aban-v2'); ?>
							</button>
						</p>
						<div id="aban-v2-settings-connection-test-result" class="aban-v2-settings-test-result"></div>
					<?php else: ?>
						<span style="color: red;">✗ <?php _e('متصل نیست', 'aban-v2'); ?></span>
						<p class="description">
							<a href="<?php echo esc_url(admin_url('admin.php?page=aban-v2-setup')); ?>">
								<?php _e('راه‌اندازی اتصال', 'aban-v2'); ?>
							</a>
						</p>
					<?php endif; ?>
				</td>
			</tr>
		</table>

		<h2 style="margin-top:1.5em;"><?php esc_html_e('پل REST برای آبان', 'aban-v2'); ?></h2>
		<p class="description"><?php esc_html_e('با این پل، سرور آبان می‌تواند (با توکن) سفارشات، محصولات و مشتریان ووکامرس را بخواند. آدرس پایهٔ API:', 'aban-v2'); ?>
			<code dir="ltr" style="user-select:all;"><?php echo esc_html(rtrim((string) $hsx_bridge_base, '/')); ?></code>
		</p>
		<table class="form-table">
			<tr>
				<th scope="row"><?php esc_html_e('فعال‌سازی پل', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="aban_v2_bridge_enabled" value="1" <?php checked($hsx_bridge_enabled); ?>>
						<?php esc_html_e('اجازهٔ دسترسی با توکن (پس از ذخیره، توکن را در آبان وارد کنید)', 'aban-v2'); ?>
					</label>
					<p class="description">
						<?php
						echo esc_html(
							$hsx_bridge_token_set
								? __('توکن ذخیره شده است. برای چرخش، دکمهٔ زیر را بزنید.', 'aban-v2')
								: __('هنوز توکنی ایجاد نشده است.', 'aban-v2')
						);
						?>
					</p>
					<p>
						<button type="button" class="button button-secondary" id="aban-v2-bridge-generate-token">
							<?php esc_html_e('تولید / چرخش توکن', 'aban-v2'); ?>
						</button>
						<span id="aban-v2-bridge-token-inline" class="description" dir="ltr" style="display:block;margin-top:8px;"></span>
					</p>
				</td>
			</tr>
		</table>
		</div>

		<div class="aban-v2-tab-panel" data-tab="sync" hidden>
			<h2 class="screen-reader-text"><?php esc_html_e('تنظیمات همگام‌سازی', 'aban-v2'); ?></h2>
		<table class="form-table">
			<tr>
				<th scope="row"><?php _e('همگام‌سازی خودکار محصولات', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="auto_sync_products" value="1" <?php checked($sync_settings['auto_sync_products'] ?? false); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('با ایجاد یا انتشار محصول جدید (وضعیت منتشرشده)، به‌طور خودکار به آبان ارسال شود. پیش‌نویس و کپیِ منتشرنشده همگام نمی‌شوند.', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tr>
				<th scope="row"><?php _e('همگام‌سازی هنگام ویرایش محصول', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="sync_on_product_update" value="1" <?php checked($sync_settings['sync_on_product_update'] ?? false); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('با فعال بودن، تغییرات محصولات منتشرشده طبق «سیاست به‌روزرسانی» زیر به آبان اعمال می‌شود. ذخیرهٔ پیش‌نویس همگام نمی‌شود.', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tr>
				<th scope="row"><?php _e('سیاست به‌روزرسانی محصول از ووکامرس', 'aban-v2'); ?></th>
				<td>
					<?php
					$product_sync_preset = isset($sync_settings['product_sync_preset'])
						? (string) $sync_settings['product_sync_preset']
						: Aban_V2_Product_Sync_Payload::PRESET_ACCOUNTING;
					?>
					<select name="product_sync_preset" id="aban_v2_product_sync_preset" class="regular-text">
						<option value="<?php echo esc_attr(Aban_V2_Product_Sync_Payload::PRESET_IMPORT_ONLY); ?>" <?php selected($product_sync_preset, Aban_V2_Product_Sync_Payload::PRESET_IMPORT_ONLY); ?>>
							<?php esc_html_e('فقط ایمپورت اولیه (به‌روزرسانی خودکار هیچ فیلدی)', 'aban-v2'); ?>
						</option>
						<option value="<?php echo esc_attr(Aban_V2_Product_Sync_Payload::PRESET_ACCOUNTING); ?>" <?php selected($product_sync_preset, Aban_V2_Product_Sync_Payload::PRESET_ACCOUNTING); ?>>
							<?php esc_html_e('حسابداری‌محور (پیشنهادی — نام از فروشگاه؛ حفظ قیمت خرید و داده‌های مالی)', 'aban-v2'); ?>
						</option>
						<option value="<?php echo esc_attr(Aban_V2_Product_Sync_Payload::PRESET_LIVE_STORE); ?>" <?php selected($product_sync_preset, Aban_V2_Product_Sync_Payload::PRESET_LIVE_STORE); ?>>
							<?php esc_html_e('فروشگاه زنده (نام، قیمت، دسته و … از ووکامرس)', 'aban-v2'); ?>
						</option>
						<option value="<?php echo esc_attr(Aban_V2_Product_Sync_Payload::PRESET_ADVANCED); ?>" <?php selected($product_sync_preset, Aban_V2_Product_Sync_Payload::PRESET_ADVANCED); ?>>
							<?php esc_html_e('پیشرفته (انتخاب فیلد به فیلد)', 'aban-v2'); ?>
						</option>
					</select>
					<p class="description"><?php esc_html_e('در ایجاد اولیه (معمولاً هنگام انتشار)، اطلاعات پایه از ووکامرس ساخته می‌شود. در به‌روزرسانی‌های بعدی فقط فیلدهای مجاز این سیاست ارسال می‌شوند. در حالت حسابداری‌محور نام محصول از ووکامرس همگام می‌شود؛ قیمت خرید و داده‌های حسابداری هرگز از ووکامرس بازنویسی نمی‌شوند.', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tbody id="aban-v2-product-sync-field-rows">
			<tr class="aban-v2-product-sync-advanced-only">
				<th scope="row"><?php _e('همگام‌سازی نام محصول', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="sync_product_name" value="1" <?php checked(!empty($sync_settings['sync_product_name'])); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
				</td>
			</tr>

			<tr class="aban-v2-product-sync-advanced-only">
				<th scope="row"><?php _e('همگام‌سازی توضیحات محصول', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="sync_product_description" value="1" <?php checked(!empty($sync_settings['sync_product_description'])); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
					<p class="description"><?php esc_html_e('فقط وقتی در ووکامرس توضیح داشته باشد ارسال می‌شود.', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tr class="aban-v2-product-sync-advanced-only">
				<th scope="row"><?php _e('همگام‌سازی بارکد/SKU', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="sync_product_barcode" value="1" <?php checked(!empty($sync_settings['sync_product_barcode'])); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
				</td>
			</tr>

			<tr class="aban-v2-product-sync-field-row">
				<th scope="row"><?php _e('همگام‌سازی دستهٔ محصول با آبان', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="sync_product_categories" value="1" <?php checked(!isset($sync_settings['sync_product_categories']) || !empty($sync_settings['sync_product_categories'])); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('در صورت غیرفعال بودن، محصول بدون دستهٔ آبان ارسال می‌شود.', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tr>
				<th scope="row"><?php _e('تطبیق دسته با نام موجود در آبان', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="sync_category_link_by_name_in_aban" value="1" <?php checked(!empty($sync_settings['sync_category_link_by_name_in_aban'])); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('اگر دستهٔ ووکامرس هنوز در افزونه نگاشت نشده باشد، قبل از ساخت رکورد جدید، درخت دسته‌های آبان برای همان نام و همان والد جستجو می‌شود و در صورت انطباق، همان شناسه پیوند می‌خورد (برای جلوگیری از تکرار نام).', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tr class="aban-v2-product-sync-field-row">
				<th scope="row"><?php _e('همگام‌سازی قیمت فروش محصول', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="sync_product_price" value="1" <?php checked($sync_settings['sync_product_price'] ?? false); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
					<p class="description"><?php esc_html_e('فقط قیمت فروش از ووکامرس؛ قیمت خرید آبان هرگز از ووکامرس تغییر نمی‌کند.', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tr class="aban-v2-product-sync-field-row">
				<th scope="row"><?php _e('ردیابی موجودی در آبان', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="sync_product_stock" value="1" <?php checked($sync_settings['sync_product_stock'] ?? false); ?>>
						<?php _e('فعال کردن پرچم «کنترل موجودی» روی کالا در آبان', 'aban-v2'); ?>
					</label>
					<p class="description">
						<?php esc_html_e('این گزینه عدد موجودی را منتقل نمی‌کند؛ فقط مشخص می‌کند کالا در آبان ردیابی شود یا نه. برای عدد موجودی به تب «موجودی» و «موجودی افتتاحیه» مراجعه کنید.', 'aban-v2'); ?>
					</p>
				</td>
			</tr>

			<tr class="aban-v2-product-sync-field-row">
				<th scope="row"><?php _e('سیاست پرچم کنترل موجودی', 'aban-v2'); ?></th>
				<td>
					<select name="track_inventory_policy" id="aban_v2_track_inventory_policy" class="regular-text">
						<option value="wc" <?php selected(($sync_settings['track_inventory_policy'] ?? 'wc'), 'wc'); ?>>
							<?php _e('مطابق ووکامرس (تیک «مدیریت موجودی»)', 'aban-v2'); ?>
						</option>
						<option value="physical_always" <?php selected(($sync_settings['track_inventory_policy'] ?? 'wc'), 'physical_always'); ?>>
							<?php _e('برای کالاهای فیزیکی همیشه روشن؛ خدمات ردیابی نمی‌شوند', 'aban-v2'); ?>
						</option>
						<option value="always_on" <?php selected(($sync_settings['track_inventory_policy'] ?? 'wc'), 'always_on'); ?>>
							<?php _e('همیشه روشن برای همهٔ اقلام ارسالی (کالا و خدمت)', 'aban-v2'); ?>
						</option>
						<option value="always_off" <?php selected(($sync_settings['track_inventory_policy'] ?? 'wc'), 'always_off'); ?>>
							<?php _e('همیشه خاموش', 'aban-v2'); ?>
						</option>
					</select>
					<p class="description"><?php _e('فقط هنگامی که گزینهٔ بالا فعال است اعمال می‌شود؛ در صورت غیرفعال بودن آن، کنترل موجودی در آبان در همگام‌سازی خاموش می‌ماند.', 'aban-v2'); ?></p>
				</td>
			</tr>
			</tbody>

			<tr>
				<th scope="row"><?php _e('همگام‌سازی خودکار مشتریان', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="auto_sync_customers" value="1" <?php checked($sync_settings['auto_sync_customers'] ?? false); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('ثبت‌نام کاربر با نقش مشتری، ویرایش پروفایل وردپرس، و ذخیرهٔ مشتری از حساب کاربری من ووکامرس (هوک woocommerce_update_customer).', 'aban-v2'); ?></p>
					<p class="description">
						<?php
						echo wp_kses_post(
							sprintf(
								/* translators: 1: opening <a>, 2: closing </a> — link wraps «صفحهٔ مشتریان و آبان». */
								__('برای مشاهدهٔ وضعیت هر مشتری و همگام‌سازی تکی یا گروهی با آبان، به %1$sصفحهٔ مشتریان و آبان%2$s بروید.', 'aban-v2'),
								'<a href="' . esc_url(admin_url('admin.php?page=aban-v2-customers')) . '">',
								'</a>'
							)
						);
						?>
					</p>
				</td>
			</tr>

			<tr>
				<th scope="row"><?php _e('همگام‌سازی خودکار سفارشات', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="auto_sync_orders" value="1" <?php checked($sync_settings['auto_sync_orders'] ?? false); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('وقتی غیرفعال باشد، هیچ‌کدام از گزینه‌های زیر اجرا نمی‌شوند.', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tr>
				<th scope="row"><?php _e('تعداد آیتم صف در هر اجرای کرون', 'aban-v2'); ?></th>
				<td>
					<label for="aban_v2_queue_items_per_cron_run">
						<input type="number" name="queue_items_per_cron_run" id="aban_v2_queue_items_per_cron_run"
							min="1" max="500" step="1" class="small-text"
							value="<?php echo esc_attr((string) ($sync_settings['queue_items_per_cron_run'] ?? 15)); ?>">
					</label>
					<p class="description">
						<?php _e('در هر بار فراخوانی خودکار پردازشگر صف (کرون هر ۵ دقیقه یا کرون دستی)، حداکثر این تعداد کار در صف همگام‌سازی یکی‌یکی انجام می‌شود؛ شامل سفارش، مشتری و محصولی که از طریق صف آمده باشند.', 'aban-v2'); ?>
					</p>
					<p class="description">
						<?php _e('توجه: API آبان در این افزونه هر فاکتور یا شخص را با یک درخواست جدا می‌فرستد؛ این عدد تنها ظرفیت «خالی‌کردن صف» در هر اجرا را زیاد می‌کند نه ادغام چند فاکتور در یک بدنهٔ HTTP.', 'aban-v2'); ?>
					</p>
					<p class="description">
						<?php _e('برای مقادیر زیاد از کرون سیستم واقعی برای wp-cron استفاده کنید و در صورت تایم‌اوت PHP، عدد را کم کنید یا فاصلهٔ اجرای کرون را کمتر کنید.', 'aban-v2'); ?>
					</p>
				</td>
			</tr>

			<tr>
				<th scope="row"><?php _e('ارسال فاکتور: بعد از چک‌اوت', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="sync_order_on_checkout" value="1" <?php checked(!empty($sync_settings['sync_order_on_checkout'])); ?>>
						<?php _e('فعال (پیشنهادی — پس از تکمیل خرید و ذخیره ردیف‌های سفارش)', 'aban-v2'); ?>
					</label>
				</td>
			</tr>

			<tr>
				<th scope="row"><?php _e('ارسال فاکتور: پس از پرداخت', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="sync_order_on_payment_complete" value="1" <?php checked(!empty($sync_settings['sync_order_on_payment_complete'])); ?>>
						<?php _e('فعال (هوک woocommerce_payment_complete)', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('در کنار چک‌اوت می‌تواند دوباره همگام‌سازی را برای به‌روز شدن پرداخت اجرا کند.', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tr>
				<th scope="row"><?php _e('ارسال فاکتور: با تغییر وضعیت سفارش', 'aban-v2'); ?></th>
				<td>
					<fieldset style="max-height:220px;overflow:auto;border:1px solid #ccd0d4;padding:8px;">
						<?php
						$sel = isset($sync_settings['sync_order_on_statuses']) && is_array($sync_settings['sync_order_on_statuses'])
							? $sync_settings['sync_order_on_statuses']
							: array();
						foreach ($wc_status_choices as $slug => $label) :
							?>
							<label style="display:block;margin:4px 0;">
								<input type="checkbox" name="sync_order_on_statuses[]" value="<?php echo esc_attr($slug); ?>"
									<?php checked(in_array($slug, $sel, true)); ?>>
								<?php echo esc_html($label); ?>
								<code style="font-size:11px;">(<?php echo esc_html($slug); ?>)</code>
							</label>
						<?php endforeach; ?>
					</fieldset>
					<p class="description"><?php _e('هر وضعیتی که علامت بزنید، با رسیدن سفارش به همان وضعیت فاکتور در آبان به‌روز می‌شود (در صورت وجود مپینگ، به‌روزرسانی).', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tr>
				<th scope="row"><?php _e('ایجاد مشتری از سفارش', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="create_customer_on_order" value="1" <?php checked($sync_settings['create_customer_on_order'] ?? false); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('اگر مشتری در آبان وجود نداشت، ایجاد شود', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tr>
				<th scope="row"><?php _e('سفارش و بازهٔ سال مالی آبان', 'aban-v2'); ?></th>
				<td>
					<select name="order_fiscal_year_date_policy">
						<option value="keep" <?php selected(($sync_settings['order_fiscal_year_date_policy'] ?? 'keep'), 'keep'); ?>>
							<?php _e('بدون تغییر — تاریخ ایجاد سفارش ووکامرس همان تاریخ سند آبان', 'aban-v2'); ?>
						</option>
						<option value="clamp" <?php selected(($sync_settings['order_fiscal_year_date_policy'] ?? 'keep'), 'clamp'); ?>>
							<?php _e('اصلاح به بازهٔ سال مالی جاری — اگر سفارش قبل از ابتدای سال باشد، تاریخ سند اولین روز سال؛ اگر بعد از انتهای سال باشد، آخرین روز سال (پرداخت‌های همراه فاکتور در صورت نیاز هم‌سو می‌شوند)', 'aban-v2'); ?>
						</option>
						<option value="skip" <?php selected(($sync_settings['order_fiscal_year_date_policy'] ?? 'keep'), 'skip'); ?>>
							<?php _e('عدم همگام‌سازی — اگر تاریخ سفارش خارج از سال مالی جاری باشد، فاکتور ارسال نمی‌شود', 'aban-v2'); ?>
						</option>
					</select>
					<p class="description"><?php _e('بازهٔ سال از API سال مالی «جاری» آبان خوانده می‌شود و حداکثر یک ساعت کش می‌شود. اگر دریافت بازه ممکن نباشد، رفتار «بدون تغییر» اعمال می‌شود و یک هشدار در لاگ ثبت می‌گردد.', 'aban-v2'); ?></p>
				</td>
			</tr>
		</table>
		</div>

		<div class="aban-v2-tab-panel" data-tab="invoice" hidden>
			<input type="hidden" name="aban_v2_invoice_tab_fields" value="1" />
			<h2 class="screen-reader-text"><?php esc_html_e('تنظیمات فاکتور', 'aban-v2'); ?></h2>
		<table class="form-table">
			<tr>
				<th scope="row"><?php _e('نوع سند در آبان', 'aban-v2'); ?></th>
				<td>
					<label style="display:block;margin-bottom:6px;">
						<input type="radio" name="invoice_doc_mode" value="final" <?php checked(empty($sync_settings['invoice_is_proforma'])); ?>>
						<?php _e('فاکتور / سند قطعی (غیر پیش‌فاکتور)', 'aban-v2'); ?>
					</label>
					<label style="display:block;">
						<input type="radio" name="invoice_doc_mode" value="proforma" <?php checked(!empty($sync_settings['invoice_is_proforma'])); ?>>
						<?php _e('پیش‌فاکتور / پیش‌نویس (is_proforma)', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('برای قطعی‌شدن فروش و ثبت خودکار خروج انبار همسو با گزارش موجودی، گزینهٔ فاکتور قطعی را انتخاب کنید. برای پیش‌فاکتور، آبان حواله انبار از روی همین فاکتور تا قبل از قطعی ایجاد نمی‌کند؛ با همگام‌سازی دوباره و ارسال is_proforma=false، فاکتور در آبان قطعی و حواله طبق تنظیم کسب‌وکار ساخته می‌شود.', 'aban-v2'); ?></p>
				</td>
			</tr>
			<tr class="aban-v2-proforma-finalize-settings">
				<th scope="row"><?php _e('ارتقاء پیش‌فاکتور به قطعی در آبان', 'aban-v2'); ?></th>
				<td>
					<label style="display:block;margin-bottom:8px;">
						<input type="checkbox" name="finalize_proforma_on_paid" value="1" <?php checked(!empty($sync_settings['finalize_proforma_on_paid'])); ?>>
						<?php _e('وقتی سفارش در ووکامرس «پرداخت‌شده» شد، در همگام بعدی به‌صورت فاکتور قطعی به‌روزرسانی شود (هوک woocommerce_payment_complete؛ بدون نیاز به تیک «ارسال فاکتور: پس از پرداخت»)', 'aban-v2'); ?>
					</label>
					<p class="description" style="margin:8px 0 6px;"><?php _e('یا وقتی وضعیت سفارش به یکی از این موارد رسید تا با همگام‌سازی مجدد، فاکتور قطعی به آبان فرستاده شود (حتی اگر آن وضعیت در لیست بالای «ارسال با تغییر وضعیت» انتخاب نشده باشد):', 'aban-v2'); ?></p>
					<fieldset style="max-height:220px;overflow:auto;border:1px solid #ccd0d4;padding:8px;">
						<?php
						$fp_sel = isset($sync_settings['finalize_proforma_order_statuses']) && is_array($sync_settings['finalize_proforma_order_statuses'])
							? $sync_settings['finalize_proforma_order_statuses']
							: array();
						foreach ($wc_status_choices as $slug => $label) :
							?>
							<label style="display:block;margin:4px 0;">
								<input type="checkbox" name="finalize_proforma_order_statuses[]" value="<?php echo esc_attr($slug); ?>"
									<?php checked(in_array($slug, $fp_sel, true)); ?>>
								<?php echo esc_html($label); ?>
								<code style="font-size:11px;">(<?php echo esc_html($slug); ?>)</code>
							</label>
						<?php endforeach; ?>
					</fieldset>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php _e('برچسب «منبع فروش»', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="invoice_tag_website_enabled" value="1" <?php checked(!empty($sync_settings['invoice_tag_website_enabled'])); ?>>
						<?php _e('اختصاص برچسب با نام زیر (در صورت نبود، در آبان ساخته می‌شود)', 'aban-v2'); ?>
					</label>
					<p>
						<input type="text" name="invoice_tag_website_name" class="regular-text" value="<?php echo esc_attr($sync_settings['invoice_tag_website_name']); ?>">
					</p>
					<p class="description"><?php _e('پیش‌فرض «فروش سایت» با برچسب‌های اولیه آبان هم‌خوان است؛ می‌توانید مثلاً «وب سایت» بگذارید.', 'aban-v2'); ?></p>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php _e('شناسه برچسب‌های اضافی', 'aban-v2'); ?></th>
				<td>
					<select name="invoice_extra_tag_ids[]" id="aban_v2_invoice_extra_tag_select" multiple size="8" class="regular-text aban-v2-invoice-extra-tags-select" dir="ltr" style="min-width:min(420px,100%);display:block;max-width:100%;"></select>
					<button type="button" id="aban_v2_load_invoice_tags" class="button button-secondary" style="margin-top:8px;"><?php _e('بارگذاری فهرست برچسب‌ها از آبان', 'aban-v2'); ?></button>
					<span id="aban_v2_invoice_tags_status" class="description aban-v2-invoice-tags-status" style="margin-right:8px;" aria-live="polite"></span>
					<p class="description"><?php _e('پس از بارگذاری، برچسب‌های آبان در لیست نمایش داده می‌شوند؛ موارد دلخواه را انتخاب کنید (در ویندوز و لینوکس Ctrl، در مک ⌘ برای چند انتخاب). مقادیر ذخیره‌شده با بارگذاری خودکار صفحه اعمال می‌شوند.', 'aban-v2'); ?></p>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php _e('ثبت هزینه حمل ووکامرس', 'aban-v2'); ?></th>
				<td>
					<label style="display:block;margin-bottom:6px;">
						<input type="radio" name="shipping_line_mode" value="service" <?php checked(($sync_settings['shipping_line_mode'] ?? 'service'), 'service'); ?>>
						<?php _e('به‌عنوان خدمت در خطوط فاکتور (رفتار فعلی)', 'aban-v2'); ?>
					</label>
					<label style="display:block;margin-bottom:8px;">
						<input type="radio" name="shipping_line_mode" value="account_adjustment" <?php checked(($sync_settings['shipping_line_mode'] ?? 'service'), 'account_adjustment'); ?>>
						<?php _e('به‌عنوان ردیف حساب درآمد حمل، خارج از محاسبه سود فاکتور', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('در حالت ردیف حساب، مبلغ حمل به جمع و سند حسابداری فاکتور اضافه می‌شود اما در گزارش سود فاکتور به‌عنوان سود کالا/خدمت محاسبه نمی‌گردد.', 'aban-v2'); ?></p>
				</td>
			</tr>
			<tr class="aban-v2-shipping-account-row">
				<th scope="row"><?php _e('حساب درآمد حمل', 'aban-v2'); ?></th>
				<td>
					<select name="shipping_adjustment_account_id" id="aban_v2_shipping_adjustment_account_id" class="regular-text">
						<option value="0"><?php _e('— انتخاب حساب —', 'aban-v2'); ?></option>
						<?php if ($saved_shipping_adjustment_account_id > 0) : ?>
							<option value="<?php echo esc_attr((string) $saved_shipping_adjustment_account_id); ?>" selected><?php echo esc_html(sprintf(__('حساب ذخیره‌شده #%d', 'aban-v2'), $saved_shipping_adjustment_account_id)); ?></option>
						<?php endif; ?>
					</select>
					<button type="button" id="aban_v2_load_shipping_accounts" class="button button-secondary" style="margin-right:8px;"><?php _e('بارگذاری حساب‌ها از آبان', 'aban-v2'); ?></button>
					<span id="aban_v2_shipping_account_status" class="description" style="margin-right:8px;" aria-live="polite"></span>
					<p class="description"><?php _e('پیشنهاد پیش‌فرض حساب «60104 — درآمد حمل کالا» است. اگر حساب انتخاب نشود، افزونه هنگام همگام‌سازی تلاش می‌کند همین حساب را از چارت حساب‌ها پیدا کند.', 'aban-v2'); ?></p>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php _e('ثبت Fee / کارمزد سفارش ووکامرس', 'aban-v2'); ?></th>
				<td>
					<p class="description" style="margin-top:0;"><?php _e('برای کارمزدهایی که روی سفارش به مشتری اضافه می‌شود (مثل اقساطی). کارمزد تسویه درگاه در بخش بعدی تنظیم می‌شود.', 'aban-v2'); ?></p>
					<label style="display:block;margin:8px 0 6px;">
						<input type="radio" name="fee_line_mode" value="service" <?php checked($fee_line_mode, 'service'); ?>>
						<?php _e('خط خدمت «کارمزد و هزینه سفارش» (پیش‌فرض، رفتار قبلی)', 'aban-v2'); ?>
					</label>
					<label style="display:block;margin-bottom:8px;">
						<input type="radio" name="fee_line_mode" value="account_adjustment" <?php checked($fee_line_mode, 'account_adjustment'); ?>>
						<?php _e('اضافات فاکتور — حساب درآمد خدمات (60101)', 'aban-v2'); ?>
					</label>
					<label style="display:block;margin-bottom:6px;">
						<?php _e('Fee منفی ووکامرس:', 'aban-v2'); ?>
					</label>
					<label style="display:inline-block;margin-left:12px;">
						<input type="radio" name="fee_negative_mode" value="line_discount" <?php checked($fee_negative_mode, 'line_discount'); ?>>
						<?php _e('تخفیف خط (رفتار قبلی)', 'aban-v2'); ?>
					</label>
					<label style="display:inline-block;margin-right:12px;">
						<input type="radio" name="fee_negative_mode" value="deduction_adjustment" <?php checked($fee_negative_mode, 'deduction_adjustment'); ?>>
						<?php _e('کسورات فاکتور — هزینه کارمزد بانکی (70902)', 'aban-v2'); ?>
					</label>
					<p style="margin:10px 0 6px;">
						<label>
							<input type="checkbox" name="fee_exclude_from_profit" value="1" <?php checked($fee_exclude_from_profit); ?>>
							<?php _e('خارج از محاسبه سود فاکتور (توصیه‌شده برای کارمزد درگاه/اقساط)', 'aban-v2'); ?>
						</label>
					</p>
				</td>
			</tr>
			<tr class="aban-v2-fee-income-account-row">
				<th scope="row"><?php _e('حساب درآمد کارمزد سفارش', 'aban-v2'); ?></th>
				<td>
					<select name="fee_adjustment_account_id" id="aban_v2_fee_adjustment_account_id" class="regular-text">
						<option value="0"><?php _e('— انتخاب حساب —', 'aban-v2'); ?></option>
						<?php if ($saved_fee_adjustment_account_id > 0) : ?>
							<option value="<?php echo esc_attr((string) $saved_fee_adjustment_account_id); ?>" selected><?php echo esc_html(sprintf(__('حساب ذخیره‌شده #%d', 'aban-v2'), $saved_fee_adjustment_account_id)); ?></option>
						<?php endif; ?>
					</select>
					<button type="button" id="aban_v2_load_fee_accounts" class="button button-secondary" style="margin-right:8px;"><?php _e('بارگذاری حساب‌ها', 'aban-v2'); ?></button>
					<span id="aban_v2_fee_account_status" class="description" style="margin-right:8px;" aria-live="polite"></span>
					<p class="description"><?php _e('پیش‌فرض: 60101 — درآمد حاصل از فروش خدمات.', 'aban-v2'); ?></p>
				</td>
			</tr>
			<tr class="aban-v2-fee-deduction-account-row">
				<th scope="row"><?php _e('حساب کسورات Fee منفی', 'aban-v2'); ?></th>
				<td>
					<select name="fee_deduction_account_id" id="aban_v2_fee_deduction_account_id" class="regular-text">
						<option value="0"><?php _e('— انتخاب حساب —', 'aban-v2'); ?></option>
						<?php if ($saved_fee_deduction_account_id > 0) : ?>
							<option value="<?php echo esc_attr((string) $saved_fee_deduction_account_id); ?>" selected><?php echo esc_html(sprintf(__('حساب ذخیره‌شده #%d', 'aban-v2'), $saved_fee_deduction_account_id)); ?></option>
						<?php endif; ?>
					</select>
					<p class="description"><?php _e('پیش‌فرض: 70902 — کارمزد خدمات بانکی.', 'aban-v2'); ?></p>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php _e('کارمزد تسویه درگاه (سند دریافت)', 'aban-v2'); ?></th>
				<td>
					<p class="description" style="margin-top:0;"><?php _e('مبلغی که درگاه از واریز پذیرنده کسر می‌کند؛ در سند دریافت همراه فاکتور با حساب 70902 ثبت می‌شود. مبلغ دریافتی مشتری تغییر نمی‌کند.', 'aban-v2'); ?></p>
					<select name="gateway_settlement_mode" id="aban_v2_gateway_settlement_mode" class="regular-text">
						<option value="off" <?php selected($gateway_settlement_mode, 'off'); ?>><?php _e('غیرفعال', 'aban-v2'); ?></option>
						<option value="percent" <?php selected($gateway_settlement_mode, 'percent'); ?>><?php _e('درصد ثابت از مبلغ سفارش', 'aban-v2'); ?></option>
						<option value="fixed" <?php selected($gateway_settlement_mode, 'fixed'); ?>><?php _e('مبلغ ثابت', 'aban-v2'); ?></option>
						<option value="rules" <?php selected($gateway_settlement_mode, 'rules'); ?>><?php _e('قواعد بر اساس روش پرداخت', 'aban-v2'); ?></option>
						<option value="order_meta" <?php selected($gateway_settlement_mode, 'order_meta'); ?>><?php _e('خواندن از متای سفارش', 'aban-v2'); ?></option>
					</select>
					<p class="aban-v2-gateway-settle-percent" style="margin-top:10px;">
						<label><?php _e('درصد کارمزد (۰–۱۰۰):', 'aban-v2'); ?>
							<input type="number" name="gateway_settlement_percent" class="small-text" min="0" max="100" step="0.01" value="<?php echo esc_attr((string) $gateway_settlement_percent); ?>">
						</label>
					</p>
					<p class="aban-v2-gateway-settle-fixed" style="margin-top:10px;">
						<label><?php _e('مبلغ ثابت کارمزد:', 'aban-v2'); ?>
							<input type="number" name="gateway_settlement_fixed" class="regular-text" min="0" step="1" value="<?php echo esc_attr((string) $gateway_settlement_fixed); ?>">
						</label>
					</p>
					<p class="aban-v2-gateway-settle-rules" style="margin-top:10px;">
						<label for="aban_v2_gateway_settlement_rules"><?php _e('قواعد (هر خط: payment_method|درصد|مبلغ_ثابت)', 'aban-v2'); ?></label><br>
						<textarea name="gateway_settlement_rules" id="aban_v2_gateway_settlement_rules" rows="4" class="large-text code" dir="ltr"><?php echo esc_textarea($gateway_settlement_rules); ?></textarea>
						<span class="description"><?php _e('مثال: digipay|2.5|0 یا zarinpal|1|5000', 'aban-v2'); ?></span>
					</p>
					<p class="aban-v2-gateway-settle-meta" style="margin-top:10px;">
						<label><?php _e('کلید متای سفارش:', 'aban-v2'); ?>
							<input type="text" name="gateway_settlement_meta_key" class="regular-text" value="<?php echo esc_attr($gateway_settlement_meta_key); ?>" dir="ltr">
						</label>
						<span class="description"><?php _e('در صورت خالی بودن، کلیدهای رایج (_gateway_settlement_fee, _transaction_fee, …) امتحان می‌شوند.', 'aban-v2'); ?></span>
					</p>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php _e('ارز فاکتور (آبان)', 'aban-v2'); ?></th>
				<td>
					<select name="aban_v2_currency_id" id="aban_v2_currency_id" class="regular-text">
						<option value="0" <?php selected($saved_currency_id, 0); ?>><?php _e('ارز پیش‌فرض کسب‌وکار در آبان', 'aban-v2'); ?></option>
					</select>
					<p class="description"><?php _e('لیست از آبان بارگذاری می‌شود (همراه انبار و بانک). اگر ارز فروشگاه ووکامرس با ارز انتخاب‌شده یکی نباشد — به‌جز جفت تومان/ریال طبق تنظیمات — همگام‌سازی متوقف می‌شود.', 'aban-v2'); ?></p>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php _e('انبار پیش‌فرض', 'aban-v2'); ?></th>
				<td>
					<select name="aban_v2_default_warehouse_id" id="aban_v2_default_warehouse_id" class="regular-text">
						<option value=""><?php _e('— انتخاب انبار —', 'aban-v2'); ?></option>
					</select>
					<button type="button" id="aban_v2_load_warehouses_banks" class="button button-secondary" style="margin-right: 8px;"><?php _e('بارگذاری از آبان', 'aban-v2'); ?></button>
					<span id="aban_v2_wh_bank_status" class="description"></span>
					<p class="description"><?php _e('برای خروج از انبار در فاکتور فروش. هنگام باز شدن این صفه لیست از آبان بارگذاری می‌شود؛ در صورت نیاز دکمه را دوباره بزنید.', 'aban-v2'); ?></p>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php _e('انبار در خطوط فاکتور فروش', 'aban-v2'); ?></th>
				<td>
					<label style="display:inline-flex;align-items:center;gap:6px;margin-right:16px;">
						<input type="radio" name="invoice_wh_resolution" value="default" <?php checked($inv_wh_cfg['resolution'], 'default'); ?>>
						<?php _e('همیشه انبار پیش‌فرض (بالا)', 'aban-v2'); ?>
					</label>
					<label style="display:inline-flex;align-items:center;gap:6px;">
						<input type="radio" name="invoice_wh_resolution" value="rules" <?php checked($inv_wh_cfg['resolution'], 'rules'); ?>>
						<?php _e('اولویت طبق جدول (روش حمل، سپس منطقه ارسال، سپس پیش‌فرض)', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('برای هر سفارش یک انبار واحد برای تمام اقلام فاکتور انتخاب می‌شود. قوانین به‌ترتیب از بالا به پایین ارزیابی می‌شوند؛ اولین تطبیق برنده است. شناسه منطقه را از فروشگاه ووکامرس ← تنظیمات ← حمل‌ونقل ببینید (۱، ۲، …؛ «مکان‌های تحت پوشش» معمولاً ۰). کمبوی انبار با همان بارگذاری «انبار و بانک» از آبان پر می‌شود.', 'aban-v2'); ?></p>
					<table id="aban_v2_inv_wh_rules_table" class="widefat striped" style="max-width:720px;margin-top:10px;">
						<thead>
							<tr>
								<th><?php _e('نوع', 'aban-v2'); ?></th>
								<th><?php _e('کلید', 'aban-v2'); ?></th>
								<th><?php _e('انبار (آبان)', 'aban-v2'); ?></th>
							</tr>
						</thead>
						<tbody>
							<?php
							for ($rii = 0; $rii < 12; $rii++) :
								$rr = isset($inv_wh_cfg['rules'][ $rii ]) ? $inv_wh_cfg['rules'][ $rii ] : array();
								$r_type = isset($rr['type']) ? $rr['type'] : '';
								$r_key = isset($rr['key']) ? $rr['key'] : '';
								?>
								<tr>
									<td>
										<select name="inv_wh_r_type[]">
											<option value=""><?php _e('—', 'aban-v2'); ?></option>
											<option value="shipping_method" <?php selected($r_type, 'shipping_method'); ?>><?php _e('روش حمل', 'aban-v2'); ?></option>
											<option value="shipping_zone" <?php selected($r_type, 'shipping_zone'); ?>><?php _e('منطقه ارسال', 'aban-v2'); ?></option>
										</select>
									</td>
									<td>
										<input type="text" name="inv_wh_r_key[]" class="regular-text" dir="ltr" style="max-width:100%;"
											value="<?php echo esc_attr($r_key); ?>"
											placeholder="<?php echo esc_attr__('flat_rate:12 یا 2', 'aban-v2'); ?>">
									</td>
									<td>
										<select name="inv_wh_r_wid[]" class="aban-v2-inv-wh-select regular-text" style="max-width:220px;">
											<option value=""><?php _e('— انتخاب —', 'aban-v2'); ?></option>
										</select>
									</td>
								</tr>
								<?php
							endfor;
							?>
						</tbody>
					</table>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php _e('کشش موجودی به ووکامرس', 'aban-v2'); ?></th>
				<td>
					<label style="display:block;margin-bottom:8px;">
						<input type="checkbox" name="stock_pull_enabled" value="1" <?php checked(!empty($stock_pull_opts['enabled'])); ?>>
						<?php _e('زمان‌بندی خودکار از آبان (Cron وردپرس)', 'aban-v2'); ?>
					</label>
					<p class="description" style="margin-bottom:12px;">
						<?php _e('موجودی قابل‌فروش ووکامرس از گزارش انبار آبان محاسبه و روی هر محصول متصل به‌روز می‌شود. نیاز به دسترسی گزارش (reports.view) برای کلید API دارد. جمع از چند انبار طبق حالت زیر خواهد بود.', 'aban-v2'); ?>
					</p>
					<label style="display:inline-flex;align-items:center;gap:6px;margin-right:16px;margin-bottom:6px;">
						<input type="radio" name="stock_pull_warehouse_scope" value="default" <?php checked($stock_pull_opts['warehouse_scope'], 'default'); ?>>
						<?php _e('فقط انبار پیش‌فرض (بالا)', 'aban-v2'); ?>
					</label>
					<label style="display:inline-flex;align-items:center;gap:6px;margin-right:16px;margin-bottom:6px;">
						<input type="radio" name="stock_pull_warehouse_scope" value="selected" <?php checked($stock_pull_opts['warehouse_scope'], 'selected'); ?>>
						<?php _e('انبارهای انتخابی (جمع موجودی)', 'aban-v2'); ?>
					</label>
					<label style="display:inline-flex;align-items:center;gap:6px;margin-bottom:6px;">
						<input type="radio" name="stock_pull_warehouse_scope" value="all" <?php checked($stock_pull_opts['warehouse_scope'], 'all'); ?>>
						<?php _e('همه انبارها (جمع)', 'aban-v2'); ?>
					</label>
					<p style="margin:10px 0 6px;"><?php _e('انتخاب انبارها برای حالت «انبارهای انتخابی»:', 'aban-v2'); ?></p>
					<select name="stock_pull_warehouse_ids[]" id="aban_v2_stock_pull_wh_select" multiple size="6" style="min-width:280px;display:block;"></select>
					<p class="description"><?php _e('پس از «بارگذاری از آبان»، این لیست پر می‌شود (Ctrl برای چند انتخاب).', 'aban-v2'); ?></p>
					<p style="margin-top:12px;">
						<label>
							<?php _e('فاصله اجرای Cron (دقیقه)', 'aban-v2'); ?>
							<input type="number" name="stock_pull_cron_minutes" min="5" max="180" step="1" style="width:5em;margin-right:8px;"
								value="<?php echo esc_attr((string) (int) $stock_pull_opts['cron_minutes']); ?>">
						</label>
					</p>
					<label style="display:block;margin:10px 0;">
						<input type="checkbox" name="stock_pull_force_manage_stock" value="1" <?php checked(!empty($stock_pull_opts['force_manage_stock'])); ?>>
						<?php _e('روشن کردن «مدیریت موجودی» در ووکامرس هنگام به‌روزرسانی', 'aban-v2'); ?>
					</label>
					<label style="display:block;margin:10px 0;">
						<input type="checkbox" name="stock_pull_disable_wc_reduce" value="1" <?php checked(!empty($stock_pull_opts['disable_wc_stock_reduction'])); ?>>
						<?php _e('کاهش خودکار موجودی ووکامرس هنگام سفارش را غیرفعال کن تا با خروج انبار آبان تداخل نداشته باشد؛ بعد از هر سفارش تا اجرای «کشش موجودی» ممکن است عدد ویترین عقب بمانَد.', 'aban-v2'); ?>
					</label>
					<label style="display:block;margin:10px 0;">
						<input type="checkbox" name="stock_pull_skip_zero_overwrite" value="1" <?php checked(!empty($stock_pull_opts['skip_zero_overwrite'])); ?>>
						<?php _e('اگر آبان موجودی ۰ گزارش کند ولی فروشگاه عدد مثبت دارد، موجودی ووکامرس را صفر نکن (محافظ overwrite صفر).', 'aban-v2'); ?>
					</label>
					<p class="description" style="margin-bottom:8px;">
						<?php esc_html_e('دکمهٔ «اجرا هم‌اکنون» حتی وقتی Cron خاموش است کار می‌کند. برای همگام‌سازی خودکار پس از فاکتور خرید، منبع حقیقت را «آبان» بگذارید و «پذیرش پوش از آبان» را در تب موجودی فعال کنید.', 'aban-v2'); ?>
					</p>
					<p>
						<button type="button" class="button" id="aban_v2_stock_pull_now_btn"><?php _e('اجرا هم‌اکنون', 'aban-v2'); ?></button>
						<span id="aban_v2_stock_pull_now_status" class="description" style="margin-right:12px;"></span>
					</p>
					<?php if (!empty($stock_pull_last['at'])) : ?>
						<p class="description">
							<?php
							echo esc_html(
								sprintf(
									/* translators: 1: datetime, 2: message */
									__('آخرین کشش: %1$s — %2$s', 'aban-v2'),
									(string) $stock_pull_last['at'],
									(string) ($stock_pull_last['message'] ?? '')
								)
							);
							?>
						</p>
					<?php endif; ?>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php _e('ثبت پرداخت فاکتور در', 'aban-v2'); ?></th>
				<td>
					<label style="display:block;margin-bottom:6px;">
						<input type="radio" name="aban_v2_invoice_payment_destination" value="bank" <?php checked($invoice_payment_destination, 'bank'); ?>>
						<?php _e('حساب بانکی', 'aban-v2'); ?>
					</label>
					<label style="display:block;">
						<input type="radio" name="aban_v2_invoice_payment_destination" value="cash_register" <?php checked($invoice_payment_destination, 'cash_register'); ?>>
						<?php _e('صندوق', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('برای سفارش‌های پرداخت‌شده، سند دریافت در آبان به این مقصد ثبت می‌شود (فاکتور غیر پیش‌فاکتور). حساب انتخاب‌شده باید با ارز فاکتور هم‌خوان باشد.', 'aban-v2'); ?></p>
				</td>
			</tr>
			<tr class="aban-v2-pay-row aban-v2-pay-bank">
				<th scope="row"><?php _e('حساب بانکی پیش‌فرض', 'aban-v2'); ?></th>
				<td>
					<select name="aban_v2_default_bank_id" id="aban_v2_default_bank_id" class="regular-text">
						<option value=""><?php _e('— انتخاب حساب بانکی —', 'aban-v2'); ?></option>
					</select>
				</td>
			</tr>
			<tr class="aban-v2-pay-row aban-v2-pay-cash">
				<th scope="row"><?php _e('صندوق پیش‌فرض', 'aban-v2'); ?></th>
				<td>
					<select name="aban_v2_default_cash_register_id" id="aban_v2_default_cash_register_id" class="regular-text">
						<option value=""><?php _e('— انتخاب صندوق —', 'aban-v2'); ?></option>
					</select>
				</td>
			</tr>
		</table>
		<script>
		(function($){
			var savedWarehouse = '<?php echo esc_js((string) get_option('aban_v2_default_warehouse_id', '')); ?>';
			var savedBank = '<?php echo esc_js((string) get_option('aban_v2_default_bank_id', '')); ?>';
			var savedCashRegister = '<?php echo esc_js((string) $saved_cash_register_id); ?>';
			var savedCurrency = '<?php echo esc_js((string) $saved_currency_id); ?>';
			var savedShippingAdjustmentAccountId = <?php echo (int) $saved_shipping_adjustment_account_id; ?>;
			var savedFeeAdjustmentAccountId = <?php echo (int) $saved_fee_adjustment_account_id; ?>;
			var savedFeeDeductionAccountId = <?php echo (int) $saved_fee_deduction_account_id; ?>;
			var savedStockPullWhIds = <?php echo wp_json_encode(array_values(array_map('intval', isset($stock_pull_opts['warehouse_ids']) ? $stock_pull_opts['warehouse_ids'] : array()))); ?>;
			var savedInvoiceWhRuleIds = <?php echo wp_json_encode(array_map('intval', $inv_wh_saved_wids)); ?>;
			var savedInvoiceExtraTagIds = <?php echo wp_json_encode(array_values(array_map('intval', $saved_invoice_extra_tag_ids))); ?>;
			var invoiceTagOrphanSuffix = <?php echo wp_json_encode(__('(ذخیره‌شده)', 'aban-v2')); ?>;

			function abanV2FillInvoiceWarehouseRuleSelects(warehouses) {
				var warehousesList = warehouses || [];
				var pickLabelEmpty = <?php echo wp_json_encode(__('— انتخاب —', 'aban-v2')); ?>;
				$('#aban_v2_inv_wh_rules_table .aban-v2-inv-wh-select').each(function(index){
					var $sel = $(this);
					var prev = $sel.val();
					var fallback = '';
					if (savedInvoiceWhRuleIds && typeof savedInvoiceWhRuleIds[index] !== 'undefined' && savedInvoiceWhRuleIds[index] > 0) {
						fallback = String(savedInvoiceWhRuleIds[index]);
					}
					$sel.empty().append($('<option></option>').val('').text(pickLabelEmpty));
					warehousesList.forEach(function(w){
						var lbl = (w.code ? String(w.code) + ' — ' : '') + (w.name || String(w.id));
						$sel.append($('<option></option>').val(String(w.id)).text(lbl));
					});
					var desired = prev || fallback;
					if (desired !== '') {
						$sel.val(desired);
					}
				});
			}

			function abanV2TogglePaymentRows() {
				var v = $('input[name="aban_v2_invoice_payment_destination"]:checked').val();
				$('.aban-v2-pay-bank').toggle(v === 'bank');
				$('.aban-v2-pay-cash').toggle(v === 'cash_register');
			}
			$('input[name="aban_v2_invoice_payment_destination"]').on('change', abanV2TogglePaymentRows);
			abanV2TogglePaymentRows();

			function abanV2ToggleShippingAccountRow() {
				var mode = $('input[name="shipping_line_mode"]:checked').val() || 'service';
				$('.aban-v2-shipping-account-row').toggle(mode === 'account_adjustment');
			}
			$('input[name="shipping_line_mode"]').on('change', abanV2ToggleShippingAccountRow);
			abanV2ToggleShippingAccountRow();

			function abanV2FillShippingAccountSelect(accounts) {
				var $sel = $('#aban_v2_shipping_adjustment_account_id');
				if (!$sel.length) {
					return;
				}
				var keep = $sel.val();
				var desired = (keep && keep !== '0') ? keep : (savedShippingAdjustmentAccountId > 0 ? String(savedShippingAdjustmentAccountId) : '');
				$sel.empty().append($('<option></option>').val('0').text('<?php echo esc_js(__('— انتخاب حساب —', 'aban-v2')); ?>'));
				(accounts || []).forEach(function(a){
					if (!a || !a.id) {
						return;
					}
					var label = a.label || (((a.code || '') ? String(a.code) + ' — ' : '') + (a.name || String(a.id)));
					var $opt = $('<option></option>').val(String(a.id)).text(label);
					if (a.code) {
						$opt.attr('data-code', String(a.code));
					}
					$sel.append($opt);
				});
				if (desired !== '') {
					$sel.val(desired);
				}
				if (($sel.val() === null || $sel.val() === '0') && !desired) {
					var $default = $sel.find('option[data-code="60104"]').first();
					if ($default.length) {
						$sel.val($default.val());
					}
				}
				if (desired !== '' && ($sel.val() === null || $sel.val() === '0')) {
					$sel.append($('<option></option>').val(desired).text(desired + ' — ' + invoiceTagOrphanSuffix).prop('selected', true));
				}
			}

			function abanV2LoadShippingAccounts(isAuto) {
				var $btn = $('#aban_v2_load_shipping_accounts');
				var $st = $('#aban_v2_shipping_account_status');
				if (!$btn.length) {
					return;
				}
				if (!isAuto) {
					$btn.prop('disabled', true);
					$st.text('<?php echo esc_js(__('در حال بارگذاری...', 'aban-v2')); ?>').css('color', '');
				}
				$.post(aban_v2_ajax.ajax_url, {
					action: 'aban_v2_opening_inventory_accounts',
					nonce: aban_v2_ajax.nonce
				}).done(function(res){
					var accounts = (res && res.success && res.data && res.data.accounts) ? res.data.accounts : [];
					abanV2FillShippingAccountSelect(accounts);
					if (!isAuto) {
						$st.text(accounts.length ? '<?php echo esc_js(__('بارگذاری شد.', 'aban-v2')); ?>' : '<?php echo esc_js(__('حسابی برنگشت.', 'aban-v2')); ?>').css('color', accounts.length ? 'green' : 'red');
					}
				}).fail(function(){
					if (!isAuto) {
						$st.text('<?php echo esc_js(__('خطا در ارتباط با سرور', 'aban-v2')); ?>').css('color', 'red');
					}
				}).always(function(){
					if (!isAuto) {
						$btn.prop('disabled', false);
					}
				});
			}

			$('#aban_v2_load_shipping_accounts').on('click', function(){
				abanV2LoadShippingAccounts(false);
			});

			function abanV2ToggleFeeAccountRows() {
				var feeMode = $('input[name="fee_line_mode"]:checked').val() || 'service';
				var negMode = $('input[name="fee_negative_mode"]:checked').val() || 'line_discount';
				$('.aban-v2-fee-income-account-row').toggle(feeMode === 'account_adjustment');
				$('.aban-v2-fee-deduction-account-row').toggle(negMode === 'deduction_adjustment');
			}
			$('input[name="fee_line_mode"], input[name="fee_negative_mode"]').on('change', abanV2ToggleFeeAccountRows);
			abanV2ToggleFeeAccountRows();

			function abanV2FillFeeAccountSelect($sel, accounts, savedId, defaultCode) {
				if (!$sel.length) {
					return;
				}
				var keep = $sel.val();
				var desired = (keep && keep !== '0') ? keep : (savedId > 0 ? String(savedId) : '');
				$sel.empty().append($('<option></option>').val('0').text('<?php echo esc_js(__('— انتخاب حساب —', 'aban-v2')); ?>'));
				(accounts || []).forEach(function(a){
					if (!a || !a.id) {
						return;
					}
					var label = a.label || (((a.code || '') ? String(a.code) + ' — ' : '') + (a.name || String(a.id)));
					var $opt = $('<option></option>').val(String(a.id)).text(label);
					if (a.code) {
						$opt.attr('data-code', String(a.code));
					}
					$sel.append($opt);
				});
				if (desired !== '') {
					$sel.val(desired);
				}
				if (($sel.val() === null || $sel.val() === '0') && defaultCode) {
					var $def = $sel.find('option[data-code="' + defaultCode + '"]').first();
					if ($def.length) {
						$sel.val($def.val());
					}
				}
			}

			function abanV2LoadFeeAccounts(isAuto) {
				var $btn = $('#aban_v2_load_fee_accounts');
				var $st = $('#aban_v2_fee_account_status');
				if (!$btn.length) {
					return;
				}
				if (!isAuto) {
					$btn.prop('disabled', true);
					$st.text('<?php echo esc_js(__('در حال بارگذاری...', 'aban-v2')); ?>').css('color', '');
				}
				$.post(aban_v2_ajax.ajax_url, {
					action: 'aban_v2_opening_inventory_accounts',
					nonce: aban_v2_ajax.nonce
				}).done(function(res){
					var accounts = (res && res.success && res.data && res.data.accounts) ? res.data.accounts : [];
					abanV2FillFeeAccountSelect($('#aban_v2_fee_adjustment_account_id'), accounts, savedFeeAdjustmentAccountId, '60101');
					abanV2FillFeeAccountSelect($('#aban_v2_fee_deduction_account_id'), accounts, savedFeeDeductionAccountId, '70902');
					if (!isAuto) {
						$st.text(accounts.length ? '<?php echo esc_js(__('بارگذاری شد.', 'aban-v2')); ?>' : '<?php echo esc_js(__('حسابی برنگشت.', 'aban-v2')); ?>').css('color', accounts.length ? 'green' : 'red');
					}
				}).fail(function(){
					if (!isAuto) {
						$st.text('<?php echo esc_js(__('خطا در ارتباط با سرور', 'aban-v2')); ?>').css('color', 'red');
					}
				}).always(function(){
					if (!isAuto) {
						$btn.prop('disabled', false);
					}
				});
			}
			$('#aban_v2_load_fee_accounts').on('click', function(){
				abanV2LoadFeeAccounts(false);
			});

			function abanV2ToggleGatewaySettlementFields() {
				var mode = $('#aban_v2_gateway_settlement_mode').val() || 'off';
				$('.aban-v2-gateway-settle-percent').toggle(mode === 'percent');
				$('.aban-v2-gateway-settle-fixed').toggle(mode === 'fixed');
				$('.aban-v2-gateway-settle-rules').toggle(mode === 'rules');
				$('.aban-v2-gateway-settle-meta').toggle(mode === 'order_meta');
			}
			$('#aban_v2_gateway_settlement_mode').on('change', abanV2ToggleGatewaySettlementFields);
			abanV2ToggleGatewaySettlementFields();

			function abanV2LoadWarehousesBanksCurrencies(isAuto) {
				var $btn = $('#aban_v2_load_warehouses_banks');
				var $status = $('#aban_v2_wh_bank_status');
				if (!isAuto) {
					$btn.prop('disabled', true);
				}
				if (!isAuto) {
					$status.text('<?php echo esc_js(__('در حال بارگذاری...', 'aban-v2')); ?>').css('color', '');
				}
				$.post(aban_v2_ajax.ajax_url, {
					action: 'aban_v2_get_warehouses_and_banks',
					nonce: aban_v2_ajax.nonce
				}).done(function(res){
					if (!res) {
						$status.text('<?php echo esc_js(__('خطا در بارگذاری', 'aban-v2')); ?>').css('color', 'red');
						return;
					}
					if (typeof res.saved_bank_id !== 'undefined') {
						savedBank = String(res.saved_bank_id || '');
					}
					if (typeof res.saved_cash_register_id !== 'undefined') {
						savedCashRegister = String(res.saved_cash_register_id || '');
					}

					var $wh = $('#aban_v2_default_warehouse_id');
					$wh.find('option:not(:first)').remove();
					(res.warehouses || []).forEach(function(w){
						$wh.append($('<option></option>').val(String(w.id)).text((w.code ? w.code + ' - ' : '') + w.name));
					});
					if (savedWarehouse !== '') {
						$wh.val(String(savedWarehouse));
					}
					var $spwh = $('#aban_v2_stock_pull_wh_select');
					if ($spwh.length) {
						$spwh.empty();
						(res.warehouses || []).forEach(function(w){
							var label = (w.code ? w.code + ' - ' : '') + w.name;
							$spwh.append($('<option></option>').val(String(w.id)).text(label));
						});
						if (savedStockPullWhIds && savedStockPullWhIds.length) {
							savedStockPullWhIds.forEach(function(id){
								$spwh.find('option[value="' + String(id) + '"]').prop('selected', true);
							});
						}
					}
					abanV2FillInvoiceWarehouseRuleSelects(res.warehouses || []);

					var $bank = $('#aban_v2_default_bank_id');
					$bank.find('option:not(:first)').remove();
					(res.banks || []).forEach(function(b){
						$bank.append($('<option></option>').val(String(b.id)).text((b.code ? b.code + ' - ' : '') + b.name));
					});
					if (savedBank !== '') {
						$bank.val(String(savedBank));
					}
					var $cash = $('#aban_v2_default_cash_register_id');
					$cash.find('option:not(:first)').remove();
					(res.cash_registers || []).forEach(function(c){
						$cash.append($('<option></option>').val(String(c.id)).text((c.code ? c.code + ' - ' : '') + c.name));
					});
					if (savedCashRegister !== '') {
						$cash.val(String(savedCashRegister));
					}
					var $cur = $('#aban_v2_currency_id');
					var $keep = $cur.find('option[value="0"]');
					$cur.find('option').not($keep).remove();
					(res.currencies || []).forEach(function(c){
						var label = (c.code ? c.code + ' — ' : '') + (c.title || '');
						if (c.is_default) {
							label += ' <?php echo esc_js(__('(پیش‌فرض کسب‌وکار)', 'aban-v2')); ?>';
						}
						$cur.append($('<option></option>').val(String(c.id)).text(label));
					});
					if (savedCurrency !== '' && savedCurrency !== '0') {
						$cur.val(String(savedCurrency));
					}

					var warnMsg = (res.warnings && res.warnings.length) ? res.warnings.join(' — ') : '';
					var errMsg = (res.errors && res.errors.length) ? res.errors.join(' — ') : (res.message || '');
					if (!res.success) {
						$status.text(errMsg || '<?php echo esc_js(__('خطا در بارگذاری', 'aban-v2')); ?>').css('color', 'red');
					} else if (warnMsg) {
						$status.text(warnMsg).css('color', '#b32d2e');
					} else if (!isAuto) {
						$status.text('<?php echo esc_js(__('بارگذاری شد.', 'aban-v2')); ?>').css('color', 'green');
					} else {
						$status.text('').css('color', '');
					}
				}).fail(function(){
					$status.text('<?php echo esc_js(__('خطا در ارتباط با سرور', 'aban-v2')); ?>').css('color', 'red');
				}).always(function(){
					if (!isAuto) {
						$btn.prop('disabled', false);
					}
				});
			}

			$('#aban_v2_load_warehouses_banks').on('click', function(){
				abanV2LoadWarehousesBanksCurrencies(false);
			});

			$(function(){
				abanV2LoadWarehousesBanksCurrencies(true);
				abanV2LoadShippingAccounts(true);
				abanV2LoadFeeAccounts(true);
			});

			$('#aban_v2_stock_pull_now_btn').on('click', function(){
				var $btn = $(this);
				var $st = $('#aban_v2_stock_pull_now_status');
				$btn.prop('disabled', true);
				$st.text('<?php echo esc_js(__('در حال به‌روزرسانی موجودی...', 'aban-v2')); ?>').css('color', '');
				$.post(aban_v2_ajax.ajax_url, {
					action: 'aban_v2_pull_stock_now',
					nonce: aban_v2_ajax.nonce
				}).done(function(res){
					if (res && res.success) {
						$st.text(res.message || '<?php echo esc_js(__('انجام شد.', 'aban-v2')); ?>').css('color', 'green');
					} else {
						$st.text((res && res.message) ? res.message : '<?php echo esc_js(__('خطا', 'aban-v2')); ?>').css('color', 'red');
					}
				}).fail(function(){
					$st.text('<?php echo esc_js(__('خطا در ارتباط با سرور', 'aban-v2')); ?>').css('color', 'red');
				}).always(function(){
					$btn.prop('disabled', false);
				});
			});

			$('#aban_v2_stock_conflict_btn').on('click', function(){
				var $btn = $(this);
				var $st = $('#aban_v2_stock_conflict_status');
				var $out = $('#aban_v2_stock_conflict_out');
				$btn.prop('disabled', true);
				$st.text('<?php echo esc_js(__('در حال مقایسه...', 'aban-v2')); ?>').css('color', '');
				$out.hide().text('');
				$.post(aban_v2_ajax.ajax_url, {
					action: 'aban_v2_stock_conflicts',
					nonce: aban_v2_ajax.nonce
				}).done(function(res){
					if (res && res.success) {
						var n = (res.conflict_count != null) ? res.conflict_count : ((res.items && res.items.length) || 0);
						$st.text('<?php echo esc_js(__('اختلاف‌ها:', 'aban-v2')); ?> ' + n).css('color', n ? '#b32d2e' : 'green');
						$out.show().text(JSON.stringify(res.items || [], null, 2));
					} else {
						$st.text((res && res.message) ? res.message : '<?php echo esc_js(__('خطا', 'aban-v2')); ?>').css('color', 'red');
					}
				}).fail(function(){
					$st.text('<?php echo esc_js(__('خطا در ارتباط با سرور', 'aban-v2')); ?>').css('color', 'red');
				}).always(function(){
					$btn.prop('disabled', false);
				});
			});

			function abanV2SeedInvoiceExtraTagSelectPlaceholder() {
				var $sel = $('#aban_v2_invoice_extra_tag_select');
				if (!$sel.length) {
					return;
				}
				$sel.empty();
				(savedInvoiceExtraTagIds || []).forEach(function(id){
					id = parseInt(id, 10);
					if (!id || id < 1) {
						return;
					}
					var sid = String(id);
					$sel.append($('<option></option>').val(sid).text(sid + ' — ' + invoiceTagOrphanSuffix).prop('selected', true));
				});
			}

			function abanV2ApplyInvoiceExtraTagSelection($sel, desiredList) {
				var want = {};
				(desiredList || []).forEach(function(v){ want[String(v)] = true; });
				$sel.find('option').each(function(){
					var v = $(this).val();
					$(this).prop('selected', !!(v !== '' && want[v]));
				});
			}

			function abanV2LoadInvoiceTags(isAuto) {
				var $btn = $('#aban_v2_load_invoice_tags');
				var $sel = $('#aban_v2_invoice_extra_tag_select');
				var $st = $('#aban_v2_invoice_tags_status');
				if (!$sel.length) {
					return;
				}
				var cv = $sel.val();
				var prevSel = (cv && $.isArray(cv) && cv.length) ? cv.map(String) : (savedInvoiceExtraTagIds || []).map(String);

				if (!isAuto) {
					$btn.prop('disabled', true);
				}
				if ($st.length && isAuto) {
					$st.text('');
				}
				if (!isAuto) {
					$st.text('<?php echo esc_js(__('در حال بارگذاری...', 'aban-v2')); ?>').css('color', '');
				}

				$.post(aban_v2_ajax.ajax_url, {
					action: 'aban_v2_get_invoice_tags',
					nonce: aban_v2_ajax.nonce
				}).done(function(res){
					var tags = (res.success && res.tags && res.tags.length) ? res.tags : [];

					var byRemote = {};
					tags.forEach(function(t){ byRemote[String(t.id)] = t; });

					$sel.empty();
					tags.forEach(function(t){
						var sid = String(t.id);
						var label = sid + ' — ' + (t.name || '');
						$sel.append($('<option></option>').val(sid).text(label));
					});

					prevSel.forEach(function(s){
						var id = parseInt(s, 10);
						if (!id || id < 1 || byRemote[String(id)]) {
							return;
						}
						var sid = String(id);
						$sel.append($('<option></option>').val(sid).text(sid + ' — ' + invoiceTagOrphanSuffix));
					});

					if (!$sel.find('option').length) {
						var msg = '';
						if (res.success && (!tags || !tags.length)) {
							msg = '<?php echo esc_js(__('برچسبی در آبان یافت نشد.', 'aban-v2')); ?>';
						} else {
							msg = (res.message && String(res.message)) ? String(res.message) : '<?php echo esc_js(__('دریافت برچسب‌ها ناموفق بود.', 'aban-v2')); ?>';
						}
						if ($st.length && !(isAuto && savedInvoiceExtraTagIds && savedInvoiceExtraTagIds.length && !tags.length)) {
							$st.text(msg).css('color', 'red');
						}
					}

					abanV2ApplyInvoiceExtraTagSelection($sel, prevSel);

					if ($st.length) {
						if (tags.length) {
							$st.css('color', '').text('<?php echo esc_js(__('فهرست به‌روز شد.', 'aban-v2')); ?>');
						} else if (isAuto && savedInvoiceExtraTagIds && savedInvoiceExtraTagIds.length && res.success) {
							$st.css('color', '').text('<?php echo esc_js(__('شناسه‌های ذخیره‌شده نمایش داده شد؛ نام برچسب پس از دریافت موفق فهرست به‌روز می‌شود.', 'aban-v2')); ?>');
						}
					}
				}).fail(function(){
					abanV2SeedInvoiceExtraTagSelectPlaceholder();
					abanV2ApplyInvoiceExtraTagSelection($sel, prevSel);
					if (!isAuto && $st.length) {
						$st.text('<?php echo esc_js(__('خطا در ارتباط با سرور', 'aban-v2')); ?>').css('color', 'red');
					}
				}).always(function(){
					if (!$btn.length) {
						return;
					}
					if (!isAuto) {
						$btn.prop('disabled', false);
					}
				});
			}

			abanV2SeedInvoiceExtraTagSelectPlaceholder();
			$(function(){
				abanV2LoadInvoiceTags(true);
			});
			$('#aban_v2_load_invoice_tags').on('click', function(){ abanV2LoadInvoiceTags(false); });
		})(jQuery);
		</script>
		</div>

		<div class="aban-v2-tab-panel" data-tab="inventory" hidden>
			<input type="hidden" name="aban_v2_inventory_policy_fields" value="1" />
			<h2><?php esc_html_e('سیاست موجودی (منبع حقیقت)', 'aban-v2'); ?></h2>
			<p class="description">
				<?php esc_html_e('عدد موجودی در همگام‌سازی محصول منتقل نمی‌شود. ابتدا مشخص کنید کدام سیستم مرجع است تا از دوبار شمردن جلوگیری شود.', 'aban-v2'); ?>
			</p>
			<table class="form-table">
				<tr>
					<th scope="row"><?php esc_html_e('منبع حقیقت موجودی', 'aban-v2'); ?></th>
					<td>
						<label style="display:block;margin-bottom:8px;">
							<input type="radio" name="inventory_source_of_truth" value="aban" <?php checked($inventory_policy['source_of_truth'], 'aban'); ?>>
							<strong><?php esc_html_e('آبان (پیشنهادی برای فروشگاه متصل به حسابداری)', 'aban-v2'); ?></strong>
						</label>
						<p class="description" style="margin:0 0 12px 1.5em;">
							<?php esc_html_e('فاکتور خرید/حواله انبار موجودی را در آبان تغییر می‌دهد؛ سپس با کشش موجودی (Cron یا پوش خودکار) به ووکامرس منتقل می‌شود. موجودی دستی در ووکامرس به آبان برنمی‌گردد.', 'aban-v2'); ?>
						</p>
						<label style="display:block;margin-bottom:8px;">
							<input type="radio" name="inventory_source_of_truth" value="woocommerce" <?php checked($inventory_policy['source_of_truth'], 'woocommerce'); ?>>
							<strong><?php esc_html_e('ووکامرس', 'aban-v2'); ?></strong>
						</label>
						<p class="description" style="margin:0 0 12px 1.5em;">
							<?php esc_html_e('تغییر عدد موجودی در ووکامرس یک حواله تعدیل در آبان می‌سازد تا عددها هم‌تراز شوند. کشش از آبان به‌صورت خودکار اعمال نمی‌شود.', 'aban-v2'); ?>
						</p>
						<label style="display:block;margin-bottom:8px;">
							<input type="radio" name="inventory_source_of_truth" value="manual" <?php checked($inventory_policy['source_of_truth'], 'manual'); ?>>
							<strong><?php esc_html_e('دستی / بدون همگام‌سازی عددی خودکار', 'aban-v2'); ?></strong>
						</label>
						<p class="description" style="margin:0 0 0 1.5em;">
							<?php esc_html_e('فقط موجودی افتتاحیه و عملیات دستی. برای جلوگیری از سردرگمی تا وقتی workflow مشخص نشده.', 'aban-v2'); ?>
						</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><?php esc_html_e('ارسال عدد از ووکامرس به آبان', 'aban-v2'); ?></th>
					<td>
						<label>
							<input type="checkbox" name="push_wc_qty_to_aban" value="1" <?php checked(!empty($inventory_policy['push_wc_qty_to_aban'])); ?>>
							<?php esc_html_e('با تغییر موجودی در ووکامرس، حواله تعدیل در آبان ثبت شود', 'aban-v2'); ?>
						</label>
						<p class="description">
							<?php esc_html_e('فقط وقتی منبع حقیقت «ووکامرس» است اثر دارد. نیاز به انبار پیش‌فرض و دسترسی inventory.write روی کلید API دارد. اگر قبلاً موجودی افتتاحیه زده‌اید، این گزینه را فقط با آگاهی از ریسک دوبار شمردن فعال کنید.', 'aban-v2'); ?>
						</p>
						<?php if (!empty($ob_inv_done) && !empty($inventory_policy['push_wc_qty_to_aban'])) : ?>
							<div class="notice notice-warning inline"><p>
								<?php esc_html_e('هشدار: موجودی افتتاحیه قبلاً تکمیل شده و ارسال عددی از ووکامرس نیز فعال است — مراقب دوبار شمردن باشید.', 'aban-v2'); ?>
							</p></div>
						<?php endif; ?>
					</td>
				</tr>
				<tr>
					<th scope="row"><?php esc_html_e('پذیرش پوش موجودی از آبان', 'aban-v2'); ?></th>
					<td>
						<label>
							<input type="checkbox" name="accept_remote_stock_push" value="1" <?php checked(!empty($inventory_policy['accept_remote_stock_push'])); ?>>
							<?php esc_html_e('پس از قطعی شدن حواله انبار در آبان، موجودی فروشگاه به‌صورت خودکار به‌روز شود', 'aban-v2'); ?>
						</label>
						<p class="description">
							<?php esc_html_e('فقط وقتی منبع حقیقت «آبان» است. نیاز به پیکربندی پل (Store URL + Bridge Token) در پنل آبان دارد.', 'aban-v2'); ?>
						</p>
					</td>
				</tr>
			</table>

			<h2><?php esc_html_e('وضعیت و توصیه‌ها', 'aban-v2'); ?></h2>
			<?php
			$rec = isset($inventory_status['recommended']) && is_array($inventory_status['recommended']) ? $inventory_status['recommended'] : array();
			$warns = isset($inventory_status['warnings']) && is_array($inventory_status['warnings']) ? $inventory_status['warnings'] : array();
			?>
			<ul style="list-style:disc;padding-right:1.5em;">
				<?php foreach ($rec as $rk => $rok) : ?>
					<li>
						<?php echo !empty($rok) ? '✅' : '⚠️'; ?>
						<code><?php echo esc_html((string) $rk); ?></code>
						—
						<?php echo !empty($rok) ? esc_html__('انجام شده', 'aban-v2') : esc_html__('نیاز به اقدام', 'aban-v2'); ?>
					</li>
				<?php endforeach; ?>
			</ul>
			<?php if (!empty($warns)) : ?>
				<div class="notice notice-warning inline"><p>
					<?php esc_html_e('هشدارهای پیکربندی:', 'aban-v2'); ?>
					<?php echo esc_html(implode(', ', $warns)); ?>
				</p></div>
			<?php endif; ?>

			<p>
				<button type="button" class="button" id="aban_v2_stock_conflict_btn"><?php esc_html_e('بررسی اختلاف موجودی (نمونه)', 'aban-v2'); ?></button>
				<span id="aban_v2_stock_conflict_status" class="description" style="margin-right:12px;"></span>
			</p>
			<pre id="aban_v2_stock_conflict_out" style="display:none;max-height:240px;overflow:auto;background:#f6f7f7;padding:10px;direction:ltr;text-align:left;"></pre>

			<h2><?php esc_html_e('سوالات متداول موجودی', 'aban-v2'); ?></h2>
			<details open>
				<summary><strong><?php esc_html_e('چرا در ووکامرس ۵ زدم ولی در آبان صفر است؟', 'aban-v2'); ?></strong></summary>
				<p><?php esc_html_e('چون همگام‌سازی محصول فقط پرچم ردیابی را می‌فرستد، نه عدد. برای ثبت اولیه از تب «موجودی افتتاحیه» استفاده کنید، یا فاکتور خرید/رسید انبار در آبان بزنید.', 'aban-v2'); ?></p>
			</details>
			<details>
				<summary><strong><?php esc_html_e('چرا فاکتور خرید موجودی سایت را عوض نمی‌کند؟', 'aban-v2'); ?></strong></summary>
				<p><?php esc_html_e('به‌صورت پیش‌فرض فقط موجودی داخل آبان عوض می‌شود. منبع حقیقت را «آبان» بگذارید، پذیرش پوش را فعال کنید (یا Cron کشش موجودی در تب فاکتور)، سپس «اجرا هم‌اکنون» را بزنید.', 'aban-v2'); ?></p>
			</details>
			<details>
				<summary><strong><?php esc_html_e('چطور از دوبار شمردن جلوگیری کنم؟', 'aban-v2'); ?></strong></summary>
				<p><?php esc_html_e('یک منبع حقیقت انتخاب کنید. اگر آبان مرجع است: موجودی افتتاحیه را فقط یک‌بار بزنید، بعد از آن عدد را از ووکامرس دوباره نفرستید، کاهش موجودی سفارش ووکامرس را خاموش کنید و فقط از کشش/پوش آبان استفاده کنید.', 'aban-v2'); ?></p>
			</details>
		</div>

		<div class="aban-v2-tab-panel" data-tab="opening_inv" hidden>
			<h2 class="screen-reader-text"><?php esc_html_e('موجودی افتتاحیه ووکامرس در آبان', 'aban-v2'); ?></h2>
			<?php if ($ob_inv_done) : ?>
				<div class="notice notice-success inline"><p><?php esc_html_e('ثبت موجودی اولیه از ووکامرس به تراز افتتاحیه یک‌بار با موفقیت انجام شده است. این بخش غیرفعال است.', 'aban-v2'); ?></p></div>
			<?php elseif (!get_option('aban_v2_enabled')) : ?>
				<div class="notice notice-warning inline"><p><?php esc_html_e('ابتدا افزونه را فعال و متصل کنید.', 'aban-v2'); ?></p></div>
			<?php else : ?>
				<?php
				$ob_inv_ui = Aban_V2_Opening_Inventory_Service::get_connection_prereq_for_ui();
				$ob_chk = $ob_inv_ui['checklist'];
				$ob_pending = Aban_V2_Opening_Inventory_Service::get_pending_job_summary_for_user(get_current_user_id());
				?>
				<style>
					.aban-v2-obinv-checklist { margin: 12px 0 16px; max-width: 46rem; }
					.aban-v2-obinv-checklist h3 { margin: 0 0 8px; font-size: 14px; }
					.aban-v2-obinv-checklist ul { list-style: none; margin: 0; padding: 0; }
					.aban-v2-obinv-checklist li { padding: 6px 10px; margin: 4px 0; border-radius: 4px; border: 1px solid #c3c4c7; }
					.aban-v2-obinv-checklist li.is-ok { background: #edfaef; border-color: #46b450; }
					.aban-v2-obinv-checklist li.is-bad { background: #fcf0f1; border-color: #d63638; }
					.aban-v2-obinv-preview table { width: 100%; max-width: 50rem; border-collapse: collapse; margin-top: 8px; }
					.aban-v2-obinv-preview th, .aban-v2-obinv-preview td { border: 1px solid #ccd0d4; padding: 6px 8px; font-size: 12px; }
					#aban_v2_obinv_progress_wrap progress { width: min(420px, 100%); height: 18px; vertical-align: middle; margin-inline-start: 8px; }
				</style>
				<p class="description" style="max-width:50rem;">
					<?php esc_html_e('کالاهای منتشرشده با مدیریت موجودی و تعداد › ۰ به‌صورت دسته‌ای در آبان همگام، سپس در تراز افتتاحیهٔ همان سال مالی که از آبان برای افزونه خوانده و ذخیره شده ادغام می‌شوند. در صورت خالی بودن سال مالی، با «بارگذاری حساب‌ها از آبان» یا باز کردن تب اتصال دوباره همگام می‌شود. قبل از اجرا گزینه‌ها را ذخیره کنید و دسترسی API به opening_balance و chart_of_accounts را بررسی کنید.', 'aban-v2'); ?>
				</p>
				<p class="description" style="max-width:50rem;">
					<?php esc_html_e('توجه: سیاست تاریخ سفارش و سال مالی در تب «همگام‌سازی» فقط روی همگام‌سازی فاکتور سفارش اثر دارد؛ موجودی افتتاحیه جداگانه بر اساس سال مالی ذخیره‌شده در افزونه و API تراز افتتاحیه عمل می‌کند.', 'aban-v2'); ?>
				</p>
				<?php if ($ob_pending) : ?>
					<div class="notice notice-info inline" id="aban_v2_obinv_pending_notice"><p>
						<?php
						if (!empty($ob_pending['needs_finalize'])) {
							esc_html_e('نشست قبلی ذخیره شده و فقط مرحلهٔ نهایی‌سازی مانده است. با همان دکمهٔ «شروع ثبت موجودی اولیه (گروهی)» ادامه دهید (گزینه‌ها باید با آن اجرا هم‌خوان باشند).', 'aban-v2');
						} else {
							echo esc_html(
								sprintf(
									/* translators: 1: processed line count, 2: total line items */
									__('نشست نیمه‌تمام: %1$d از %2$d قلم پردازش شده است؛ با «شروع ثبت موجودی اولیه (گروهی)» ادامه دهید.', 'aban-v2'),
									(int) $ob_pending['cursor'],
									(int) $ob_pending['total']
								)
							);
						}
						?>
					</p></div>
				<?php endif; ?>
				<div class="aban-v2-obinv-checklist" id="aban_v2_obinv_checklist_wrap">
					<h3><?php esc_html_e('پیش‌نیازها', 'aban-v2'); ?></h3>
					<ul id="aban_v2_obinv_checklist" aria-label="<?php esc_attr_e('وضعیت پیش‌نیازهای اتصال و فاکتور', 'aban-v2'); ?>">
						<li data-key="enabled" class="<?php echo !empty($ob_chk['enabled']) ? 'is-ok' : 'is-bad'; ?>"><?php esc_html_e('افزونهٔ آبان فعال است', 'aban-v2'); ?></li>
						<li data-key="api_key" class="<?php echo !empty($ob_chk['api_key']) ? 'is-ok' : 'is-bad'; ?>"><?php esc_html_e('کلید API ذخیره شده است', 'aban-v2'); ?></li>
						<li data-key="business" class="<?php echo !empty($ob_chk['business']) ? 'is-ok' : 'is-bad'; ?>"><?php esc_html_e('کسب‌وکار متصل است', 'aban-v2'); ?></li>
						<li data-key="fiscal_year" class="<?php echo !empty($ob_chk['fiscal_year']) ? 'is-ok' : 'is-bad'; ?>"><?php esc_html_e('سال مالی جاری برای افزونه در دسترس است', 'aban-v2'); ?></li>
						<li data-key="warehouse" class="<?php echo !empty($ob_chk['warehouse']) ? 'is-ok' : 'is-bad'; ?>"><?php esc_html_e('انبار: پیش‌فرض تب فاکتور یا شناسهٔ انبار در همین فرم', 'aban-v2'); ?></li>
						<li data-key="currency" class="<?php echo !empty($ob_chk['currency']) ? 'is-ok' : 'is-bad'; ?>"><?php esc_html_e('ارز سند (از تب فاکتور / آبان) قابل تشخیص است', 'aban-v2'); ?></li>
					</ul>
				</div>
				<div id="aban-v2-obinv-initial" hidden
					data-inventory-id="<?php echo esc_attr((string) (int) $ob_inv_prefs['inventory_account_id']); ?>"
					data-equity-id="<?php echo esc_attr((string) (int) $ob_inv_prefs['equity_account_id']); ?>"></div>
				<table class="form-table" id="aban-v2-opening-inv-form">
					<tr>
						<th scope="row"><?php esc_html_e('جستجوی حساب', 'aban-v2'); ?></th>
						<td>
							<label class="screen-reader-text" for="aban_v2_obinv_account_search"><?php esc_html_e('فیلتر فهرست حساب‌های موجودی و حقوق صاحبان سهام', 'aban-v2'); ?></label>
							<input type="search" id="aban_v2_obinv_account_search" class="regular-text" autocomplete="off"
								placeholder="<?php esc_attr_e('کد یا نام حساب…', 'aban-v2'); ?>">
							<p class="description"><?php esc_html_e('فقط حساب‌های بدون زیرمجموعه (برگ) در فهرست نمایش داده می‌شوند؛ با این فیلد می‌توانید فهرست را محدود کنید.', 'aban-v2'); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e('مالیات در بهای واحد', 'aban-v2'); ?></th>
						<td>
							<label>
								<input type="checkbox" name="ob_inv_include_tax" id="ob_inv_include_tax" value="1" <?php checked(!empty($ob_inv_prefs['include_tax'])); ?>>
								<?php esc_html_e('بله — مالیات بر ارزش افزوده (در صورت تنظیم در ووکامرس) در بهای واحد ارزش‌گذاری موجودی لحاظ شود؛ در غیر این صورت بهای خالص (بدون مالیات) استفاده می‌شود.', 'aban-v2'); ?>
							</label>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e('مبنای بهای تمام‌شده', 'aban-v2'); ?></th>
						<td>
							<select name="ob_inv_cost_basis" id="ob_inv_cost_basis">
								<option value="regular" <?php selected($ob_inv_prefs['cost_basis'], 'regular'); ?>><?php esc_html_e('قیمت اصلی (یا قیمت فروش در صورت خالی بودن اصلی)', 'aban-v2'); ?></option>
								<option value="sale" <?php selected($ob_inv_prefs['cost_basis'], 'sale'); ?>><?php esc_html_e('قیمت فروش جاری', 'aban-v2'); ?></option>
								<option value="zero" <?php selected($ob_inv_prefs['cost_basis'], 'zero'); ?>><?php esc_html_e('صفر — فقط تعداد (بدون بدهکار به حساب موجودی مگر تراز خودکار)', 'aban-v2'); ?></option>
							</select>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e('بستن خودکار تراز', 'aban-v2'); ?></th>
						<td>
							<label>
								<input type="checkbox" name="ob_inv_auto_balance" id="ob_inv_auto_balance" value="1" <?php checked(!empty($ob_inv_prefs['auto_balance_to_equity'])); ?>>
								<?php esc_html_e('اختلاف بدهکار/بستانکار تراز افتتاحیه به‌صورت خودکار به حساب حقوق صاحبان سهام بسته شود.', 'aban-v2'); ?>
							</label>
						</td>
					</tr>
					<tr class="aban-v2-obinv-equity-row">
						<th scope="row"><?php esc_html_e('حساب حقوق صاحبان سهام', 'aban-v2'); ?></th>
						<td>
							<select name="ob_inv_equity_account_id" id="ob_inv_equity_account_id" class="regular-text aban-v2-obinv-accounts">
								<option value="0"><?php esc_html_e('— انتخاب —', 'aban-v2'); ?></option>
							</select>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e('حساب موجودی کالا', 'aban-v2'); ?></th>
						<td>
							<select name="ob_inv_inventory_account_id" id="ob_inv_inventory_account_id" class="regular-text aban-v2-obinv-accounts">
								<option value="0"><?php esc_html_e('— انتخاب —', 'aban-v2'); ?></option>
							</select>
							<button type="button" class="button" id="aban_v2_obinv_load_accounts"><?php esc_html_e('بارگذاری حساب‌ها از آبان', 'aban-v2'); ?></button>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e('انبار (اختیاری)', 'aban-v2'); ?></th>
						<td>
							<input type="number" name="ob_inv_warehouse_override" id="ob_inv_warehouse_override" class="small-text" min="0" step="1"
								value="<?php echo esc_attr((string) (int) $ob_inv_prefs['warehouse_override']); ?>"
								placeholder="<?php esc_attr_e('۰ = انبار پیش‌فرض تب فاکتور', 'aban-v2'); ?>">
							<p class="description"><?php esc_html_e('در صورت ۰، همان انبار پیش‌فرض ذخیره‌شده در تب فاکتور استفاده می‌شود.', 'aban-v2'); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e('اندازهٔ هر دسته', 'aban-v2'); ?></th>
						<td>
							<input type="number" name="ob_inv_batch_size" id="ob_inv_batch_size" class="small-text" min="3" max="40" step="1"
								value="<?php echo esc_attr((string) (int) $ob_inv_prefs['batch_size']); ?>">
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e('نهایی‌سازی سند', 'aban-v2'); ?></th>
						<td>
							<label>
								<input type="checkbox" name="ob_inv_do_post" id="ob_inv_do_post" value="1" <?php checked(!empty($ob_inv_prefs['do_post'])); ?>>
								<?php esc_html_e('پس از ذخیرهٔ کامل، سند تراز افتتاحیه در آبان نهایی (قفل) شود.', 'aban-v2'); ?>
							</label>
						</td>
					</tr>
				</table>
				<p>
					<button type="button" class="button" id="aban_v2_obinv_preview"><?php esc_html_e('پیش‌نمایش اقلام و تخمین دسته‌ها', 'aban-v2'); ?></button>
				</p>
				<div id="aban_v2_obinv_preview_box" class="aban-v2-obinv-preview" hidden></div>
				<div id="aban_v2_obinv_progress_wrap" style="display:none;margin:10px 0;">
					<span id="aban_v2_obinv_progress_label" class="description"></span>
					<progress id="aban_v2_obinv_progress" max="100" value="0"></progress>
				</div>
				<p>
					<button type="button" class="button button-primary" id="aban_v2_obinv_run" <?php disabled(!get_option('aban_v2_enabled')); ?>>
						<?php esc_html_e('شروع ثبت موجودی اولیه (گروهی)', 'aban-v2'); ?>
					</button>
					<button type="button" class="button" id="aban_v2_obinv_cancel" style="display:none;margin-inline-start:8px;" title="<?php echo esc_attr(__('پردازش بعد از اتمام دستهٔ جاری قطع می‌شود.', 'aban-v2')); ?>">
						<?php esc_html_e('توقف امن پس از دسته', 'aban-v2'); ?>
					</button>
					<span id="aban_v2_obinv_status" class="description" style="margin-right:12px;" role="status" aria-live="polite"></span>
				</p>
				<p class="description" id="aban_v2_obinv_cancel_hint" style="display:none;"><?php esc_html_e('توقف امن: دستهٔ در حال اجرا کامل می‌شود، سپس پردازش قطع می‌شود و می‌توانید بعداً ادامه دهید.', 'aban-v2'); ?></p>
				<p>
					<button type="button" class="button" id="aban_v2_obinv_copy_log"><?php esc_html_e('کپی لاگ', 'aban-v2'); ?></button>
				</p>
				<pre id="aban_v2_obinv_log" style="max-height:220px;overflow:auto;background:#f6f7f7;padding:10px;font-size:12px;display:none;"></pre>
			<?php endif; ?>
		</div>

		<div class="aban-v2-tab-panel" data-tab="extra" hidden>
			<h2 class="screen-reader-text"><?php esc_html_e('تنظیمات اضافی', 'aban-v2'); ?></h2>
		<table class="form-table">
			<tr>
				<th scope="row"><?php _e('فیلدهای اضافی checkout', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="add_checkout_fields" value="1" <?php checked($add_checkout_fields); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('اضافه کردن فیلد کد ملی و کد اقتصادی به صفحه تسویه حساب', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tr>
				<th scope="row"><?php _e('حالت Debug', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="debug_mode" value="1" <?php checked($debug_mode); ?>>
						<?php _e('فعال', 'aban-v2'); ?>
					</label>
					<p class="description"><?php _e('ثبت جزئیات کامل API requests برای عیب‌یابی', 'aban-v2'); ?></p>
				</td>
			</tr>

			<tr>
				<th scope="row"><?php esc_html_e('حذف داده‌ها هنگام Uninstall', 'aban-v2'); ?></th>
				<td>
					<label>
						<input type="checkbox" name="aban_v2_delete_data_on_uninstall" value="1" <?php checked($delete_data_on_uninstall); ?>>
						<?php esc_html_e('با حذف افزونه، جداول نگاشت، صف، لاگ و تمام گزینه‌های aban_v2 پاک شوند', 'aban-v2'); ?>
					</label>
					<p class="description"><?php esc_html_e('به‌صورت پیش‌فرض خاموش است تا با حذف تصادفی افزونه داده‌ها از بین نروند. برای تعویض کسب‌وکار از «قطع اتصال» یا «تغییر کسب‌وکار» استفاده کنید؛ نیازی به حذف افزونه نیست.', 'aban-v2'); ?></p>
				</td>
			</tr>
		</table>
		</div>

		<div class="aban-v2-tab-panel" data-tab="update" hidden>
			<h2 class="screen-reader-text"><?php esc_html_e('به‌روزرسانی افزونه از مخزن', 'aban-v2'); ?></h2>
			<p class="description" style="max-width:54rem;margin-top:0;"><?php esc_html_e('نسخه از فایل aban-v2.php در مخزن (مسیر raw) خوانده می‌شود و بستهٔ zip همان شاخه جایگزین می‌شود. برای آدرس دلخواه، ثابت‌های ABAN_V2_UPDATE_RAW_PHP_URL و ABAN_V2_UPDATE_ARCHIVE_ZIP_URL را در wp-config تنظیم کنید.', 'aban-v2'); ?></p>
			<?php
			$upd = $aban_v2_upd_state;
			$upd_remote_disp = __('نامشخص', 'aban-v2');
			if (!empty($upd['remote_loaded']) && isset($upd['remote_version']) && (string) $upd['remote_version'] !== '') {
				$upd_remote_disp = (string) $upd['remote_version'];
			}
			$upd_summary_txt = '';
			if (empty($upd['configured'])) {
				$upd_summary_txt = __('منبع به‌روزرسانی تنظیم نشده؛ ثابت‌های فایل اصلی افزونه یا wp-config را بررسی کنید.', 'aban-v2');
			} elseif (empty($upd['remote_loaded'])) {
				$upd_summary_txt = __('به منبع وصل نشد یا نسخه‌ای خوانده نشد؛ «بررسی مجدد» را بزنید.', 'aban-v2');
			} elseif (!empty($upd['update_available'])) {
				$upd_summary_txt = __('نسخهٔ جدیدتری موجود است؛ می‌توانید با «به‌روزرسانی خودکار» از بستهٔ zip نصب کنید.', 'aban-v2');
			} elseif (!empty($upd['newer_than_local']) && empty($upd['env_compatible'])) {
				$upd_summary_txt = __('نسخهٔ جدید روی مخزن است؛ اما نسخهٔ وردپرس یا PHP سایت به حد لازم نمی‌رسد.', 'aban-v2');
			} else {
				$upd_summary_txt = __('نسخهٔ نصب‌شده با آخرین نسخهٔ تشخیص‌داده‌شده از منبع برابر است (یا از راه‌دور جدیدتر دارید).', 'aban-v2');
			}
			$upd_install_disabled = empty($upd['update_available']) || empty($upd['can_install']);
			$upd_requires_label = __('نامشخص', 'aban-v2');
			if (!empty($upd['remote_loaded'])) {
				$upd_rw = isset($upd['requires_wp']) ? (string) $upd['requires_wp'] : '';
				$upd_rp = isset($upd['requires_php']) ? (string) $upd['requires_php'] : '';
				if ('' !== $upd_rw || '' !== $upd_rp) {
					$upd_requires_label = sprintf(
						__('وردپرس ≥ %1$s؛ PHP ≥ %2$s', 'aban-v2'),
						'' !== $upd_rw ? $upd_rw : '—',
						'' !== $upd_rp ? $upd_rp : '—'
					);
				}
			}
			$upd_source_label = __('نامشخص', 'aban-v2');
			if (empty($upd['configured'])) {
				$upd_source_label = __('تنظیم نشده', 'aban-v2');
			} elseif (!empty($upd['configured_raw_zip'])) {
				$upd_source_label = __('فایل خام aban-v2.php + بستهٔ zip', 'aban-v2');
			} elseif (!empty($upd['configured_manifest_only'])) {
				$upd_source_label = __('مانیفست JSON', 'aban-v2');
			} else {
				$upd_source_label = __('ترکیبی', 'aban-v2');
			}
			?>
			<table class="form-table aban-v2-upd-versions" role="presentation">
				<tr>
					<th scope="row"><?php esc_html_e('نسخهٔ نصب‌شدهٔ فعلی', 'aban-v2'); ?></th>
					<td><strong id="aban-v2-upd-current"><?php echo esc_html((string) ($upd['current_version'] ?? '')); ?></strong></td>
				</tr>
				<tr>
					<th scope="row"><?php esc_html_e('آخرین نسخهٔ منتشرشده (از منبع)', 'aban-v2'); ?></th>
					<td><strong id="aban-v2-upd-remote"><?php echo esc_html($upd_remote_disp); ?></strong></td>
				</tr>
				<tr>
					<th scope="row"><?php esc_html_e('نوع منبع', 'aban-v2'); ?></th>
					<td id="aban-v2-upd-source"><?php echo esc_html($upd_source_label); ?></td>
				</tr>
				<tr>
					<th scope="row"><?php esc_html_e('الزامات اعلام‌شده در منبع', 'aban-v2'); ?></th>
					<td id="aban-v2-upd-requires"><?php echo esc_html($upd_requires_label); ?></td>
				</tr>
				<tr>
					<th scope="row"><?php esc_html_e('خلاصهٔ وضعیت', 'aban-v2'); ?></th>
					<td id="aban-v2-upd-summary"><?php echo esc_html($upd_summary_txt); ?></td>
				</tr>
			</table>
			<p class="submit" style="padding-top:8px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
				<button type="button" class="button button-secondary" id="aban-v2-upd-refresh"><?php esc_html_e('بررسی مجدد از سرور', 'aban-v2'); ?></button>
				<button type="button" class="button button-primary" id="aban-v2-upd-install"<?php echo $upd_install_disabled ? ' disabled aria-disabled="true"' : ''; ?>><?php esc_html_e('به‌روزرسانی خودکار (Ajax)', 'aban-v2'); ?></button>
				<span class="description" id="aban-v2-upd-inline-status" aria-live="polite" style="flex-basis:100%;"></span>
			</p>
			<p class="notice notice-alt" style="max-width:52rem;"><strong><?php esc_html_e('مجوز:', 'aban-v2'); ?></strong>
				<?php
				if (!empty($upd['can_install'])) {
					echo esc_html__('شما حق به‌روزرسانی این افزونه از این برگه را دارید.', 'aban-v2');
				} else {
					echo esc_html__('برای نصب باید «مدیریت ووکامرس» و «به‌روزرسانی افزونه‌ها» هر دو فعال باشند.', 'aban-v2');
				}
				?>
			</p>
			<script type="application/json" id="aban-v2-upd-initial-state"><?php echo wp_json_encode($upd); ?></script>
		</div>

		<div class="aban-v2-tab-panel" data-tab="system" hidden>
			<h2 class="screen-reader-text"><?php esc_html_e('اطلاعات سیستم', 'aban-v2'); ?></h2>
			<div class="aban-v2-sysinfo">
				<div class="aban-v2-sysinfo-intro">
					<div class="aban-v2-sysinfo-headline">
						<p style="margin:0 0 6px;"><strong><?php esc_html_e('نسخه افزونه:', 'aban-v2'); ?></strong> <?php echo esc_html($hsx_plugin_version ?: '—'); ?></p>
						<p style="margin:0;display:flex;align-items:center;flex-wrap:wrap;gap:8px;">
							<strong><?php esc_html_e('وضعیت اتصال:', 'aban-v2'); ?></strong>
							<span class="aban-v2-sysinfo-badge <?php echo $hsx_conn_ok ? 'connected' : 'offline'; ?>">
								<?php echo esc_html($hsx_conn_ok ? __('متصل', 'aban-v2') : __('قطع', 'aban-v2')); ?>
							</span>
						</p>
					</div>
				</div>
				<p class="description" style="margin: -4px 0 16px;"><?php esc_html_e('مقادیر زیر تنها جهت تشخیص محیط برای پشتیبانی نمایش داده می‌شود.', 'aban-v2'); ?></p>
				<div class="aban-v2-sysinfo-cards">
					<div class="aban-v2-sysinfo-card">
						<h3><?php esc_html_e('اطلاعات سرور', 'aban-v2'); ?></h3>
						<dl>
							<dt><?php esc_html_e('نسخه PHP', 'aban-v2'); ?></dt>
							<dd><?php echo esc_html($hsx_php_ver); ?></dd>
							<dt><?php esc_html_e('نسخه وردپرس', 'aban-v2'); ?></dt>
							<dd><?php echo esc_html($hsx_wp_ver); ?></dd>
							<dt><?php esc_html_e('نسخه ووکامرس', 'aban-v2'); ?></dt>
							<dd><?php echo esc_html($hsx_wc_ver); ?></dd>
							<dt><?php esc_html_e('نسخه MySQL', 'aban-v2'); ?></dt>
							<dd><?php echo esc_html($hsx_mysql_version ?: '—'); ?></dd>
						</dl>
					</div>
					<div class="aban-v2-sysinfo-card">
						<h3><?php esc_html_e('تنظیمات PHP (کلاینت وب)', 'aban-v2'); ?></h3>
						<dl>
							<dt><?php esc_html_e('حداکثر زمان اجرا', 'aban-v2'); ?></dt>
							<dd><?php echo esc_html($hsx_max_exec_disp); ?></dd>
							<dt><?php esc_html_e('محدودیت حافظه (ini)', 'aban-v2'); ?></dt>
							<dd><?php echo esc_html($mem_ini ?: '—'); ?></dd>
							<?php if ('' !== $mem_wp): ?>
								<dt><?php esc_html_e('WP_MEMORY_LIMIT', 'aban-v2'); ?></dt>
								<dd><?php echo esc_html($mem_wp); ?></dd>
							<?php endif; ?>
							<dt><?php esc_html_e('حداکثر آپلود', 'aban-v2'); ?></dt>
							<dd><?php echo esc_html($hsx_upload ?: '—'); ?></dd>
							<dt><?php esc_html_e('حداکثر POST', 'aban-v2'); ?></dt>
							<dd><?php echo esc_html($hsx_post ?: '—'); ?></dd>
						</dl>
					</div>
				</div>
			</div>
		</div>

		<div id="aban-v2-settings-save-wrap" class="aban-v2-settings-submit-wrap">
			<?php submit_button(__('ذخیره تنظیمات', 'aban-v2'), 'primary', 'aban_v2_save_settings'); ?>
		</div>
	</form>
</div>

