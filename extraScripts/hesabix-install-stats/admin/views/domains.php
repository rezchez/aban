<?php
/**
 * لیست دامنه‌های ثبت‌شده (API / UI).
 *
 * @package Aban_Install_Stats
 *
 * @var array  $result
 * @var int    $page
 * @var string $search
 * @var string $role
 * @var string $active
 */

defined( 'ABSPATH' ) || exit;

$items  = $result['items'];
$total  = (int) $result['total'];
$pages  = max( 1, (int) ceil( $total / 50 ) );
$base   = admin_url( 'admin.php?page=aban-install-stats-domains' );
$unique = (int) $result['unique_domains'];
$api_n  = (int) $result['api_count'];
$ui_n   = (int) $result['ui_count'];
?>
<div class="wrap his-wrap">
	<h1><?php esc_html_e( 'دامنه‌های نصب‌شده', 'aban-install-stats' ); ?></h1>
	<p class="his-muted">
		<?php esc_html_e( 'فهرست دامنهٔ API و UI گزارش‌شده از سرورهای Aban برای ادمین.', 'aban-install-stats' ); ?>
	</p>

	<div class="his-cards">
		<div class="his-card">
			<span class="his-card__label"><?php esc_html_e( 'ردیف دامنه (API+UI)', 'aban-install-stats' ); ?></span>
			<span class="his-card__value"><?php echo esc_html( (string) $total ); ?></span>
		</div>
		<div class="his-card">
			<span class="his-card__label"><?php esc_html_e( 'دامنه یکتا', 'aban-install-stats' ); ?></span>
			<span class="his-card__value"><?php echo esc_html( (string) $unique ); ?></span>
		</div>
		<div class="his-card">
			<span class="his-card__label"><?php esc_html_e( 'دامنه API', 'aban-install-stats' ); ?></span>
			<span class="his-card__value"><?php echo esc_html( (string) $api_n ); ?></span>
		</div>
		<div class="his-card">
			<span class="his-card__label"><?php esc_html_e( 'دامنه UI', 'aban-install-stats' ); ?></span>
			<span class="his-card__value"><?php echo esc_html( (string) $ui_n ); ?></span>
		</div>
	</div>

	<form method="get" class="his-filters">
		<input type="hidden" name="page" value="aban-install-stats-domains" />
		<input type="search" name="s" value="<?php echo esc_attr( $search ); ?>" placeholder="<?php esc_attr_e( 'جستجوی دامنه یا IP…', 'aban-install-stats' ); ?>" class="regular-text" />
		<select name="role">
			<option value=""><?php esc_html_e( 'همه نقش‌ها', 'aban-install-stats' ); ?></option>
			<option value="api" <?php selected( $role, 'api' ); ?>><?php esc_html_e( 'فقط API', 'aban-install-stats' ); ?></option>
			<option value="ui" <?php selected( $role, 'ui' ); ?>><?php esc_html_e( 'فقط UI', 'aban-install-stats' ); ?></option>
		</select>
		<select name="active">
			<option value=""><?php esc_html_e( 'همه وضعیت‌ها', 'aban-install-stats' ); ?></option>
			<option value="7" <?php selected( $active, '7' ); ?>><?php esc_html_e( 'فعال ۷ روز', 'aban-install-stats' ); ?></option>
			<option value="30" <?php selected( $active, '30' ); ?>><?php esc_html_e( 'فعال ۳۰ روز', 'aban-install-stats' ); ?></option>
			<option value="silent90" <?php selected( $active, 'silent90' ); ?>><?php esc_html_e( 'ساکت ۹۰+ روز', 'aban-install-stats' ); ?></option>
		</select>
		<?php submit_button( __( 'فیلتر', 'aban-install-stats' ), 'secondary', '', false ); ?>
		<a class="button" href="<?php echo esc_url( wp_nonce_url( admin_url( 'admin.php?his_export=domains_csv' ), 'his_export_domains_csv' ) ); ?>">
			<?php esc_html_e( 'خروجی CSV دامنه‌ها', 'aban-install-stats' ); ?>
		</a>
	</form>

	<table class="wp-list-table widefat striped his-domains-table">
		<thead>
			<tr>
				<th><?php esc_html_e( 'دامنه', 'aban-install-stats' ); ?></th>
				<th><?php esc_html_e( 'نقش', 'aban-install-stats' ); ?></th>
				<th><?php esc_html_e( 'SSL', 'aban-install-stats' ); ?></th>
				<th><?php esc_html_e( 'دامنه جفت', 'aban-install-stats' ); ?></th>
				<th><?php esc_html_e( 'IP', 'aban-install-stats' ); ?></th>
				<th><?php esc_html_e( 'آخرین بازدید', 'aban-install-stats' ); ?></th>
				<th><?php esc_html_e( 'نمونه', 'aban-install-stats' ); ?></th>
			</tr>
		</thead>
		<tbody>
			<?php if ( ! $items ) : ?>
				<tr><td colspan="7"><?php esc_html_e( 'دامنه‌ای ثبت نشده است.', 'aban-install-stats' ); ?></td></tr>
			<?php else : ?>
				<?php foreach ( $items as $row ) : ?>
					<?php
					$detail = add_query_arg(
						array(
							'page'       => 'aban-install-stats-instances',
							'install_id' => $row['install_id'],
						),
						admin_url( 'admin.php' )
					);
					$scheme = ! empty( $row['ssl'] ) ? 'https' : 'http';
					$url    = $scheme . '://' . $row['domain'] . '/';
					$role_label = ( $row['role'] === 'api' )
						? __( 'API', 'aban-install-stats' )
						: __( 'UI', 'aban-install-stats' );
					$ip = $row['remote_ip'] ?: ( $row['reported_ip'] ?: '—' );
					?>
					<tr>
						<td>
							<strong class="his-mono"><?php echo esc_html( $row['domain'] ); ?></strong>
							<div class="his-domain-actions">
								<a href="<?php echo esc_url( $url ); ?>" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'باز کردن', 'aban-install-stats' ); ?></a>
							</div>
						</td>
						<td>
							<span class="his-role his-role--<?php echo esc_attr( $row['role'] ); ?>"><?php echo esc_html( $role_label ); ?></span>
						</td>
						<td><?php echo ! empty( $row['ssl'] ) ? esc_html__( 'بله', 'aban-install-stats' ) : esc_html__( 'خیر', 'aban-install-stats' ); ?></td>
						<td class="his-mono"><?php echo esc_html( $row['pair_domain'] ?: '—' ); ?></td>
						<td class="his-mono"><?php echo esc_html( $ip ); ?></td>
						<td><?php echo esc_html( $row['last_seen'] ); ?> UTC</td>
						<td>
							<a href="<?php echo esc_url( $detail ); ?>" class="his-mono"><?php echo esc_html( substr( (string) $row['install_id'], 0, 8 ) ); ?>…</a>
						</td>
					</tr>
				<?php endforeach; ?>
			<?php endif; ?>
		</tbody>
	</table>

	<?php if ( $pages > 1 ) : ?>
		<div class="tablenav">
			<div class="tablenav-pages">
				<?php
				echo wp_kses_post(
					paginate_links(
						array(
							'base'      => add_query_arg(
								array(
									'paged'  => '%#%',
									's'      => $search,
									'role'   => $role,
									'active' => $active,
								),
								$base
							),
							'format'    => '',
							'current'   => $page,
							'total'     => $pages,
							'prev_text' => '&laquo;',
							'next_text' => '&raquo;',
						)
					)
				);
				?>
			</div>
		</div>
	<?php endif; ?>
</div>
