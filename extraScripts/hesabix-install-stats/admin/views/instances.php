<?php
/**
 * لیست نمونه‌ها.
 *
 * @package Aban_Install_Stats
 *
 * @var array  $result
 * @var int    $page
 * @var string $search
 * @var string $active
 */

defined( 'ABSPATH' ) || exit;

$items = $result['items'];
$total = (int) $result['total'];
$pages = max( 1, (int) ceil( $total / 25 ) );
$base  = admin_url( 'admin.php?page=aban-install-stats-instances' );
?>
<div class="wrap his-wrap">
	<h1><?php esc_html_e( 'نمونه‌های نصب‌شده', 'aban-install-stats' ); ?></h1>

	<form method="get" class="his-filters">
		<input type="hidden" name="page" value="aban-install-stats-instances" />
		<input type="search" name="s" value="<?php echo esc_attr( $search ); ?>" placeholder="<?php esc_attr_e( 'جستجو: دامنه، IP، install_id…', 'aban-install-stats' ); ?>" class="regular-text" />
		<select name="active">
			<option value=""><?php esc_html_e( 'همه', 'aban-install-stats' ); ?></option>
			<option value="7" <?php selected( $active, '7' ); ?>><?php esc_html_e( 'فعال ۷ روز', 'aban-install-stats' ); ?></option>
			<option value="30" <?php selected( $active, '30' ); ?>><?php esc_html_e( 'فعال ۳۰ روز', 'aban-install-stats' ); ?></option>
			<option value="silent90" <?php selected( $active, 'silent90' ); ?>><?php esc_html_e( 'ساکت ۹۰+ روز', 'aban-install-stats' ); ?></option>
		</select>
		<?php submit_button( __( 'فیلتر', 'aban-install-stats' ), 'secondary', '', false ); ?>
		<a class="button" href="<?php echo esc_url( wp_nonce_url( admin_url( 'admin.php?his_export=csv' ), 'his_export_csv' ) ); ?>"><?php esc_html_e( 'CSV', 'aban-install-stats' ); ?></a>
	</form>

	<p class="his-muted"><?php echo esc_html( sprintf( /* translators: %d count */ __( 'تعداد: %d', 'aban-install-stats' ), $total ) ); ?></p>

	<table class="wp-list-table widefat striped">
		<thead>
			<tr>
				<th><?php esc_html_e( 'دامنه API', 'aban-install-stats' ); ?></th>
				<th><?php esc_html_e( 'دامنه UI', 'aban-install-stats' ); ?></th>
				<th><?php esc_html_e( 'IP', 'aban-install-stats' ); ?></th>
				<th><?php esc_html_e( 'سخت‌افزار', 'aban-install-stats' ); ?></th>
				<th><?php esc_html_e( 'OS', 'aban-install-stats' ); ?></th>
				<th><?php esc_html_e( 'آخرین رویداد', 'aban-install-stats' ); ?></th>
				<th><?php esc_html_e( 'آخرین بازدید', 'aban-install-stats' ); ?></th>
			</tr>
		</thead>
		<tbody>
			<?php if ( ! $items ) : ?>
				<tr><td colspan="7"><?php esc_html_e( 'موردی یافت نشد.', 'aban-install-stats' ); ?></td></tr>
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
					$hw = trim( ( (int) $row['ram_mb'] ? round( (int) $row['ram_mb'] / 1024, 1 ) . ' GB' : '—' ) . ' / ' . ( (int) $row['cpu_cores'] ? ( (int) $row['cpu_cores'] . ' CPU' ) : '—' ) );
					?>
					<tr>
						<td>
							<a href="<?php echo esc_url( $detail ); ?>"><strong><?php echo esc_html( $row['api_domain'] ?: '—' ); ?></strong></a>
							<div class="his-mono his-muted"><?php echo esc_html( substr( (string) $row['install_id'], 0, 8 ) ); ?>…</div>
						</td>
						<td><?php echo esc_html( $row['ui_domain'] ?: '—' ); ?></td>
						<td class="his-mono"><?php echo esc_html( $row['remote_ip'] ?: '—' ); ?></td>
						<td><?php echo esc_html( $hw ); ?></td>
						<td><?php echo esc_html( trim( $row['os_id'] . ' ' . $row['os_version'] ) ?: '—' ); ?></td>
						<td><?php echo esc_html( $row['last_event'] ); ?> <span class="his-muted">(<?php echo esc_html( (string) (int) $row['event_count'] ); ?>)</span></td>
						<td><?php echo esc_html( $row['last_seen'] ); ?> UTC</td>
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
