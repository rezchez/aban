<?php
/**
 * صفحه تنظیمات ادمین.
 *
 * @package AbanChat
 */

defined( 'ABSPATH' ) || exit;

/**
 * Class Aban_Chat_Admin
 */
class Aban_Chat_Admin {

	const OPTION_NAME = 'aban_chat_options';

	/**
	 * user meta: نسخهٔ راه‌دوری که کاربر برای اعلان «به‌روزرسانی» در پیشخوان دکمهٔ بی‌خیال زده است؛ تا انتشار بعدی تکرار نشود.
	 */
	const USER_META_DISMISSED_REMOTE_NOTICE_VER = 'aban_chat_dismissed_dashboard_update_remote_ver';

	const DISMISS_UPDATE_NOTICE_NONCE_ACTION = 'aban_chat_dismiss_update_notice';

	/**
	 * پیش‌فرض‌ها.
	 *
	 * @return array<string, mixed>
	 */
	public static function defaults() {
		return array(
			'api_base'             => 'https://hsxn.hesabix.ir',
			'public_key'           => '',
			'load_mode'            => 'global',
			'button_position'      => 'bottom-right',
			'button_color'         => '#4f46e5',
			'button_text_color'    => '#ffffff',
			'button_text'          => __( 'گفتگو با پشتیبانی', 'aban-chat' ),
			'theme'                => 'light',
			'panel_width'          => 380,
			'panel_height'         => 520,
			'z_index'              => 99999,
			'offset_bottom'        => 24,
			'offset_side_desktop'  => 24,
			'offset_side_mobile'   => 24,
			'margin_left_desktop'  => 0,
			'margin_right_desktop' => 0,
			'margin_left_mobile'   => 0,
			'margin_right_mobile'  => 0,
			'hide_launcher_front'  => 0,
			'hide_launcher_post_ids' => '',
			'hide_launcher_paths'  => '',
			'border_radius'        => 16,
			'chat_title'           => __( 'پشتیبانی', 'aban-chat' ),
			'welcome_message'      => __( 'به بخش فروش خوش آمدید! چه کمکی از دستم برمی‌آید؟', 'aban-chat' ),
			'response_time_text'   => __( 'ما معمولاً در کمتر از یک ساعت پاسخ می‌دهیم.', 'aban-chat' ),
			'ui_preset'            => 'default',
			'header_logo_url'      => '',
			'rtl'                  => 'auto',
			'show_file_upload'     => 0,
			'show_voice_message'  => 0,
			'email_field'         => 'required',
			'show_page_context'   => 0,
			'quick_replies_text'  => '',
			'agent_reply_sound'   => '',
			'launcher_idle_animation'     => 'none',
			'launcher_attention_delay_sec' => 3,
			'open_panel_on_load'          => 0,
			'open_panel_delay_sec'        => 0,
			'remember_panel_between_pages' => 1,
			'show_agent_join_ws'          => 1,
			'show_agent_attendance_on_read' => 0,
			'slow_reply_timeout_sec'      => 0,
			'slow_reply_message'         => __( 'با عرض پوزش، در این لحظه پاسخ سریع نمی‌توانیم بدهیم. پیام خود را بگذارید؛ همکاران تا لحظاتی دیگر پاسخ می‌دهند.', 'aban-chat' ),
			'agent_join_notice_template'  => __( '%s به اتاق این گفتگو در پشتیبان متصل شد', 'aban-chat' ),
			'agent_read_notice_template'  => __( '%s به گفتگو پیوست', 'aban-chat' ),
			'operator_label_mode'         => 'real',
			'operator_unified_display_name' => __( 'پشتیبان', 'aban-chat' ),
			'show_powered_by_aban'        => 1,
			'powered_by_aban_url'       => 'https://hesabix.ir',
			'powered_by_aban_text'      => __( 'قدرت گرفته از آبان', 'aban-chat' ),
			'widget_debug_logging'          => 0,
			'widget_custom_css'             => '',
			'widget_tpl_classes_host'       => '',
			'widget_tpl_classes_root'       => '',
			'widget_tpl_classes_launcher_wrap' => '',
			'widget_tpl_classes_launcher' => '',
			'widget_tpl_classes_panel'      => '',
			'widget_tpl_classes_surface'    => '',
			'business_hours_enabled'       => 0,
			'business_hours_message'       => __( 'در حال حاضر خارج از ساعات حضور اپراتور هستیم؛ پیام شما ثبت شد و در اولین فرصت پاسخ داده می‌شود.', 'aban-chat' ),
			'business_hours_tz_mode'         => 'wp',
			'business_hours_timezone'        => '',
			'business_hours_holidays_raw'    => '',
			'business_hours_holidays'        => array(),
			'business_hours_schedule'        => self::default_business_hours_schedule(),
		);
	}

	/** حداکثر طول متن CSS سفارشی در اپشن‌ها. */
	const WIDGET_CUSTOM_CSS_MAX_LEN = 65000;

	/**
	 * حذف الگوی خطرناک یا خروج از context در CSS دلخواه.
	 *
	 * @param string $css .
	 * @return string
	 */
	public static function sanitize_widget_custom_css( $css ) {
		$css = is_string( $css ) ? $css : '';
		$css = str_replace( "\0", '', $css );
		if ( strlen( $css ) > self::WIDGET_CUSTOM_CSS_MAX_LEN ) {
			$css = substr( $css, 0, self::WIDGET_CUSTOM_CSS_MAX_LEN );
		}
		// رد @import خارجی؛ جلوگیری از شکستن تگ استایل.
		$css = preg_replace( '/@import\b[^;]*;/i', '', $css );
		$needle = array( 'expression(', 'javascript:', '</style', '<script', '-moz-binding', 'behavior:', 'binding:' );
		$css    = str_ireplace( $needle, '', $css );

		return $css;
	}

	/**
	 * توکن کلاس برای HTML class؛ فقط کاراکترهای ایمن؛ حداکثر ۲۰ توکن؛ هر توکن تا ۶۴ نویسه.
	 *
	 * @param string $raw .
	 * @return string توکن‌ها با فاصله
	 */
	public static function sanitize_widget_class_tokens( $raw ) {
		$s   = preg_split( '/[\s,]+/u', (string) $raw, -1, PREG_SPLIT_NO_EMPTY );
		$out = array();
		foreach ( $s as $t ) {
			if ( count( $out ) >= 20 ) {
				break;
			}
			$t = preg_replace( '/[^a-zA-Z0-9_-]/', '', $t );
			if ( $t !== '' ) {
				if ( function_exists( 'mb_strlen' ) && mb_strlen( $t ) > 64 ) {
					continue;
				}
				if ( ! function_exists( 'mb_strlen' ) && strlen( $t ) > 64 ) {
					continue;
				}
				$out[] = $t;
			}
		}

		return implode( ' ', array_unique( $out ) );
	}

	/**
	 * مقدار صفت class برای ظرف #aban-chat-host با کلاس‌های پایه.
	 *
	 * @param array<string, mixed> $o .
	 * @param bool                 $shortcode .
	 * @return string
	 */
	public static function widget_host_class_attribute_value( array $o, $shortcode ) {
		$base = $shortcode ? 'aban-chat-host aban-chat-host--shortcode' : 'aban-chat-host';
		$ex   = self::sanitize_widget_class_tokens( (string) ( $o['widget_tpl_classes_host'] ?? '' ) );

		return trim( $base . ( $ex !== '' ? ' ' . $ex : '' ) );
	}

	/**
	 * کلاس‌های اضافی برای هدف قرارگرفته در ویجیت JS؛ خروجی فیلترپذیر ایمن‌شدهٔ دوباره.
	 *
	 * @param array<string, mixed> $o .
	 * @return array<string, string>
	 */
	public static function template_extra_classes_bundle( array $o ) {
		$bundle = array(
			'root'           => self::sanitize_widget_class_tokens( (string) ( $o['widget_tpl_classes_root'] ?? '' ) ),
			'launcherWrap'   => self::sanitize_widget_class_tokens( (string) ( $o['widget_tpl_classes_launcher_wrap'] ?? '' ) ),
			'launcher'       => self::sanitize_widget_class_tokens( (string) ( $o['widget_tpl_classes_launcher'] ?? '' ) ),
			'panel'          => self::sanitize_widget_class_tokens( (string) ( $o['widget_tpl_classes_panel'] ?? '' ) ),
			'surface'        => self::sanitize_widget_class_tokens( (string) ( $o['widget_tpl_classes_surface'] ?? '' ) ),
		);
		$filtered = apply_filters( 'aban_chat_tpl_extra_classes', $bundle, $o );
		if ( ! is_array( $filtered ) ) {
			return $bundle;
		}
		foreach ( array_keys( $bundle ) as $bk ) {
			if ( isset( $filtered[ $bk ] ) ) {
				$bundle[ $bk ] = self::sanitize_widget_class_tokens( (string) $filtered[ $bk ] );
			}
		}

		return $bundle;
	}

	/**
	 * برنامه پیش‌فرض: جمعه تعطیل (۵ در date('w') PHP)؛ بقیهٔ روزها ۹ تا ۱۷ — منطبق با هفتهٔ رایج در ایران.
	 *
	 * @return array<int, array{closed: bool, open: string, close: string}>
	 */
	public static function default_business_hours_schedule() {
		$rows = array();
		for ( $d = 0; $d < 7; $d++ ) {
			// date('w') در PHP: ۰ یکشنبه … ۵ جمعه، ۶ شنبه.
			$closed = ( 5 === $d );
			$rows[] = array(
				'closed' => $closed,
				'open'   => '09:00',
				'close'  => '17:00',
			);
		}

		return $rows;
	}

	/**
	 * @param mixed $raw .
	 * @return array<int, array{closed: bool, open: string, close: string}>
	 */
	public static function normalize_business_hours_schedule( $raw ) {
		if ( ! is_array( $raw ) ) {
			return self::default_business_hours_schedule();
		}
		$list = array_values( $raw );
		if ( count( $list ) < 7 ) {
			return self::default_business_hours_schedule();
		}
		$out = array();
		for ( $i = 0; $i < 7; $i++ ) {
			$r = isset( $list[ $i ] ) && is_array( $list[ $i ] ) ? $list[ $i ] : array();
			$cd = ! empty( $r['closed'] );
			$op = self::sanitize_time_hm( isset( $r['open'] ) ? (string) $r['open'] : '' );
			$cl = self::sanitize_time_hm( isset( $r['close'] ) ? (string) $r['close'] : '' );
			if ( '' === $op ) {
				$op = '09:00';
			}
			if ( '' === $cl ) {
				$cl = '17:00';
			}
			$om = self::minutes_from_hm( $op );
			$cm = self::minutes_from_hm( $cl );
			if ( false === $om ) {
				$op = '09:00';
				$om = self::minutes_from_hm( $op );
			}
			if ( false === $cm ) {
				$cl = '17:00';
				$cm = self::minutes_from_hm( $cl );
			}
			if ( false !== $om && false !== $cm && $om === $cm ) {
				$cd = true;
			}
			if ( false !== $om && false !== $cm && $cm < $om ) {
				$cd = true;
			}

			$out[] = array(
				'closed' => $cd,
				'open'   => $op,
				'close'  => $cl,
			);
		}

		return $out;
	}

	/**
	 * @param string $s .
	 * @return string HH:MM
	 */
	public static function sanitize_time_hm( $s ) {
		$s = trim( (string) $s );
		if ( '' === $s ) {
			return '';
		}
		if ( ! preg_match( '/^\s*(\d{1,2})\s*:\s*(\d{2})\s*$/', $s, $m ) ) {
			return '';
		}
		$h = max( 0, min( 23, (int) $m[1] ) );
		$i = max( 0, min( 59, (int) $m[2] ) );

		return sprintf( '%02d:%02d', $h, $i );
	}

	/**
	 * @param string $hm HH:MM.
	 * @return int|false دقیقه از نیمه‌شب؛ نادرست = false.
	 */
	public static function minutes_from_hm( $hm ) {
		if ( '' === $hm || ! preg_match( '/^(\d{2}):(\d{2})$/', $hm, $m ) ) {
			return false;
		}

		return (int) $m[1] * 60 + (int) $m[2];
	}

	/**
	 * هر خط تاریخ YYYY-MM-DD یا با /.
	 *
	 * @param string $textarea .
	 * @return string[] تاریخ‌های یکتا به صورت Y-m-d.
	 */
	public static function parse_business_hours_holidays( $textarea ) {
		$lines = preg_split( '/\R/u', (string) $textarea );
		if ( false === $lines ) {
			$lines = array();
		}
		$saw = array();
		foreach ( $lines as $line ) {
			$line = trim( $line );
			if ( '' === $line ) {
				continue;
			}
			if ( ! preg_match( '/^\s*(\d{4})[-/](\d{1,2})[-/](\d{1,2})\s*$/', $line, $m ) ) {
				continue;
			}
			$y = (int) $m[1];
			$mo = (int) $m[2];
			$d = (int) $m[3];
			if ( $y < 1970 || $y > 2100 ) {
				continue;
			}
			if ( ! checkdate( $mo, $d, $y ) ) {
				continue;
			}
			$ymd           = sprintf( '%04d-%02d-%02d', $y, $mo, $d );
			$saw[ $ymd ] = true;
		}

		return array_keys( $saw );
	}

	/**
	 * متن پیام خارج از وقت برای بازدیدکننده (خلاصه یک‌خط؛ چندخط در ورودی جمع می‌شود).
	 *
	 * @param array<string, mixed> $o .
	 * @return string
	 */
	public static function business_hours_visitor_message_line( array $o ) {
		$raw = isset( $o['business_hours_message'] ) ? sanitize_textarea_field( (string) $o['business_hours_message'] ) : '';
		$raw = trim( preg_replace( "/[\r\n]+/", ' ', $raw ) );
		if ( function_exists( 'mb_strlen' ) && mb_strlen( $raw ) > 900 ) {
			$raw = mb_substr( $raw, 0, 900 ) . '…';
		} elseif ( strlen( $raw ) > 900 ) {
			$raw = substr( $raw, 0, 900 ) . '…';
		}

		return $raw;
	}

	/**
	 * فایل‌های صوتی مجاز در assets/sounds (برای اعلان پیام پشتیبان).
	 *
	 * @return string[] نام فایل‌ها
	 */
	public static function list_agent_reply_sound_files() {
		$dir = ABAN_CHAT_PATH . 'assets/sounds/';
		if ( ! is_dir( $dir ) ) {
			return array();
		}
		$ext_ok = array( 'mp3' => true, 'm4a' => true, 'wav' => true, 'ogg' => true );
		$out    = array();
		$dh     = opendir( $dir );
		if ( ! $dh ) {
			return array();
		}
		while ( false !== ( $f = readdir( $dh ) ) ) {
			if ( $f === '.' || $f === '..' || $f === 'index.php' ) {
				continue;
			}
			$ext = strtolower( pathinfo( $f, PATHINFO_EXTENSION ) );
			if ( isset( $ext_ok[ $ext ] ) ) {
				$out[] = $f;
			}
		}
		closedir( $dh );
		sort( $out, SORT_NATURAL | SORT_FLAG_CASE );
		return $out;
	}

	/**
	 * تطبیق نام فایل صدا با لیست واقعی روی دیسک (بدون sanitize_file_name که پرانتز و … را عوض می‌کند).
	 *
	 * @param string   $raw           مقدار ارسال‌شده از فرم.
	 * @param string[] $allowed_files خروجی list_agent_reply_sound_files().
	 * @return string نام دقیق فایل از دیسک یا رشته خالی.
	 */
	public static function resolve_agent_reply_sound_choice( $raw, array $allowed_files ) {
		$name = basename( str_replace( '\\', '/', trim( (string) $raw ) ) );
		if ( $name === '' || $name === '.' || $name === '..' ) {
			return '';
		}
		foreach ( $allowed_files as $f ) {
			if ( is_string( $f ) && strcasecmp( $name, $f ) === 0 ) {
				return $f;
			}
		}
		return '';
	}

	/**
	 * هر خط: پرسش|پاسخ (اولین | جداکننده). حداکثر ۱۲ مورد.
	 *
	 * @param string $raw .
	 * @return array<int, array{q: string, a: string}>
	 */
	public static function parse_quick_replies_text( $raw ) {
		$lines = preg_split( '/\R/u', (string) $raw );
		$out   = array();
		foreach ( $lines as $line ) {
			if ( count( $out ) >= 12 ) {
				break;
			}
			$line = trim( $line );
			if ( $line === '' ) {
				continue;
			}
			$parts = explode( '|', $line, 2 );
			$q     = trim( $parts[0] );
			$a     = isset( $parts[1] ) ? trim( $parts[1] ) : '';
			if ( $q === '' || $a === '' ) {
				continue;
			}
			if ( function_exists( 'mb_substr' ) ) {
				$q = mb_substr( $q, 0, 200 );
				$a = mb_substr( $a, 0, 2000 );
			} else {
				$q = substr( $q, 0, 200 );
				$a = substr( $a, 0, 2000 );
			}
			$out[] = array(
				'q' => $q,
				'a' => $a,
			);
		}
		return $out;
	}

	/**
	 * @return array<string, mixed>
	 */
	public static function get_options() {
		$opts = get_option( self::OPTION_NAME, array() );
		if ( ! is_array( $opts ) ) {
			$opts = array();
		}
		$out = array_replace_recursive( self::defaults(), $opts );
		if ( isset( $opts['offset_side'] ) && ! isset( $opts['offset_side_desktop'] ) && ! isset( $opts['offset_side_mobile'] ) ) {
			$legacy = max( 0, min( 200, (int) $opts['offset_side'] ) );
			$out['offset_side_desktop'] = $legacy;
			$out['offset_side_mobile']  = $legacy;
		}
		$sound_ok = self::list_agent_reply_sound_files();
		$resolved = self::resolve_agent_reply_sound_choice( (string) ( $out['agent_reply_sound'] ?? '' ), $sound_ok );
		$out['agent_reply_sound'] = $resolved;
		$allowed_th               = array( 'light', 'dark', 'cream', 'ocean', 'midnight' );
		if ( ! in_array( (string) ( $out['theme'] ?? 'light' ), $allowed_th, true ) ) {
			$out['theme'] = 'light';
		}
		$olm_chk = (string) ( $out['operator_label_mode'] ?? 'real' );
		if ( ! in_array( $olm_chk, array( 'real', 'unified' ), true ) ) {
			$out['operator_label_mode'] = 'real';
		}

		$out['business_hours_schedule'] = self::normalize_business_hours_schedule( isset( $out['business_hours_schedule'] ) ? $out['business_hours_schedule'] : null );
		$tzm = isset( $out['business_hours_tz_mode'] ) ? (string) $out['business_hours_tz_mode'] : 'wp';
		$out['business_hours_tz_mode'] = ( 'custom' === $tzm ) ? 'custom' : 'wp';
		$raw_h = isset( $out['business_hours_holidays_raw'] ) ? (string) $out['business_hours_holidays_raw'] : '';
		if ( '' !== trim( $raw_h ) ) {
			$out['business_hours_holidays'] = self::parse_business_hours_holidays( $raw_h );
		} else {
			$ho = isset( $out['business_hours_holidays'] ) && is_array( $out['business_hours_holidays'] ) ? $out['business_hours_holidays'] : array();
			$clean = array();
			foreach ( $ho as $hx ) {
				if ( is_string( $hx ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', $hx ) ) {
					$clean[ $hx ] = true;
				}
			}
			$out['business_hours_holidays'] = array_keys( $clean );
			sort( $out['business_hours_holidays'] );
		}

		return $out;
	}

	/**
	 * @param string $raw .
	 * @return int[]
	 */
	public static function parse_post_id_list( $raw ) {
		$out = array();
		foreach ( preg_split( '/[\s,]+/', (string) $raw, -1, PREG_SPLIT_NO_EMPTY ) as $p ) {
			$n = (int) $p;
			if ( $n > 0 ) {
				$out[] = $n;
			}
		}
		return array_values( array_unique( $out ) );
	}

	/**
	 * @param string $raw .
	 * @return string[]
	 */
	public static function parse_path_prefix_lines( $raw ) {
		$lines = preg_split( '/\R/u', (string) $raw );
		$out   = array();
		foreach ( $lines as $line ) {
			$line = trim( $line );
			if ( $line === '' ) {
				continue;
			}
			if ( isset( $line[0] ) && $line[0] !== '/' ) {
				$line = '/' . $line;
			}
			$line = untrailingslashit( $line );
			if ( $line === '' ) {
				continue;
			}
			$out[] = $line;
		}
		return array_values( array_unique( $out ) );
	}

	public function __construct() {
		add_action( 'admin_init', array( $this, 'register_settings' ) );
		add_action( 'admin_menu', array( $this, 'add_menu' ) );
		add_action( 'admin_enqueue_scripts', array( $this, 'admin_assets' ) );
		add_action( 'admin_action_aban_clear_widget_debug_log', array( $this, 'action_clear_widget_debug_log' ) );
		add_action( 'admin_action_aban_export_widget_debug_log', array( $this, 'action_export_widget_debug_log' ) );
		add_action( 'admin_notices', array( $this, 'maybe_render_dashboard_update_notice' ) );
		add_action( 'admin_post_aban_chat_dismiss_update_notice', array( $this, 'handle_post_dismiss_update_notice' ) );
	}

	public function add_menu() {
		add_options_page(
			__( 'چت آبان', 'aban-chat' ),
			__( 'چت آبان', 'aban-chat' ),
			'manage_options',
			'aban-chat',
			array( $this, 'render_page' )
		);
	}

	/**
	 * @param string $s .
	 * @return bool
	 */
	private static function plausible_plugin_version_slug( $s ) {
		return is_string( $s ) && $s !== '' && preg_match( '/^[0-9][0-9a-z.+-]*$/i', $s ) === 1;
	}

	/**
	 * اعلان پیشخوان در صورت وجود نسخهٔ جدیدتر در منبع (متفاوت از نسخهٔ کنونی نصب‌شده).
	 */
	public function maybe_render_dashboard_update_notice() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		// صفحهٔ تنظیمات خود افزونه: آن‌جا تب «به‌روزرسانی» هست؛ اعلان تکراری نباشد.
		if ( isset( $_GET['page'] ) && 'aban-chat' === sanitize_text_field( wp_unslash( (string) $_GET['page'] ) ) ) {
			return;
		}

		if ( ! class_exists( 'Aban_Chat_Updater', false ) ) {
			return;
		}

		$upd = Aban_Chat_Updater::instance()->get_update_dashboard_state( false );

		if ( empty( $upd['configured'] ) || empty( $upd['remote_loaded'] ) || empty( $upd['newer_than_local'] ) ) {
			return;
		}

		$remote_ver = isset( $upd['remote_version'] ) ? trim( (string) $upd['remote_version'] ) : '';
		$local_ver  = isset( $upd['current_version'] ) ? trim( (string) $upd['current_version'] ) : '';
		if ( ! self::plausible_plugin_version_slug( $remote_ver ) ) {
			return;
		}

		$dismissed = get_user_meta( get_current_user_id(), self::USER_META_DISMISSED_REMOTE_NOTICE_VER, true );
		$dismissed = is_string( $dismissed ) ? trim( $dismissed ) : '';
		if ( '' !== $dismissed && $dismissed === $remote_ver ) {
			return;
		}

		$settings_update_url = admin_url( 'options-general.php?page=aban-chat#aban-tab-update' );

		$notice_class = ! empty( $upd['update_available'] ) ? 'notice-info' : 'notice-warning';
		if ( ! empty( $upd['update_available'] ) ) {
			/* translators: 1: installed version, 2: newer remote version */
			$body = sprintf( __( 'افزونهٔ «چت آبان» را الان نسخهٔ %1$s دارید؛ نسخهٔ %2$s در منبع به‌روزرسانی موجود است. از تنظیمات افزونه و تب «به‌روزرسانی افزونه» می‌توانید آن را نصب کنید.', 'aban-chat' ), $local_ver !== '' ? $local_ver : '—', $remote_ver );
		} elseif ( empty( $upd['env_compatible'] ) ) {
			/* translators: 1: installed version, 2: remote version */
			$body = sprintf( __( 'نسخهٔ %2$s «چت آبان» در منبع منتشر شده؛ نصب‌شدهٔ شما %1$s است، اما نسخهٔ وردپرس یا PHP با الزامات اعلام‌شده جور نیست. از تب «به‌روزرسانی افزونه» جزئیات را ببینید.', 'aban-chat' ), $local_ver !== '' ? $local_ver : '—', $remote_ver );
		} else {
			/* translators: 1: installed version, 2: remote version */
			$body = sprintf( __( 'نسخهٔ %2$s «چت آبان» در منبع دیده می‌شود (شما %1$s). اگر ابزار نصب در دسترس نباشد از تب «به‌روزرسانی افزونه» کمک بگیرید.', 'aban-chat' ), $local_ver !== '' ? $local_ver : '—', $remote_ver );
		}

		$dismiss_base = wp_nonce_url(
			admin_url( 'admin-post.php?action=aban_chat_dismiss_update_notice&remote_ver=' . rawurlencode( $remote_ver ) ),
			self::DISMISS_UPDATE_NOTICE_NONCE_ACTION
		);

		echo '<div class="' . esc_attr( 'notice ' . $notice_class . ' aban-chat-dashboard-update-notice' ) . '"><p><strong>'
			. esc_html__( 'به‌روزرسانی افزونه چت آبان', 'aban-chat' )
			. '</strong></p><p>' . esc_html( $body ) . '</p><p style="margin-top:12px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;">'
			. '<a href="' . esc_url( $settings_update_url ) . '" class="button button-primary">' . esc_html__( 'رفتن به به‌روزرسانی افزونه', 'aban-chat' ) . '</a>'
			. '<a href="' . esc_url( $dismiss_base ) . '" class="button button-secondary">' . esc_html__( 'بی‌خیال تا نسخهٔ بعد', 'aban-chat' ) . '</a>'
			. '<span class="description">' . esc_html__( 'تا وقتی نسخهٔ جدیدی در منبع منتشر نشود، با «بی‌خیال» این پیام نشان داده نمی‌شود.', 'aban-chat' ) . '</span></p></div>';
	}

	/**
	 * ذخیرهٔ «بی‌خیال» برای نسخهٔ راه‌دور کنونی؛ بعد از انتشار نسخهٔ بعدی دوباره اعلان ظاهر می‌شود.
	 */
	public function handle_post_dismiss_update_notice() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'مجوز دسترسی ندارید.', 'aban-chat' ) );
		}
		check_admin_referer( self::DISMISS_UPDATE_NOTICE_NONCE_ACTION );

		$referer_safe = wp_get_referer();
		if ( ! is_string( $referer_safe ) || $referer_safe === '' ) {
			$referer_safe = admin_url();
		}

		if ( isset( $_GET['remote_ver'] ) ) {
			$rv = sanitize_text_field( wp_unslash( (string) $_GET['remote_ver'] ) );
			if ( self::plausible_plugin_version_slug( $rv ) ) {
				update_user_meta( get_current_user_id(), self::USER_META_DISMISSED_REMOTE_NOTICE_VER, $rv );
			}
		}

		wp_safe_redirect( $referer_safe );
		exit;
	}

	public function register_settings() {
		register_setting(
			'aban_chat_group',
			self::OPTION_NAME,
			array(
				'sanitize_callback' => array( $this, 'sanitize' ),
			)
		);
	}

	public function action_clear_widget_debug_log() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'مجوز دسترسی ندارید.', 'aban-chat' ) );
		}
		check_admin_referer( 'aban_clear_dbg' );
		Aban_Chat_Debug::clear_log();
		wp_safe_redirect(
			add_query_arg(
				array(
					'page'             => 'aban-chat',
					'aban_dbg_note' => 'cleared',
				),
				admin_url( 'options-general.php' )
			)
		);
		exit;
	}

	public function action_export_widget_debug_log() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'مجوز دسترسی ندارید.', 'aban-chat' ) );
		}
		check_admin_referer( 'aban_export_dbg' );
		$entries = Aban_Chat_Debug::get_entries();
		nocache_headers();
		header( 'Content-Type: application/json; charset=utf-8' );
		header(
			'Content-Disposition: attachment; filename="aban-chat-widget-debug-' . gmdate( 'Ymd-His' ) . '.json"'
		);
		// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo wp_json_encode( $entries, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE );
		exit;
	}

	/**
	 * @param array<string, mixed> $input .
	 * @return array<string, mixed>
	 */
	public function sanitize( $input ) {
		$defaults = self::defaults();
		$out      = self::get_options();

		if ( ! is_array( $input ) ) {
			return $out;
		}

		if ( isset( $input['api_base'] ) ) {
			$url = esc_url_raw( trim( (string) $input['api_base'] ) );
			$url = rtrim( $url, '/' );
			if ( $url !== '' && ( strpos( $url, 'https://' ) === 0 || strpos( $url, 'http://' ) === 0 ) ) {
				$out['api_base'] = $url;
			} else {
				$out['api_base'] = $defaults['api_base'];
			}
		}

		if ( isset( $input['public_key'] ) ) {
			$out['public_key'] = sanitize_text_field( (string) $input['public_key'] );
		}

		$out['load_mode'] = ( isset( $input['load_mode'] ) && 'shortcode' === $input['load_mode'] )
			? 'shortcode'
			: 'global';

		$pos = isset( $input['button_position'] ) ? (string) $input['button_position'] : $defaults['button_position'];
		$allowed_pos     = array( 'bottom-right', 'bottom-left', 'top-right', 'top-left' );
		$out['button_position'] = in_array( $pos, $allowed_pos, true ) ? $pos : 'bottom-right';

		if ( isset( $input['button_color'] ) ) {
			$out['button_color'] = $this->sanitize_hex( (string) $input['button_color'], (string) $defaults['button_color'] );
		}
		if ( isset( $input['button_text_color'] ) ) {
			$out['button_text_color'] = $this->sanitize_hex( (string) $input['button_text_color'], (string) $defaults['button_text_color'] );
		}
		if ( isset( $input['button_text'] ) ) {
			$out['button_text'] = sanitize_text_field( (string) $input['button_text'] );
		}
		if ( isset( $input['chat_title'] ) ) {
			$out['chat_title'] = sanitize_text_field( (string) $input['chat_title'] );
		}
		if ( isset( $input['welcome_message'] ) ) {
			$wm = sanitize_textarea_field( (string) $input['welcome_message'] );
			if ( function_exists( 'mb_substr' ) ) {
				$wm = mb_substr( $wm, 0, 2000 );
			} else {
				$wm = substr( $wm, 0, 2000 );
			}
			$out['welcome_message'] = $wm;
		}
		if ( isset( $input['response_time_text'] ) ) {
			$rt = sanitize_text_field( (string) $input['response_time_text'] );
			if ( function_exists( 'mb_substr' ) ) {
				$rt = mb_substr( $rt, 0, 300 );
			} else {
				$rt = substr( $rt, 0, 300 );
			}
			$out['response_time_text'] = $rt;
		}
		if ( isset( $input['header_logo_url'] ) ) {
			$u = esc_url_raw( trim( (string) $input['header_logo_url'] ) );
			$out['header_logo_url'] = ( $u !== '' && preg_match( '#^https?://#i', $u ) ) ? $u : '';
		}
		$pr = isset( $input['ui_preset'] ) ? (string) $input['ui_preset'] : 'default';
		$out['ui_preset'] = in_array( $pr, array( 'default', 'minimal', 'colorful' ), true ) ? $pr : 'default';

		$th = isset( $input['theme'] ) ? (string) $input['theme'] : (string) $defaults['theme'];
		$allowed_themes = array( 'light', 'dark', 'cream', 'ocean', 'midnight' );
		$out['theme']   = in_array( $th, $allowed_themes, true ) ? $th : 'light';

		$out['panel_width']  = $this->int_range( $input['panel_width'] ?? null, 280, 560, (int) $defaults['panel_width'] );
		$out['panel_height'] = $this->int_range( $input['panel_height'] ?? null, 320, 800, (int) $defaults['panel_height'] );
		$out['z_index']      = $this->int_range( $input['z_index'] ?? null, 1, 2147483647, (int) $defaults['z_index'] );
		$out['offset_bottom'] = $this->int_range( $input['offset_bottom'] ?? null, 0, 200, (int) $defaults['offset_bottom'] );
		$out['offset_side_desktop']  = $this->int_range( $input['offset_side_desktop'] ?? null, 0, 200, (int) $defaults['offset_side_desktop'] );
		$out['offset_side_mobile']   = $this->int_range( $input['offset_side_mobile'] ?? null, 0, 200, (int) $defaults['offset_side_mobile'] );
		$out['margin_left_desktop']  = $this->int_range( $input['margin_left_desktop'] ?? null, 0, 200, (int) $defaults['margin_left_desktop'] );
		$out['margin_right_desktop'] = $this->int_range( $input['margin_right_desktop'] ?? null, 0, 200, (int) $defaults['margin_right_desktop'] );
		$out['margin_left_mobile']   = $this->int_range( $input['margin_left_mobile'] ?? null, 0, 200, (int) $defaults['margin_left_mobile'] );
		$out['margin_right_mobile']  = $this->int_range( $input['margin_right_mobile'] ?? null, 0, 200, (int) $defaults['margin_right_mobile'] );
		$out['hide_launcher_front'] = ! empty( $input['hide_launcher_front'] ) ? 1 : 0;
		if ( isset( $input['hide_launcher_post_ids'] ) ) {
			$ids = self::parse_post_id_list( (string) $input['hide_launcher_post_ids'] );
			$out['hide_launcher_post_ids'] = $ids ? implode( ',', $ids ) : '';
		}
		if ( isset( $input['hide_launcher_paths'] ) ) {
			$lines = self::parse_path_prefix_lines( sanitize_textarea_field( (string) $input['hide_launcher_paths'] ) );
			$out['hide_launcher_paths'] = $lines ? implode( "\n", $lines ) : '';
		}
		$out['border_radius'] = $this->int_range( $input['border_radius'] ?? null, 0, 40, (int) $defaults['border_radius'] );

		$rtl = isset( $input['rtl'] ) ? (string) $input['rtl'] : 'auto';
		$out['rtl'] = in_array( $rtl, array( 'auto', 'ltr', 'rtl' ), true ) ? $rtl : 'auto';

		$out['show_file_upload'] = ! empty( $input['show_file_upload'] ) ? 1 : 0;
		$out['show_voice_message'] = ! empty( $input['show_voice_message'] ) ? 1 : 0;

		$ef = isset( $input['email_field'] ) ? (string) $input['email_field'] : (string) $defaults['email_field'];
		$out['email_field'] = in_array( $ef, array( 'required', 'optional', 'hidden', 'auto' ), true ) ? $ef : 'required';
		$out['show_page_context'] = ! empty( $input['show_page_context'] ) ? 1 : 0;

		if ( isset( $input['quick_replies_text'] ) ) {
			$qt = sanitize_textarea_field( (string) $input['quick_replies_text'] );
			if ( function_exists( 'mb_substr' ) ) {
				$qt = mb_substr( $qt, 0, 50000 );
			} else {
				$qt = substr( $qt, 0, 50000 );
			}
			$out['quick_replies_text'] = $qt;
		}

		if ( isset( $input['agent_reply_sound'] ) ) {
			$ok                       = self::list_agent_reply_sound_files();
			$out['agent_reply_sound'] = self::resolve_agent_reply_sound_choice( (string) $input['agent_reply_sound'], $ok );
		}

		$allowed_anim = array( 'none', 'bounce', 'pulse', 'shake', 'wiggle', 'glow', 'ring', 'float' );
		$anim         = isset( $input['launcher_idle_animation'] ) ? (string) $input['launcher_idle_animation'] : (string) $defaults['launcher_idle_animation'];
		$out['launcher_idle_animation'] = in_array( $anim, $allowed_anim, true ) ? $anim : 'none';
		$out['launcher_attention_delay_sec'] = $this->int_range( $input['launcher_attention_delay_sec'] ?? null, 0, 600, (int) $defaults['launcher_attention_delay_sec'] );
		$out['open_panel_on_load']   = ! empty( $input['open_panel_on_load'] ) ? 1 : 0;
		$out['open_panel_delay_sec'] = $this->int_range( $input['open_panel_delay_sec'] ?? null, 0, 120, (int) $defaults['open_panel_delay_sec'] );
		$out['remember_panel_between_pages'] = ! empty( $input['remember_panel_between_pages'] ) ? 1 : 0;

		$out['show_agent_join_ws'] = ! empty( $input['show_agent_join_ws'] ) ? 1 : 0;
		$out['show_agent_attendance_on_read'] = ! empty( $input['show_agent_attendance_on_read'] ) ? 1 : 0;
		$out['slow_reply_timeout_sec'] = $this->int_range(
			$input['slow_reply_timeout_sec'] ?? null,
			0,
			3600,
			(int) ( $defaults['slow_reply_timeout_sec'] ?? 0 )
		);
		if ( isset( $input['slow_reply_message'] ) ) {
			$sr = sanitize_textarea_field( (string) $input['slow_reply_message'] );
			if ( function_exists( 'mb_substr' ) ) {
				$sr = mb_substr( $sr, 0, 2000 );
			} else {
				$sr = substr( $sr, 0, 2000 );
			}
			$out['slow_reply_message'] = $sr;
		}

		if ( isset( $input['agent_join_notice_template'] ) ) {
			$tj = sanitize_text_field( (string) $input['agent_join_notice_template'] );
			if ( function_exists( 'mb_substr' ) ) {
				$tj = mb_substr( $tj, 0, 400 );
			} else {
				$tj = substr( $tj, 0, 400 );
			}
			$out['agent_join_notice_template'] = $tj;
		}

		if ( isset( $input['agent_read_notice_template'] ) ) {
			$tr = sanitize_text_field( (string) $input['agent_read_notice_template'] );
			if ( function_exists( 'mb_substr' ) ) {
				$tr = mb_substr( $tr, 0, 400 );
			} else {
				$tr = substr( $tr, 0, 400 );
			}
			$out['agent_read_notice_template'] = $tr;
		}

		$olm = isset( $input['operator_label_mode'] ) ? (string) $input['operator_label_mode'] : (string) ( $defaults['operator_label_mode'] ?? 'real' );
		$out['operator_label_mode'] = in_array( $olm, array( 'real', 'unified' ), true ) ? $olm : 'real';

		if ( isset( $input['operator_unified_display_name'] ) ) {
			$oun = sanitize_text_field( (string) $input['operator_unified_display_name'] );
			if ( function_exists( 'mb_substr' ) ) {
				$oun = mb_substr( $oun, 0, 120 );
			} else {
				$oun = substr( $oun, 0, 120 );
			}
			$out['operator_unified_display_name'] = $oun;
		}

		$out['show_powered_by_aban'] = ! empty( $input['show_powered_by_aban'] ) ? 1 : 0;

		if ( isset( $input['powered_by_aban_url'] ) ) {
			$pbu = esc_url_raw( trim( (string) $input['powered_by_aban_url'] ) );
			if ( $pbu !== '' && preg_match( '#^https?://#i', $pbu ) ) {
				$out['powered_by_aban_url'] = $pbu;
			} else {
				$out['powered_by_aban_url'] = (string) ( $defaults['powered_by_aban_url'] ?? 'https://hesabix.ir' );
			}
		}

		if ( isset( $input['powered_by_aban_text'] ) ) {
			$pbt = sanitize_text_field( (string) $input['powered_by_aban_text'] );
			if ( function_exists( 'mb_substr' ) ) {
				$pbt = mb_substr( $pbt, 0, 120 );
			} else {
				$pbt = substr( $pbt, 0, 120 );
			}
			$out['powered_by_aban_text'] = $pbt;
		}

		$out['widget_debug_logging'] = ! empty( $input['widget_debug_logging'] ) ? 1 : 0;

		$out['business_hours_enabled'] = ! empty( $input['business_hours_enabled'] ) ? 1 : 0;

		if ( isset( $input['business_hours_message'] ) ) {
			$bm = sanitize_textarea_field( (string) $input['business_hours_message'] );
			if ( function_exists( 'mb_substr' ) ) {
				$bm = mb_substr( $bm, 0, 1200 );
			} else {
				$bm = substr( $bm, 0, 1200 );
			}
			$out['business_hours_message'] = $bm;
		}

		$bhtm = isset( $input['business_hours_tz_mode'] ) ? (string) $input['business_hours_tz_mode'] : 'wp';
		$out['business_hours_tz_mode'] = ( 'custom' === $bhtm ) ? 'custom' : 'wp';

		if ( isset( $input['business_hours_timezone'] ) ) {
			$tzid = sanitize_text_field( (string) $input['business_hours_timezone'] );
			if ( function_exists( 'mb_strlen' ) && mb_strlen( $tzid ) > 120 ) {
				$tzid = mb_substr( $tzid, 0, 120 );
			} elseif ( strlen( $tzid ) > 120 ) {
				$tzid = substr( $tzid, 0, 120 );
			}
			$ok_tz = '';
			if ( '' !== $tzid ) {
				try {
					new DateTimeZone( $tzid );
					$ok_tz = $tzid;
				} catch ( Exception $e ) {
					$ok_tz = '';
				}
			}
			$out['business_hours_timezone'] = $ok_tz;
		}

		if ( isset( $input['business_hours_holidays_raw'] ) ) {
			$hraw = sanitize_textarea_field( (string) $input['business_hours_holidays_raw'] );
			if ( function_exists( 'mb_substr' ) ) {
				$hraw = mb_substr( $hraw, 0, 20000 );
			} else {
				$hraw = substr( $hraw, 0, 20000 );
			}
			$out['business_hours_holidays_raw'] = $hraw;
			$out['business_hours_holidays']     = self::parse_business_hours_holidays( $hraw );
		}

		if ( isset( $input['business_hours_day'] ) && is_array( $input['business_hours_day'] ) ) {
			$sched_rows = array();
			$day_in     = $input['business_hours_day'];
			for ( $di = 0; $di < 7; $di++ ) {
				$dr = isset( $day_in[ $di ] ) && is_array( $day_in[ $di ] ) ? $day_in[ $di ] : array();
				$sched_rows[] = array(
					'closed' => ! empty( $dr['closed'] ),
					'open'   => isset( $dr['open'] ) ? (string) $dr['open'] : '',
					'close'  => isset( $dr['close'] ) ? (string) $dr['close'] : '',
				);
			}
			$out['business_hours_schedule'] = self::normalize_business_hours_schedule( $sched_rows );
		}

		$tpl_class_keys = array(
			'widget_tpl_classes_host',
			'widget_tpl_classes_root',
			'widget_tpl_classes_launcher_wrap',
			'widget_tpl_classes_launcher',
			'widget_tpl_classes_panel',
			'widget_tpl_classes_surface',
		);
		foreach ( $tpl_class_keys as $tk ) {
			if ( isset( $input[ $tk ] ) ) {
				$out[ $tk ] = self::sanitize_widget_class_tokens( (string) $input[ $tk ] );
			}
		}

		if ( isset( $input['widget_custom_css'] ) ) {
			$out['widget_custom_css'] = self::sanitize_widget_custom_css( (string) wp_unslash( $input['widget_custom_css'] ) );
		}

		return $out;
	}

	/**
	 * @param string $val .
	 * @param string $fallback .
	 * @return string
	 */
	private function sanitize_hex( $val, $fallback ) {
		$val = trim( $val );
		if ( preg_match( '/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/', $val ) ) {
			return strtolower( $val );
		}
		return $fallback;
	}

	/**
	 * @param mixed  $v .
	 * @param int    $min .
	 * @param int    $max .
	 * @param int    $def .
	 * @return int
	 */
	private function int_range( $v, $min, $max, $def ) {
		$n = is_numeric( $v ) ? (int) $v : $def;
		if ( $n < $min ) {
			$n = $min;
		}
		if ( $n > $max ) {
			$n = $max;
		}
		return $n;
	}

	public function admin_assets( $hook ) {
		if ( 'settings_page_aban-chat' !== $hook ) {
			return;
		}
		wp_enqueue_style( 'wp-color-picker' );
		wp_enqueue_media();
		wp_enqueue_script( 'aban-chat-admin', ABAN_CHAT_URL . 'assets/js/admin-settings.js', array( 'jquery', 'wp-color-picker' ), ABAN_CHAT_VERSION, true );
		wp_enqueue_script(
			'aban-chat-update',
			ABAN_CHAT_URL . 'assets/js/admin-update.js',
			array( 'jquery' ),
			ABAN_CHAT_VERSION,
			true
		);
		wp_localize_script(
			'aban-chat-update',
			'ABAN_CHAT_UPD',
			array(
				'ajaxUrl' => admin_url( 'admin-ajax.php' ),
				'nonce'   => wp_create_nonce( ABAN_CHAT_UPDATE_NONCE_ACTION ),
				'actions' => array(
					'check'   => ABAN_CHAT_UPDATE_AJAX_CHECK,
					'install' => ABAN_CHAT_UPDATE_AJAX_INSTALL,
				),
				'strings' => array(
					'checking'              => __( 'در حال بررسی با سرور…', 'aban-chat' ),
					'installing'            => __( 'در حال دریافت و نصب به‌روزرسانی، لطفاً صبر کنید…', 'aban-chat' ),
					'reloadHint'            => __( 'به‌روزرسانی انجام شد؛ صفحه در حال تازه‌سازی است.', 'aban-chat' ),
					'genericError'          => __( 'درخواست ناموفق بود.', 'aban-chat' ),
					'remoteShort'           => __( 'نامشخص', 'aban-chat' ),
					'remoteUnknown'         => __( 'نامشخص (ارتباط با منبع برقرار نشد یا نسخه‌ای تشخیص داده نشد)', 'aban-chat' ),
					'sourceDisabled'        => __( 'منبع به‌روزرسانی تنظیم نشده. در مستند افزونه، آدرس raw فایل اصلی + zip آرشیو یا مانیفست JSON را تعریف کنید.', 'aban-chat' ),
					'blockedEnv'            => __( 'نسخهٔ جدید روی مخزن هست؛ ولی نسخهٔ وردپرس یا PHP سایت الزامات را نمی‌گذراند.', 'aban-chat' ),
					'noPermissionInstall'  => __( 'برای نصب از اینجا هر دؤ «مدیریت تنظیمات» و «به‌روزرسانی افزونه‌ها» نیاز است.', 'aban-chat' ),
					'requirementsUnknown'   => __( 'نامشخص', 'aban-chat' ),
					'requirementsFmt'       => __( 'وردپرس ≥ {{w}}؛ PHP ≥ {{p}}', 'aban-chat' ),
					'sourceLabelOff'        => __( 'تنظیم نشده', 'aban-chat' ),
					'sourceRawZip'          => __( 'نگاشت خام aban-chat.php + بستهٔ zip پیش‌فرض', 'aban-chat' ),
					'sourceManifest'        => __( 'مانیفست JSON', 'aban-chat' ),
					'sourceMixed'           => __( 'خام + آرشیو / مانیفست', 'aban-chat' ),
					'sourceDisabledSummary' => __( 'منبع به‌روزرسانی (آدرس فایل اصلی + zip آرشیو، یا مانیفست JSON) تنظیم نشده است؛ طبق راهنمای فایل اصلی افزونه یا wp-config آن را ست کنید.', 'aban-chat' ),
					'summaryNoRemote'       => __( 'به منبع وصل نشد یا نسخه‌ای از فایل اصلی/مانیفست خوانده نشد؛ «بررسی مجدد» را بزنید.', 'aban-chat' ),
					'summaryUpdateReady'    => __( 'نسخهٔ جدیدتری موجود است؛ می‌توانید همین‌جا با «به‌روزرسانی خودکار» از بستهٔ zip نصب کنید (پایان کار صفحه تازه می‌شود).', 'aban-chat' ),
					'summaryUpToDate'       => __( 'نسخهٔ نصب‌شده با آخرین نسخهٔ تشخیص‌داده‌شده از منبع برابر است (یا از راه‌دور جدیدتر دارید).', 'aban-chat' ),
				),
			)
		);
	}

	public function render_page() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$o = self::get_options();
		$upd_state = Aban_Chat_Updater::instance()->get_update_dashboard_state( false );
		if ( isset( $_GET['aban_dbg_note'] ) && 'cleared' === sanitize_text_field( wp_unslash( (string) $_GET['aban_dbg_note'] ) ) ) {
			echo '<div class="notice notice-success is-dismissible"><p>' . esc_html__( 'لاگ دیباگ ویجیت پاک شد.', 'aban-chat' ) . '</p></div>';
		}
		?>
		<div class="wrap">
			<h1><?php echo esc_html( get_admin_page_title() ); ?></h1>
			<p><?php esc_html_e( 'اتصال به سرور آبان: آدرس پایه API و کلید عمومی ویجت چت را از پنل CRM > چت وب وارد کنید. دامنه سایت وردپرس باید در «دامنه‌های مجاز» همان ویجت ثبت شده باشد.', 'aban-chat' ); ?></p>
			<form method="post" action="options.php">
				<?php settings_fields( 'aban_chat_group' ); ?>
				<style>
					.aban-chat-settings-tabs { margin: 1em 0 0; padding-top: 4px; }
					.aban-chat-tab-panel { margin-top: 0.5em; }
					.aban-chat-tab-panel[hidden] { display: none !important; }
					.aban-chat-settings-submit-wrap {
						margin-top: 1.5em;
						padding: 14px 0 6px;
						border-top: 1px solid #c3c4c7;
						position: sticky;
						bottom: 0;
						background: #fff;
						box-shadow: 0 -6px 16px rgba( 0, 0, 0, 0.06 );
						z-index: 100;
					}
					.aban-chat-settings-submit-wrap .submit { margin: 0; padding: 0; }
					.aban-chat-doc-box { margin: 12px 0 4px; padding: 14px 16px 12px; max-width: 52rem; border: 1px solid #c3c4c7; border-radius: 8px; background: #fdfdfd; }
					.aban-chat-doc-box summary { cursor: pointer; font-weight: 600; outline: none; }
					.aban-chat-doc-box .aban-chat-doc-body { margin: 10px 0 0 1em; line-height: 1.65; font-size: 13px; }
					.aban-chat-doc-box code { font-size: 12px; }
				</style>
				<h2 class="nav-tab-wrapper aban-chat-settings-tabs wp-clearfix">
					<a href="#" class="nav-tab nav-tab-active" role="tab" aria-selected="true" data-tab="connection"><?php esc_html_e( 'اتصال', 'aban-chat' ); ?></a>
					<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="display"><?php esc_html_e( 'نمایش', 'aban-chat' ); ?></a>
					<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="content"><?php esc_html_e( 'متن و محتوا', 'aban-chat' ); ?></a>
					<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="appearance"><?php esc_html_e( 'ظاهر', 'aban-chat' ); ?></a>
					<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="behavior"><?php esc_html_e( 'رفتار', 'aban-chat' ); ?></a>
					<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="chat"><?php esc_html_e( 'چت و فرم', 'aban-chat' ); ?></a>
					<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="hours"><?php esc_html_e( 'ساعت کاری', 'aban-chat' ); ?></a>
					<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="customize"><?php esc_html_e( 'قالب و CSS سفارشی', 'aban-chat' ); ?></a>
					<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="update"><?php esc_html_e( 'به‌روزرسانی افزونه', 'aban-chat' ); ?></a>
					<a href="#" class="nav-tab" role="tab" aria-selected="false" data-tab="debug"><?php esc_html_e( 'دیباگ', 'aban-chat' ); ?></a>
				</h2>
				<div class="aban-chat-tab-panel" data-tab="connection">
					<h2 class="screen-reader-text"><?php esc_html_e( 'اتصال به سرور', 'aban-chat' ); ?></h2>
					<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="aban_api_base"><?php esc_html_e( 'آدرس پایه API (سرور)', 'aban-chat' ); ?></label></th>
						<td>
							<input name="<?php echo esc_attr( self::OPTION_NAME . '[api_base]' ); ?>" type="url" id="aban_api_base" class="regular-text" value="<?php echo esc_attr( $o['api_base'] ); ?>" />
							<p class="description"><?php esc_html_e( 'مثال: https://hsxn.hesabix.ir — بدون / در انتها.', 'aban-chat' ); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_public_key"><?php esc_html_e( 'Public Key ویجت', 'aban-chat' ); ?></label></th>
						<td>
							<input name="<?php echo esc_attr( self::OPTION_NAME . '[public_key]' ); ?>" type="text" id="aban_public_key" class="large-text" value="<?php echo esc_attr( $o['public_key'] ); ?>" autocomplete="off" />
						</td>
					</tr>
					</table>
				</div>
				<div class="aban-chat-tab-panel" data-tab="display" hidden>
					<h2 class="screen-reader-text"><?php esc_html_e( 'محل و نحوهٔ نمایش', 'aban-chat' ); ?></h2>
					<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><?php esc_html_e( 'نمایش ویجت', 'aban-chat' ); ?></th>
						<td>
							<label><input name="<?php echo esc_attr( self::OPTION_NAME . '[load_mode]' ); ?>" type="radio" value="global" <?php checked( $o['load_mode'], 'global' ); ?> /> <?php esc_html_e( 'در تمام صفحات (دکمه شناور)', 'aban-chat' ); ?></label><br />
							<label><input name="<?php echo esc_attr( self::OPTION_NAME . '[load_mode]' ); ?>" type="radio" value="shortcode" <?php checked( $o['load_mode'], 'shortcode' ); ?> /> <?php esc_html_e( 'فقط با شورتکد [aban_chat] در برگه/نوشته', 'aban-chat' ); ?></label>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'مخفی کردن دکمه شناور', 'aban-chat' ); ?></th>
						<td>
							<p class="description" style="margin-top:0;"><?php esc_html_e( 'فقط وقتی «نمایش ویجت» روی «در تمام صفحات» است اعمال می‌شود. صفحه‌ای که فقط با شورتکد چت دارد تحت این قواعد نیست.', 'aban-chat' ); ?></p>
							<label>
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[hide_launcher_front]' ); ?>" type="checkbox" value="1" <?php checked( 1, (int) ( $o['hide_launcher_front'] ?? 0 ) ); ?> />
								<?php esc_html_e( 'مخفی در صفحهٔ اصلی', 'aban-chat' ); ?>
							</label>
							<p>
								<label for="aban_hide_ids"><?php esc_html_e( 'شناسه برگه/نوشته (با ویرگول یا فاصله)', 'aban-chat' ); ?></label><br />
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[hide_launcher_post_ids]' ); ?>" type="text" id="aban_hide_ids" class="large-text" value="<?php echo esc_attr( (string) ( $o['hide_launcher_post_ids'] ?? '' ) ); ?>" placeholder="12, 45" />
							</p>
							<p>
								<label for="aban_hide_paths"><?php esc_html_e( 'مسیر URL (هر خط یک پیشوند، از / شروع کنید)', 'aban-chat' ); ?></label><br />
								<textarea name="<?php echo esc_attr( self::OPTION_NAME . '[hide_launcher_paths]' ); ?>" id="aban_hide_paths" class="large-text" rows="4" placeholder="/cart&#10;/checkout"><?php echo esc_textarea( (string) ( $o['hide_launcher_paths'] ?? '' ) ); ?></textarea>
							</p>
						</td>
					</tr>
					</table>
				</div>
				<div class="aban-chat-tab-panel" data-tab="content" hidden>
					<h2 class="screen-reader-text"><?php esc_html_e( 'متن و تجربهٔ بازدیدکننده', 'aban-chat' ); ?></h2>
					<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="aban_button_text"><?php esc_html_e( 'متن دکمه', 'aban-chat' ); ?></label></th>
						<td><input name="<?php echo esc_attr( self::OPTION_NAME . '[button_text]' ); ?>" type="text" id="aban_button_text" class="regular-text" value="<?php echo esc_attr( $o['button_text'] ); ?>" /></td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_chat_title"><?php esc_html_e( 'عنوان پنل چت', 'aban-chat' ); ?></label></th>
						<td><input name="<?php echo esc_attr( self::OPTION_NAME . '[chat_title]' ); ?>" type="text" id="aban_chat_title" class="regular-text" value="<?php echo esc_attr( $o['chat_title'] ); ?>" /></td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_welcome_message"><?php esc_html_e( 'پیام اولیه برای بازدیدکننده', 'aban-chat' ); ?></label></th>
						<td>
							<textarea name="<?php echo esc_attr( self::OPTION_NAME . '[welcome_message]' ); ?>" id="aban_welcome_message" class="large-text" rows="4" placeholder="<?php echo esc_attr__( 'مثال: به بخش فروش خوش آمدید! چه کمکی از دستم برمی‌آید؟', 'aban-chat' ); ?>"><?php echo esc_textarea( (string) ( $o['welcome_message'] ?? '' ) ); ?></textarea>
							<p class="description"><?php esc_html_e( 'این متن پس از شروع چت، در بالای پنل به‌صورت نزدیک به پیام پشتیبانی نمایش داده می‌شود. چند سطر جدا با اینتر مجاز است.', 'aban-chat' ); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_response_time"><?php esc_html_e( 'زمان پاسخ‌گویی (نمایش برای بازدیدکننده)', 'aban-chat' ); ?></label></th>
						<td>
							<input name="<?php echo esc_attr( self::OPTION_NAME . '[response_time_text]' ); ?>" type="text" id="aban_response_time" class="large-text" value="<?php echo esc_attr( (string) ( $o['response_time_text'] ?? '' ) ); ?>" />
							<p class="description"><?php esc_html_e( 'مثال: «ما معمولاً در کمتر از یک ساعت پاسخ می‌دهیم.» — زیر پیام خوش‌آمد دیده می‌شود. خالی بگذارید اگر نمی‌خواهید نمایش داده شود.', 'aban-chat' ); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_quick_replies"><?php esc_html_e( 'پرسش و پاسخ آماده (در چت)', 'aban-chat' ); ?></label></th>
						<td>
							<textarea name="<?php echo esc_attr( self::OPTION_NAME . '[quick_replies_text]' ); ?>" id="aban_quick_replies" class="large-text code" rows="8" placeholder="<?php echo esc_attr__( "ساعت کاری شما؟|شنبه تا چهارشنبه ۹ تا ۱۷\nارسال چقدر طول می‌کشد؟|معمولاً ۲ تا ۴ روز کاری", 'aban-chat' ); ?>"><?php echo esc_textarea( (string) ( $o['quick_replies_text'] ?? '' ) ); ?></textarea>
							<p class="description"><?php esc_html_e( 'هر خط یک جفت: متن دکمه (پرسش) سپس | سپس پاسخ آماده. با کلیک بازدیدکننده، پرسش مثل پیام عادی به مکالمه ارسال می‌شود و پاسخ در همان پنل به‌صورت حباب پشتیبانی نمایش داده می‌شود (فقط در مرورگر؛ در CRM فقط همان پرسش دیده می‌شود). حداکثر ۱۲ خط؛ در هر بخش حدود ۲۰۰ و ۲۰۰۰ نویسه.', 'aban-chat' ); ?></p>
						</td>
					</tr>
					</table>
				</div>
				<div class="aban-chat-tab-panel" data-tab="appearance" hidden>
					<h2 class="screen-reader-text"><?php esc_html_e( 'ظاهر، ابعاد و جایگاه', 'aban-chat' ); ?></h2>
					<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="aban_ui_preset"><?php esc_html_e( 'الگوی ظاهر', 'aban-chat' ); ?></label></th>
						<td>
							<select name="<?php echo esc_attr( self::OPTION_NAME . '[ui_preset]' ); ?>" id="aban_ui_preset">
								<option value="default" <?php selected( (string) ( $o['ui_preset'] ?? 'default' ), 'default' ); ?>><?php esc_html_e( 'پیش‌فرض (گرادیان نرم، کارت خوش‌آمد)', 'aban-chat' ); ?></option>
								<option value="minimal" <?php selected( (string) ( $o['ui_preset'] ?? 'default' ), 'minimal' ); ?>><?php esc_html_e( 'مینیمال (تخت، بوردر کم)', 'aban-chat' ); ?></option>
								<option value="colorful" <?php selected( (string) ( $o['ui_preset'] ?? 'default' ), 'colorful' ); ?>><?php esc_html_e( 'رنگی (پس‌زمینه و سایهٔ پررنگ‌تر)', 'aban-chat' ); ?></option>
							</select>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_logo_select"><?php esc_html_e( 'لوگو کنار عنوان پنل', 'aban-chat' ); ?></label></th>
						<td>
							<input type="hidden" name="<?php echo esc_attr( self::OPTION_NAME . '[header_logo_url]' ); ?>" id="aban_header_logo" value="<?php echo esc_attr( (string) ( $o['header_logo_url'] ?? '' ) ); ?>" />
							<p>
								<button type="button" class="button" id="aban_logo_select" data-title="<?php echo esc_attr__( 'لوگو برای هدر چت', 'aban-chat' ); ?>"><?php esc_html_e( 'انتخاب از رسانه', 'aban-chat' ); ?></button>
								<button type="button" class="button" id="aban_logo_clear"><?php esc_html_e( 'حذف تصویر', 'aban-chat' ); ?></button>
							</p>
							<?php
							$logo_u = trim( (string) ( $o['header_logo_url'] ?? '' ) );
							$show   = ( $logo_u !== '' );
							?>
							<div id="aban_logo_preview_wrap" style="<?php echo $show ? '' : 'display:none;'; ?>">
								<img src="<?php echo $show ? esc_url( $logo_u ) : ''; ?>" alt="" id="aban_logo_preview" style="max-width: 72px; max-height: 72px; object-fit: contain; border-radius: 8px; border: 1px solid #c3c4c7; padding: 4px; background: #fff; margin-top: 6px;" width="72" height="72" />
							</div>
							<p class="description"><?php esc_html_e( 'تصویر مربع یا افقی کوچک (مثلاً ۶۴px) مناسب است. در سمت راست/چپ کنار عنوان هدر دیده می‌شود.', 'aban-chat' ); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_button_color"><?php esc_html_e( 'رنگ اصلی (دکمه و هدر)', 'aban-chat' ); ?></label></th>
						<td>
							<input name="<?php echo esc_attr( self::OPTION_NAME . '[button_color]' ); ?>" type="text" id="aban_button_color" value="<?php echo esc_attr( $o['button_color'] ); ?>" class="aban-color-field" data-default-color="#4f46e5" />
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_button_text_color"><?php esc_html_e( 'رنگ متن دکمه', 'aban-chat' ); ?></label></th>
						<td>
							<input name="<?php echo esc_attr( self::OPTION_NAME . '[button_text_color]' ); ?>" type="text" id="aban_button_text_color" value="<?php echo esc_attr( $o['button_text_color'] ); ?>" class="aban-color-field" data-default-color="#ffffff" />
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_button_position"><?php esc_html_e( 'جایگاه دکمه', 'aban-chat' ); ?></label></th>
						<td>
							<select name="<?php echo esc_attr( self::OPTION_NAME . '[button_position]' ); ?>" id="aban_button_position">
								<option value="bottom-right" <?php selected( $o['button_position'], 'bottom-right' ); ?>><?php esc_html_e( 'پایین · راست', 'aban-chat' ); ?></option>
								<option value="bottom-left" <?php selected( $o['button_position'], 'bottom-left' ); ?>><?php esc_html_e( 'پایین · چپ', 'aban-chat' ); ?></option>
								<option value="top-right" <?php selected( $o['button_position'], 'top-right' ); ?>><?php esc_html_e( 'بالا · راست', 'aban-chat' ); ?></option>
								<option value="top-left" <?php selected( $o['button_position'], 'top-left' ); ?>><?php esc_html_e( 'بالا · چپ', 'aban-chat' ); ?></option>
							</select>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_theme"><?php esc_html_e( 'تم پنل', 'aban-chat' ); ?></label></th>
						<td>
							<select name="<?php echo esc_attr( self::OPTION_NAME . '[theme]' ); ?>" id="aban_theme">
								<option value="light" <?php selected( $o['theme'], 'light' ); ?>><?php esc_html_e( 'روشن (پیش‌فرض)', 'aban-chat' ); ?></option>
								<option value="dark" <?php selected( $o['theme'], 'dark' ); ?>><?php esc_html_e( 'تاریک', 'aban-chat' ); ?></option>
								<option value="cream" <?php selected( $o['theme'], 'cream' ); ?>><?php esc_html_e( 'کرمی / گرم', 'aban-chat' ); ?></option>
								<option value="ocean" <?php selected( $o['theme'], 'ocean' ); ?>><?php esc_html_e( 'آبی اقیانوسی', 'aban-chat' ); ?></option>
								<option value="midnight" <?php selected( $o['theme'], 'midnight' ); ?>><?php esc_html_e( 'نیمه‌شب (تیرهٔ عمیق)', 'aban-chat' ); ?></option>
							</select>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_rtl"><?php esc_html_e( 'جهت نوشتار', 'aban-chat' ); ?></label></th>
						<td>
							<select name="<?php echo esc_attr( self::OPTION_NAME . '[rtl]' ); ?>" id="aban_rtl">
								<option value="auto" <?php selected( $o['rtl'], 'auto' ); ?>><?php esc_html_e( 'خودکار (از سایت وردپرس)', 'aban-chat' ); ?></option>
								<option value="rtl" <?php selected( $o['rtl'], 'rtl' ); ?>><?php echo esc_html( __( 'راست‌به‌چپ (RTL)', 'aban-chat' ) ); ?></option>
								<option value="ltr" <?php selected( $o['rtl'], 'ltr' ); ?>><?php echo esc_html( __( 'چپ‌به‌راست (LTR)', 'aban-chat' ) ); ?></option>
							</select>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_panel_w"><?php esc_html_e( 'عرض پنل (px)', 'aban-chat' ); ?></label></th>
						<td><input name="<?php echo esc_attr( self::OPTION_NAME . '[panel_width]' ); ?>" type="number" id="aban_panel_w" min="280" max="560" value="<?php echo (int) $o['panel_width']; ?>" /></td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_panel_h"><?php esc_html_e( 'ارتفاع پنل (px)', 'aban-chat' ); ?></label></th>
						<td><input name="<?php echo esc_attr( self::OPTION_NAME . '[panel_height]' ); ?>" type="number" id="aban_panel_h" min="320" max="800" value="<?php echo (int) $o['panel_height']; ?>" /></td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_z_index"><?php esc_html_e( 'z-index (لایه نسبت به سایر عناصر)', 'aban-chat' ); ?></label></th>
						<td><input name="<?php echo esc_attr( self::OPTION_NAME . '[z_index]' ); ?>" type="number" id="aban_z_index" min="1" value="<?php echo (int) $o['z_index']; ?>" /></td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_offset_b"><?php esc_html_e( 'فاصله از لبه عمودی (px)', 'aban-chat' ); ?></label></th>
						<td><input name="<?php echo esc_attr( self::OPTION_NAME . '[offset_bottom]' ); ?>" type="number" id="aban_offset_b" min="0" max="200" value="<?php echo (int) $o['offset_bottom']; ?>" /></td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'فاصله و مارجین افقی دکمه/پنل', 'aban-chat' ); ?></th>
						<td>
							<p class="description" style="margin-top:0;"><?php esc_html_e( 'برای نمایش سراسری (دکمه شناور): فاصله از کنار همان لبه‌ای که دکمه به آن چسبیده است؛ مارجین چپ/راست برای جابه‌جایی اضافی (مثلاً دور از نوار کناری قالب). در موبایل: عرض viewport تا ۷۶۸px.', 'aban-chat' ); ?></p>
							<fieldset style="border:1px solid #c3c4c7;padding:10px 12px;margin:0 0 10px 0;">
								<legend><?php esc_html_e( 'دسکتاپ (عرض بیشتر از ۷۶۸px)', 'aban-chat' ); ?></legend>
								<p>
									<label for="aban_offset_side_d"><?php esc_html_e( 'فاصله از لبه (px)', 'aban-chat' ); ?></label><br />
									<input name="<?php echo esc_attr( self::OPTION_NAME . '[offset_side_desktop]' ); ?>" type="number" id="aban_offset_side_d" min="0" max="200" value="<?php echo (int) $o['offset_side_desktop']; ?>" />
								</p>
								<p>
									<label for="aban_ml_d"><?php esc_html_e( 'مارجین چپ (px)', 'aban-chat' ); ?></label>
									<input name="<?php echo esc_attr( self::OPTION_NAME . '[margin_left_desktop]' ); ?>" type="number" id="aban_ml_d" min="0" max="200" style="width:5em;" value="<?php echo (int) $o['margin_left_desktop']; ?>" />
									&nbsp;
									<label for="aban_mr_d"><?php esc_html_e( 'مارجین راست (px)', 'aban-chat' ); ?></label>
									<input name="<?php echo esc_attr( self::OPTION_NAME . '[margin_right_desktop]' ); ?>" type="number" id="aban_mr_d" min="0" max="200" style="width:5em;" value="<?php echo (int) $o['margin_right_desktop']; ?>" />
								</p>
							</fieldset>
							<fieldset style="border:1px solid #c3c4c7;padding:10px 12px;margin:0;">
								<legend><?php esc_html_e( 'موبایل (حداکثر ۷۶۸px)', 'aban-chat' ); ?></legend>
								<p>
									<label for="aban_offset_side_m"><?php esc_html_e( 'فاصله از لبه (px)', 'aban-chat' ); ?></label><br />
									<input name="<?php echo esc_attr( self::OPTION_NAME . '[offset_side_mobile]' ); ?>" type="number" id="aban_offset_side_m" min="0" max="200" value="<?php echo (int) $o['offset_side_mobile']; ?>" />
								</p>
								<p>
									<label for="aban_ml_m"><?php esc_html_e( 'مارجین چپ (px)', 'aban-chat' ); ?></label>
									<input name="<?php echo esc_attr( self::OPTION_NAME . '[margin_left_mobile]' ); ?>" type="number" id="aban_ml_m" min="0" max="200" style="width:5em;" value="<?php echo (int) $o['margin_left_mobile']; ?>" />
									&nbsp;
									<label for="aban_mr_m"><?php esc_html_e( 'مارجین راست (px)', 'aban-chat' ); ?></label>
									<input name="<?php echo esc_attr( self::OPTION_NAME . '[margin_right_mobile]' ); ?>" type="number" id="aban_mr_m" min="0" max="200" style="width:5em;" value="<?php echo (int) $o['margin_right_mobile']; ?>" />
								</p>
							</fieldset>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_radius"><?php esc_html_e( 'گردی گوشه پنل (px)', 'aban-chat' ); ?></label></th>
						<td><input name="<?php echo esc_attr( self::OPTION_NAME . '[border_radius]' ); ?>" type="number" id="aban_radius" min="0" max="40" value="<?php echo (int) $o['border_radius']; ?>" /></td>
					</tr>
					</table>
				</div>
				<div class="aban-chat-tab-panel" data-tab="behavior" hidden>
					<h2 class="screen-reader-text"><?php esc_html_e( 'رفتار دکمه و پنل', 'aban-chat' ); ?></h2>
					<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><?php esc_html_e( 'جلب توجه به دکمه (وقتی پنل بسته است)', 'aban-chat' ); ?></th>
						<td>
							<p class="description" style="margin-top:0;"><?php esc_html_e( 'انیمیشن روی دکمهٔ گفتگو فقط وقتی پنل بسته باشد اجرا می‌شود؛ با باز کردن پنل متوقف می‌شود و با بستن دوباره (فوری) از سر گرفته می‌شود. در حالت «کاهش حرکت» سیستم‌عامل غیرفعال می‌شود.', 'aban-chat' ); ?></p>
							<p>
								<label for="aban_launcher_anim"><?php esc_html_e( 'نوع انیمیشن', 'aban-chat' ); ?></label><br />
								<select name="<?php echo esc_attr( self::OPTION_NAME . '[launcher_idle_animation]' ); ?>" id="aban_launcher_anim">
									<option value="none" <?php selected( (string) ( $o['launcher_idle_animation'] ?? 'none' ), 'none' ); ?>><?php esc_html_e( 'بدون انیمیشن', 'aban-chat' ); ?></option>
									<option value="bounce" <?php selected( (string) ( $o['launcher_idle_animation'] ?? 'none' ), 'bounce' ); ?>><?php esc_html_e( 'جهش عمودی (بالا–پایین)', 'aban-chat' ); ?></option>
									<option value="pulse" <?php selected( (string) ( $o['launcher_idle_animation'] ?? 'none' ), 'pulse' ); ?>><?php esc_html_e( 'تپش (بزرگ‌وشدن)', 'aban-chat' ); ?></option>
									<option value="shake" <?php selected( (string) ( $o['launcher_idle_animation'] ?? 'none' ), 'shake' ); ?>><?php esc_html_e( 'لرزش افقی', 'aban-chat' ); ?></option>
									<option value="wiggle" <?php selected( (string) ( $o['launcher_idle_animation'] ?? 'none' ), 'wiggle' ); ?>><?php esc_html_e( 'تکان چرخشی آیکون', 'aban-chat' ); ?></option>
									<option value="glow" <?php selected( (string) ( $o['launcher_idle_animation'] ?? 'none' ), 'glow' ); ?>><?php esc_html_e( 'درخشش سایه', 'aban-chat' ); ?></option>
									<option value="ring" <?php selected( (string) ( $o['launcher_idle_animation'] ?? 'none' ), 'ring' ); ?>><?php esc_html_e( 'حلقهٔ نبض (پالس)', 'aban-chat' ); ?></option>
									<option value="float" <?php selected( (string) ( $o['launcher_idle_animation'] ?? 'none' ), 'float' ); ?>><?php esc_html_e( 'شناور ملایم', 'aban-chat' ); ?></option>
								</select>
							</p>
							<p>
								<label for="aban_launcher_anim_delay"><?php esc_html_e( 'تأخیر شروع انیمیشن پس از لود صفحه (ثانیه)', 'aban-chat' ); ?></label><br />
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[launcher_attention_delay_sec]' ); ?>" type="number" id="aban_launcher_anim_delay" min="0" max="600" value="<?php echo (int) ( $o['launcher_attention_delay_sec'] ?? 3 ); ?>" />
							</p>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'باز بودن خودکار پنل', 'aban-chat' ); ?></th>
						<td>
							<label>
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[open_panel_on_load]' ); ?>" type="checkbox" value="1" <?php checked( 1, (int) ( $o['open_panel_on_load'] ?? 0 ) ); ?> />
								<?php esc_html_e( 'با بارگذاری صفحه، پنل گفتگو از همان ابتدا باز باشد (دیالوگ باز).', 'aban-chat' ); ?>
							</label>
							<p>
								<label for="aban_open_panel_delay"><?php esc_html_e( 'تأخیر باز شدن پنل (ثانیه)', 'aban-chat' ); ?></label><br />
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[open_panel_delay_sec]' ); ?>" type="number" id="aban_open_panel_delay" min="0" max="120" value="<?php echo (int) ( $o['open_panel_delay_sec'] ?? 0 ); ?>" />
								<span class="description"><?php esc_html_e( '۰ یعنی بلافاصله پس از آماده‌شدن ویجت.', 'aban-chat' ); ?></span>
							</p>
							<p>
								<label>
									<input name="<?php echo esc_attr( self::OPTION_NAME . '[remember_panel_between_pages]' ); ?>" type="checkbox" value="1" <?php checked( 1, (int) ( $o['remember_panel_between_pages'] ?? 1 ) ); ?> />
									<?php esc_html_e( 'حفظ وضعیت باز یا بسته بودن پنل هنگام رفتن به صفحهٔ دیگر (در همین تب مرورگر).', 'aban-chat' ); ?>
								</label>
							</p>
							<p class="description"><?php esc_html_e( 'اگر غیرفعال باشد، در هر بارگذاری صفحه فقط گزینهٔ «باز بودن خودکار پنل» بالا اعمال می‌شود و آخرین وضعیت پنل به خاطر سپرده نمی‌شود.', 'aban-chat' ); ?></p>
						</td>
					</tr>
					</table>
				</div>
				<div class="aban-chat-tab-panel" data-tab="chat" hidden>
					<h2 class="screen-reader-text"><?php esc_html_e( 'گزینه‌های چت و فرم', 'aban-chat' ); ?></h2>
					<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><?php esc_html_e( 'ارسال فایل', 'aban-chat' ); ?></th>
						<td>
							<label>
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[show_file_upload]' ); ?>" type="checkbox" value="1" <?php checked( 1, (int) $o['show_file_upload'] ); ?> />
								<?php esc_html_e( 'اجازه اتصال به ارسال فایل (ابتدا در CRM: تنظیمات چت > ارسال فایل باید فعال و فضای ذخیره‌سازی کافی باشد؛ سپس ویجت فقط اگر API تأیید کند input را نشان می‌دهد).', 'aban-chat' ); ?>
							</label>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'پیام صوتی', 'aban-chat' ); ?></th>
						<td>
							<label>
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[show_voice_message]' ); ?>" type="checkbox" value="1" <?php checked( 1, (int) ( $o['show_voice_message'] ?? 0 ) ); ?> />
								<?php esc_html_e( 'نمایش دکمهٔ ضبط؛ فقط در صورت تأیید API و فعال بودن در تنظیمات CRM و ویجت.', 'aban-chat' ); ?>
							</label>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_agent_reply_sound"><?php esc_html_e( 'صدای اعلان پاسخ پشتیبان', 'aban-chat' ); ?></label></th>
						<td>
							<select name="<?php echo esc_attr( self::OPTION_NAME . '[agent_reply_sound]' ); ?>" id="aban_agent_reply_sound">
								<option value="" <?php selected( (string) ( $o['agent_reply_sound'] ?? '' ), '' ); ?>><?php esc_html_e( 'بدون صدا', 'aban-chat' ); ?></option>
								<?php
								$sound_files = self::list_agent_reply_sound_files();
								$cur_sound   = (string) ( $o['agent_reply_sound'] ?? '' );
								foreach ( $sound_files as $sf ) {
									echo '<option value="' . esc_attr( $sf ) . '" ' . selected( $cur_sound, $sf, false ) . '>' . esc_html( $sf ) . '</option>';
								}
								?>
							</select>
							<p class="description"><?php esc_html_e( 'فایل‌های mp3، ogg، wav یا m4a را در پوشهٔ افزونه: assets/sounds قرار دهید؛ اینجا انتخاب می‌شوند. با رسیدن پیام جدید از پشتیبان (نه بارگذاری اولیهٔ تاریخچه) یک‌بار پخش می‌شود. مرورگر ممکن است تا اولین تعامل کاربر با صفحه اجازهٔ پخش خودکار ندهد.', 'aban-chat' ); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_email_field"><?php esc_html_e( 'فیلد ایمیل', 'aban-chat' ); ?></label></th>
						<td>
							<select name="<?php echo esc_attr( self::OPTION_NAME . '[email_field]' ); ?>" id="aban_email_field">
								<option value="required" <?php selected( (string) ( $o['email_field'] ?? 'required' ), 'required' ); ?>><?php esc_html_e( 'الزامی', 'aban-chat' ); ?></option>
								<option value="optional" <?php selected( (string) ( $o['email_field'] ?? 'required' ), 'optional' ); ?>><?php esc_html_e( 'اختیاری (می‌توان خالی گذاشت)', 'aban-chat' ); ?></option>
								<option value="hidden" <?php selected( (string) ( $o['email_field'] ?? 'required' ), 'hidden' ); ?>><?php esc_html_e( 'نمایش نده (برای مهمانی که ایمیل نمی‌خواهید بپرسد)', 'aban-chat' ); ?></option>
								<option value="auto" <?php selected( (string) ( $o['email_field'] ?? 'required' ), 'auto' ); ?>><?php esc_html_e( 'خودکار: اگر کاربر وارد وردپرس است و ایمیل دارد — مخفی + استفاده از پروفایل؛ وگرنه الزامی', 'aban-chat' ); ?></option>
							</select>
							<p class="description"><?php esc_html_e( 'در حالت «نمایش نده»، اگر کسی وارد سایت است ایمیل پروفایل به صورت پنهان به مکالمه ارسال می‌شود. سرور باید به نسخه API که ایمیل خالی می‌پذیرد، به‌روز شده باشد.', 'aban-chat' ); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'نمایش صفحهٔ فعلی در چت', 'aban-chat' ); ?></th>
						<td>
							<label>
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[show_page_context]' ); ?>" type="checkbox" value="1" <?php checked( 1, (int) ( $o['show_page_context'] ?? 0 ) ); ?> />
								<?php esc_html_e( 'اگر تیک بخورد، در فرم شروع گفتگؤ ویجت، عنوان و لینک صفحه به بازدیدکننده نشان داده می‌شود. آدرس همان صفحه همیشه همراه مکالمه به پنل (برای اپراتور) ارسال می‌گردد؛ این گزینه فقط دیدن آن در سمت مشتری را کنترل می‌کند.', 'aban-chat' ); ?>
							</label>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'اعلام حضور پشتیبان در ویجت', 'aban-chat' ); ?></th>
						<td>
							<p class="description" style="margin-top:0;"><?php esc_html_e( 'متن اعلام در فیلدهای زیر؛ از %s برای جای اسم پشتیبان استفاده کنید. اگر هر دو رویداد فعال باشد، تنها اولین اعلام (در همان نشست بازدیدکننده) نشان داده می‌شود.', 'aban-chat' ); ?></p>
							<label>
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[show_agent_join_ws]' ); ?>" type="checkbox" value="1" <?php checked( 1, (int) ( $o['show_agent_join_ws'] ?? 1 ) ); ?> />
								<?php esc_html_e( 'وقتی عامل CRM در مرورگر به اتاق وب‌سوکت آن مکالمه وارد می‌شود (باز بودن آن گفتگو در پنل).', 'aban-chat' ); ?>
							</label><br />
							<label>
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[show_agent_attendance_on_read]' ); ?>" type="checkbox" value="1" <?php checked( 1, (int) ( $o['show_agent_attendance_on_read'] ?? 0 ) ); ?> />
								<?php esc_html_e( 'وقتی پیام بازدیدکننده در پنل به‌صورت خوانده‌شده ثبت شد (اولین بار پس از ارسال شما). نیازمند آبان هم‌نسخه با فیلد reader_display_name در رویداد messages.read است.', 'aban-chat' ); ?>
							</label>
							<p>
								<label for="aban_agent_join_tpl"><?php esc_html_e( 'متن اعلام (اتصال وب‌سوکت پشتیبان)', 'aban-chat' ); ?></label><br />
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[agent_join_notice_template]' ); ?>" type="text" id="aban_agent_join_tpl" class="large-text" value="<?php echo esc_attr( (string) ( $o['agent_join_notice_template'] ?? '' ) ); ?>" />
							</p>
							<p>
								<label for="aban_agent_read_tpl"><?php esc_html_e( 'متن اعلام (خوانده شدن پیام توسط پشتیبان)', 'aban-chat' ); ?></label><br />
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[agent_read_notice_template]' ); ?>" type="text" id="aban_agent_read_tpl" class="large-text" value="<?php echo esc_attr( (string) ( $o['agent_read_notice_template'] ?? '' ) ); ?>" />
							</p>
							<p class="description"><?php esc_html_e( 'در هر دو از %s برای جای نام پشتیبان استفاده کنید (طبق تنظیم «نمایش نام» زیر).', 'aban-chat' ); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'نام پشتیبان در ویجت (برای بازدیدکننده)', 'aban-chat' ); ?></th>
						<td>
							<fieldset style="margin:0;padding:0;border:0;">
								<label>
									<input name="<?php echo esc_attr( self::OPTION_NAME . '[operator_label_mode]' ); ?>" type="radio" value="real" <?php checked( (string) ( $o['operator_label_mode'] ?? 'real' ), 'real' ); ?> />
									<?php esc_html_e( 'نام واقعی هر اپراتور (آن چه آبان یا CRM می‌فرستد)', 'aban-chat' ); ?>
								</label><br />
								<label>
									<input name="<?php echo esc_attr( self::OPTION_NAME . '[operator_label_mode]' ); ?>" type="radio" value="unified" <?php checked( (string) ( $o['operator_label_mode'] ?? 'real' ), 'unified' ); ?> />
									<?php esc_html_e( 'یک نام واحد برای همهٔ اپراتورها', 'aban-chat' ); ?>
								</label>
								<p>
									<label for="aban_operator_unified_name"><?php esc_html_e( 'نام واحد در صورت انتخاب حالت بالا', 'aban-chat' ); ?></label><br />
									<input name="<?php echo esc_attr( self::OPTION_NAME . '[operator_unified_display_name]' ); ?>" type="text" id="aban_operator_unified_name" class="regular-text" value="<?php echo esc_attr( (string) ( $o['operator_unified_display_name'] ?? '' ) ); ?>" placeholder="<?php echo esc_attr__( 'مثلاً: پشتیبانی فروشگاه', 'aban-chat' ); ?>" />
								</p>
							</fieldset>
							<p class="description"><?php esc_html_e( 'این تنظیم روی برچسب حباب‌های پیام عامل، وضعیت «در حال تایپ…» و پیام‌های اعلام حضور اعمال می‌شود.', 'aban-chat' ); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'اعتبار به آبان (صفحهٔ شروع گفتگو)', 'aban-chat' ); ?></th>
						<td>
							<label>
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[show_powered_by_aban]' ); ?>" type="checkbox" value="1" <?php checked( 1, (int) ( $o['show_powered_by_aban'] ?? 1 ) ); ?> />
								<?php esc_html_e( 'در پایین فرم پیش از شروع چت، متن با لینک به hesabix.ir نمایش داده شود.', 'aban-chat' ); ?>
							</label>
							<p class="description" style="max-width:40em;"><em><?php esc_html_e( 'لطفاً برای حمایت از این برنامهٔ متن‌باز نمایش این خط را فعال بگذارید تا دیگر کاربران آن را بشناسند.', 'aban-chat' ); ?></em></p>
							<p>
								<label for="aban_powered_by_text"><?php esc_html_e( 'متن پیوند', 'aban-chat' ); ?></label><br />
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[powered_by_aban_text]' ); ?>" type="text" id="aban_powered_by_text" class="large-text" value="<?php echo esc_attr( (string) ( $o['powered_by_aban_text'] ?? '' ) ); ?>" />
							</p>
							<p>
								<label for="aban_powered_by_url"><?php esc_html_e( 'آدرس پیوند', 'aban-chat' ); ?></label><br />
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[powered_by_aban_url]' ); ?>" type="url" id="aban_powered_by_url" class="regular-text code" value="<?php echo esc_attr( (string) ( $o['powered_by_aban_url'] ?? '' ) ); ?>" />
							</p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="aban_slow_reply_sec"><?php esc_html_e( 'پاسخ دیر؛ یادآوری برای بازدیدکننده', 'aban-chat' ); ?></label></th>
						<td>
							<input name="<?php echo esc_attr( self::OPTION_NAME . '[slow_reply_timeout_sec]' ); ?>" type="number" id="aban_slow_reply_sec" min="0" max="3600" step="15" style="width:6em;" value="<?php echo (int) ( $o['slow_reply_timeout_sec'] ?? 0 ); ?>" />
							<span class="description"><?php esc_html_e( '۰ یعنی غیرفعال. پس از ارسال هر پیام توسط بازدیدکننده، اگر ظرف این مدت پاسخی از پشتیبان نرسد، پیام متن زیر نشان داده می‌شود (تا وقتی پشتیبان پاسخ دهد یا پیام بعدی بازدیدکننده تایمر را از نو بگیرد).', 'aban-chat' ); ?></span>
							<p>
								<label for="aban_slow_reply_msg"><?php esc_html_e( 'متن پیام', 'aban-chat' ); ?></label><br />
								<textarea name="<?php echo esc_attr( self::OPTION_NAME . '[slow_reply_message]' ); ?>" id="aban_slow_reply_msg" class="large-text" rows="3"><?php echo esc_textarea( (string) ( $o['slow_reply_message'] ?? '' ) ); ?></textarea>
							</p>
						</td>
					</tr>
				</table>
				</div>
				<div class="aban-chat-tab-panel" data-tab="hours" hidden>
					<h2 class="screen-reader-text"><?php esc_html_e( 'ساعت کاری و تعطیلات', 'aban-chat' ); ?></h2>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><?php esc_html_e( 'فعال‌سازی', 'aban-chat' ); ?></th>
							<td>
								<label>
									<input name="<?php echo esc_attr( self::OPTION_NAME . '[business_hours_enabled]' ); ?>" type="checkbox" value="1" <?php checked( 1, (int) ( $o['business_hours_enabled'] ?? 0 ) ); ?> />
									<?php esc_html_e( 'خارج از ساعات کاری یا روز تعطیل، پس از ارسال هر پیام توسط بازدیدکننده، متن دلخواه زیر نشان داده شود.', 'aban-chat' ); ?>
								</label>
								<p class="description"><?php esc_html_e( 'زمان‌ها بر اساس منطقهٔ زمانی وردپرس یا منطقهٔ دلخواه زیر محاسبه می‌شوند. شمارهٔ روز مانند date(\'w\') در PHP است: ۰ یکشنبه، …، ۵ جمعه، ۶ شنبه. پیش‌فرض برنامهٔ هفتگی: فقط جمعه تعطیل (مناسب ایران)؛ در جدول پایین قابل تغییر است.', 'aban-chat' ); ?></p>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="aban_bh_message"><?php esc_html_e( 'پیام به بازدیدکننده', 'aban-chat' ); ?></label></th>
							<td>
								<textarea name="<?php echo esc_attr( self::OPTION_NAME . '[business_hours_message]' ); ?>" id="aban_bh_message" class="large-text" rows="3"><?php echo esc_textarea( (string) ( $o['business_hours_message'] ?? '' ) ); ?></textarea>
								<p class="description"><?php esc_html_e( 'مثلاً: اکنون تعطیل است و اپراتوری فعال نیست؛ در اولین فرصت جواب می‌دهیم.', 'aban-chat' ); ?></p>
							</td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'منطقهٔ زمانی', 'aban-chat' ); ?></th>
							<td>
								<fieldset style="margin:0;padding:0;border:0;">
									<label>
										<input name="<?php echo esc_attr( self::OPTION_NAME . '[business_hours_tz_mode]' ); ?>" type="radio" value="wp" <?php checked( (string) ( $o['business_hours_tz_mode'] ?? 'wp' ), 'wp' ); ?> />
										<?php esc_html_e( 'همان منطقهٔ زمانی سایت وردپرس', 'aban-chat' ); ?>
									</label><br />
									<label>
										<input name="<?php echo esc_attr( self::OPTION_NAME . '[business_hours_tz_mode]' ); ?>" type="radio" value="custom" <?php checked( (string) ( $o['business_hours_tz_mode'] ?? 'wp' ), 'custom' ); ?> />
										<?php esc_html_e( 'IANA دلخواه (مثل Asia/Tehran)', 'aban-chat' ); ?>
									</label>
									<p>
										<label for="aban_bh_tz" class="screen-reader-text"><?php esc_html_e( 'شناسهٔ منطقهٔ دلخواه', 'aban-chat' ); ?></label>
										<input name="<?php echo esc_attr( self::OPTION_NAME . '[business_hours_timezone]' ); ?>" type="text" id="aban_bh_tz" class="regular-text code" placeholder="Asia/Tehran" value="<?php echo esc_attr( (string) ( $o['business_hours_timezone'] ?? '' ) ); ?>" autocomplete="off" />
									</p>
								</fieldset>
								<p class="description"><?php esc_html_e( 'شناسه نامعتبر برای حالت دلخواه نادیده گرفته می‌شود و همان وقت وردپرس استفاده می‌شود.', 'aban-chat' ); ?></p>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="aban_bh_holidays"><?php esc_html_e( 'تاریخ‌های تعطیل', 'aban-chat' ); ?></label></th>
							<td>
								<textarea name="<?php echo esc_attr( self::OPTION_NAME . '[business_hours_holidays_raw]' ); ?>" id="aban_bh_holidays" class="large-text code" rows="6" spellcheck="false" placeholder="2026-03-21&#10;2026-03-22"><?php echo esc_textarea( (string) ( $o['business_hours_holidays_raw'] ?? '' ) ); ?></textarea>
								<p class="description"><?php esc_html_e( 'هر خط یک تاریخ میلادی؛ فرمت YYYY-MM-DD یا YYYY/MM/DD. کل آن روز در آن منطقهٔ زمانی خارج از حضور محسوب می‌شود.', 'aban-chat' ); ?></p>
							</td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'برنامهٔ هفتگی', 'aban-chat' ); ?></th>
							<td>
								<table class="widefat striped aban-bh-schedule" style="max-width:36rem;margin-top:0;">
									<thead>
										<tr>
											<th scope="col"><?php esc_html_e( 'روز', 'aban-chat' ); ?></th>
											<th scope="col"><?php esc_html_e( 'تعطیل', 'aban-chat' ); ?></th>
											<th scope="col"><?php esc_html_e( 'شروع', 'aban-chat' ); ?></th>
											<th scope="col"><?php esc_html_e( 'پایان', 'aban-chat' ); ?></th>
										</tr>
									</thead>
									<tbody>
										<?php
										$bh_day_labels = array(
											__( 'یکشنبه', 'aban-chat' ),
											__( 'دوشنبه', 'aban-chat' ),
											__( 'سه‌شنبه', 'aban-chat' ),
											__( 'چهارشنبه', 'aban-chat' ),
											__( 'پنج‌شنبه', 'aban-chat' ),
											__( 'جمعه', 'aban-chat' ),
											__( 'شنبه', 'aban-chat' ),
										);
										$bh_sched       = Aban_Chat_Admin::normalize_business_hours_schedule( isset( $o['business_hours_schedule'] ) ? $o['business_hours_schedule'] : null );
										for ( $ddi = 0; $ddi < 7; $ddi++ ) {
											$rrow           = isset( $bh_sched[ $ddi ] ) && is_array( $bh_sched[ $ddi ] ) ? $bh_sched[ $ddi ] : array(
												'closed' => false,
												'open'   => '09:00',
												'close'  => '17:00',
											);
											$lbl            = isset( $bh_day_labels[ $ddi ] ) ? $bh_day_labels[ $ddi ] : (string) $ddi;
											$closed_checked = ! empty( $rrow['closed'] );
											$op_val         = esc_attr( (string) ( $rrow['open'] ?? '' ) );
											$cl_val         = esc_attr( (string) ( $rrow['close'] ?? '' ) );
											echo '<tr><th scope="row">' . esc_html( $lbl ) . '</th>';
											echo '<td><label><input type="checkbox" name="' . esc_attr( self::OPTION_NAME . '[business_hours_day][' . $ddi . '][closed]' ) . '" value="1"' . checked( $closed_checked, true, false ) . ' /> ';
											echo esc_html__( 'تعطیل', 'aban-chat' );
											echo '</label></td>';
											echo '<td><label class="screen-reader-text" for="' . esc_attr( 'aban_bh_open_' . $ddi ) . '">' . esc_html( sprintf( /* translators: %s weekday */ __( 'شروع %s', 'aban-chat' ), $lbl ) ) . '</label>';
											echo '<input type="text" id="' . esc_attr( 'aban_bh_open_' . $ddi ) . '" name="' . esc_attr( self::OPTION_NAME . '[business_hours_day][' . $ddi . '][open]' ) . '" class="regular-text" style="max-width:6em;font-family:monospace;" value="' . $op_val . '" pattern="^[0-2]?\\d:[0-5]\\d$" maxlength="8" autocomplete="off" /></td>';
											echo '<td><label class="screen-reader-text" for="' . esc_attr( 'aban_bh_close_' . $ddi ) . '">' . esc_html( sprintf( /* translators: %s weekday */ __( 'پایان %s', 'aban-chat' ), $lbl ) ) . '</label>';
											echo '<input type="text" id="' . esc_attr( 'aban_bh_close_' . $ddi ) . '" name="' . esc_attr( self::OPTION_NAME . '[business_hours_day][' . $ddi . '][close]' ) . '" class="regular-text" style="max-width:6em;font-family:monospace;" value="' . $cl_val . '" pattern="^[0-2]?\\d:[0-5]\\d$" maxlength="8" autocomplete="off" /></td></tr>';
										}
										?>
									</tbody>
								</table>
								<p class="description"><?php esc_html_e( 'ساعت‌ها به صورت ۲۴ساعته (مثل ۹:۰۰ تا ۱۷:۰۰). شیفت شب (پایان قبل یا برابر شروع) به‌صورت خارج از وقت تلقی می‌شود تا از سوء‌برداشت جلوگیری شود.', 'aban-chat' ); ?></p>
							</td>
						</tr>
					</table>
				</div>
				<div class="aban-chat-tab-panel" data-tab="customize" hidden>
					<h2 class="screen-reader-text"><?php esc_html_e( 'قالب، کلاس‌ها و استایل سفارشی', 'aban-chat' ); ?></h2>
					<p class="description" style="max-width:52rem;"><?php esc_html_e( 'پایهٔ رابط ویجیت با JavaScript ساخته می‌شود؛ «قالب سفارشی» اینجا یعنی افزودن کلاس برای هدف‌گیری با CSS خودتان یا تم فرزند. برای HTML جدید باید از قلاب‌ها و فیلترهای وردپرس در قالب یا یک افزونهٔ کوچک استفاده کنید.', 'aban-chat' ); ?></p>
					<details class="aban-chat-doc-box" open>
						<summary><?php esc_html_e( 'راهنمای کلاس‌ها و متغیرهای CSS', 'aban-chat' ); ?></summary>
						<div class="aban-chat-doc-body">
							<p><strong><?php esc_html_e( 'شناسه و ظرف ثابت', 'aban-chat' ); ?></strong></p>
							<ul>
								<li><code>#aban-chat-host</code> — <?php esc_html_e( 'ریشه در DOM (شورتکد یا شناور). برای حاشیهٔ صفر یا محصورکردن کل ویجیت.', 'aban-chat' ); ?></li>
								<li><?php esc_html_e( 'کلاس پایهٔ ظرف:', 'aban-chat' ); ?> <code>aban-chat-host</code>؛ <?php esc_html_e( 'در شورتکد:', 'aban-chat' ); ?> <code>aban-chat-host--shortcode</code>.</li>
							</ul>
							<p><strong><?php esc_html_e( 'زنجیرهٔ اصلی (پس از بارگذاری اسکریپت)', 'aban-chat' ); ?></strong></p>
							<ul>
								<li><code>.aban-chat-root</code> — <?php esc_html_e( 'جهت متن، تم رنگ، الگو و متغیرهای CSS؛ زیرمجموعهٔ مستقیم #aban-chat-host.', 'aban-chat' ); ?></li>
								<li><code>.aban-chat-floating</code> — <?php esc_html_e( 'بستهٔ شناور (لانچر + پنل)؛ جهت مانند aban-pos-bottom-right همین عنصر را هدف می‌گیرد.', 'aban-chat' ); ?></li>
								<li><code>.aban-chat-launcher</code>، <code>.aban-chat-panel</code> <?php esc_html_e( '(نقش دیالوگ)،', 'aban-chat' ); ?> <code>.aban-chat-surface</code>، <code>.aban-chat-header</code>، <code>.aban-chat-messages</code>، <code>.aban-chat-composer</code>.</li>
							</ul>
							<p><strong><?php esc_html_e( 'تم و الگو روی گرهٔ ریشهٔ داخلی', 'aban-chat' ); ?></strong></p>
							<ul>
								<li><code>.aban-chat--theme-light</code> / <code>--theme-dark</code>، <code>.aban-chat--preset-default|minimal|colorful</code>؛ <?php esc_html_e( 'تم ویژه: cream، ocean، midnight.', 'aban-chat' ); ?></li>
							</ul>
							<p><strong><?php esc_html_e( 'متغیرهای CSS روی پوستهٔ اصلی', 'aban-chat' ); ?></strong></p>
							<ul>
								<li><code>--aban-btn</code>، <code>--aban-btn-txt</code>، <code>--aban-panel-w</code>، <code>--aban-panel-h</code>، <code>--aban-z</code>، <code>--aban-bottom</code>، <code>--aban-side</code>، <code>--aban-side-mobile</code>، <code>--aban-radius</code>، <code>--aban-accent</code>.</li>
							</ul>
							<p><strong><?php esc_html_e( 'توسعه‌دهندگان PHP', 'aban-chat' ); ?></strong></p>
							<ul>
								<li><code>aban_chat_widget_custom_css</code> — <?php esc_html_e( 'فیلتر روی متن CSS ذخیره‌شده پیش از افزودن به برگه.', 'aban-chat' ); ?></li>
								<li><code>aban_chat_tpl_extra_classes</code> — <?php esc_html_e( 'فیلتر روی آرایهٔ کلاس‌های ارسالی به اسکریپت (کلیدها: root, launcherWrap, launcher, panel, surface).', 'aban-chat' ); ?></li>
							</ul>
						</div>
					</details>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><?php esc_html_e( 'CSS سفارشی ویجیت', 'aban-chat' ); ?></th>
							<td>
								<label for="aban_custom_css"><?php esc_html_e( 'کد خام بدون تگ', 'aban-chat' ); ?> <code>&lt;style&gt;</code><?php esc_html_e( '؛ بعد از stylesheet اصلی افزونه لود می‌شود.', 'aban-chat' ); ?></label>
								<p class="description"><?php esc_html_e( 'برای ایمن‌سازی، @import از متن حذف می‌شود؛ از تزریق script/expression خودداری کنید.', 'aban-chat' ); ?></p>
								<textarea name="<?php echo esc_attr( self::OPTION_NAME . '[widget_custom_css]' ); ?>" id="aban_custom_css" class="large-text code" rows="14" spellcheck="false"><?php echo esc_textarea( (string) ( $o['widget_custom_css'] ?? '' ) ); ?></textarea>
							</td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'کلاس اضافه روی #aban-chat-host', 'aban-chat' ); ?></th>
							<td>
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[widget_tpl_classes_host]' ); ?>" type="text" id="aban_tpl_host" class="large-text code" value="<?php echo esc_attr( (string) ( $o['widget_tpl_classes_host'] ?? '' ) ); ?>" autocomplete="off" />
								<p class="description"><?php esc_html_e( 'فقط a–z، 0–9، زیرخط و خط‌تیره؛ با فاصله جدا کنید. حداکثر ۲۰ قطعه؛ هر قطعه تا ۶۴ نویسه.', 'aban-chat' ); ?></p>
							</td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'کلاس‌های اضافی جزئیات قالب', 'aban-chat' ); ?></th>
							<td>
								<p><label for="aban_tpl_root"><code>.aban-chat-root</code></label><br />
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[widget_tpl_classes_root]' ); ?>" type="text" id="aban_tpl_root" class="large-text code" value="<?php echo esc_attr( (string) ( $o['widget_tpl_classes_root'] ?? '' ) ); ?>" autocomplete="off" /></p>
								<p><label for="aban_tpl_wrap"><code>.aban-chat-floating</code></label><br />
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[widget_tpl_classes_launcher_wrap]' ); ?>" type="text" id="aban_tpl_wrap" class="large-text code" value="<?php echo esc_attr( (string) ( $o['widget_tpl_classes_launcher_wrap'] ?? '' ) ); ?>" autocomplete="off" /></p>
								<p><label for="aban_tpl_launcher"><code>.aban-chat-launcher</code></label><br />
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[widget_tpl_classes_launcher]' ); ?>" type="text" id="aban_tpl_launcher" class="large-text code" value="<?php echo esc_attr( (string) ( $o['widget_tpl_classes_launcher'] ?? '' ) ); ?>" autocomplete="off" /></p>
								<p><label for="aban_tpl_panel"><code>.aban-chat-panel</code></label><br />
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[widget_tpl_classes_panel]' ); ?>" type="text" id="aban_tpl_panel" class="large-text code" value="<?php echo esc_attr( (string) ( $o['widget_tpl_classes_panel'] ?? '' ) ); ?>" autocomplete="off" /></p>
								<p><label for="aban_tpl_surface"><code>.aban-chat-surface</code></label><br />
								<input name="<?php echo esc_attr( self::OPTION_NAME . '[widget_tpl_classes_surface]' ); ?>" type="text" id="aban_tpl_surface" class="large-text code" value="<?php echo esc_attr( (string) ( $o['widget_tpl_classes_surface'] ?? '' ) ); ?>" autocomplete="off" /></p>
							</td>
						</tr>
					</table>
				</div>
				<?php
				$upd_remote_disp = __( 'نامشخص', 'aban-chat' );
				if ( ! empty( $upd_state['remote_loaded'] ) && isset( $upd_state['remote_version'] ) && (string) $upd_state['remote_version'] !== '' ) {
					$upd_remote_disp = (string) $upd_state['remote_version'];
				}
				$upd_summary_txt = '';
				if ( empty( $upd_state['configured'] ) ) {
					$upd_summary_txt = __( 'منبع به‌روزرسانی (آدرس فایل اصلی + zip آرشیو، یا مانیفست JSON) تنظیم نشده است؛ طبق راهنمای فایل اصلی افزونه یا wp-config آن را ست کنید.', 'aban-chat' );
				} elseif ( empty( $upd_state['remote_loaded'] ) ) {
					$upd_summary_txt = __( 'به منبع وصل نشد یا نسخه‌ای از فایل اصلی/مانیفست خوانده نشد؛ «بررسی مجدد» را بزنید.', 'aban-chat' );
				} elseif ( ! empty( $upd_state['update_available'] ) ) {
					$upd_summary_txt = __( 'نسخهٔ جدیدتری موجود است؛ می‌توانید همین‌جا با «به‌روزرسانی خودکار» از بستهٔ zip نصب کنید (پایان کار صفحه تازه می‌شود).', 'aban-chat' );
				} elseif ( ! empty( $upd_state['newer_than_local'] ) && empty( $upd_state['env_compatible'] ) ) {
					$upd_summary_txt = __( 'نسخهٔ جدید روی مخزن است؛ اما نسخهٔ وردپرس یا PHP سایت به حد لازم نمی‌رسد.', 'aban-chat' );
				} else {
					$upd_summary_txt = __( 'نسخهٔ نصب‌شده با آخرین نسخهٔ تشخیص‌داده‌شده از منبع برابر است (یا از راه‌دور جدیدتر دارید).', 'aban-chat' );
				}
				$upd_install_disabled = empty( $upd_state['update_available'] ) || empty( $upd_state['can_install'] );
				$upd_requires_label     = __( 'نامشخص', 'aban-chat' );
				if ( ! empty( $upd_state['remote_loaded'] ) ) {
					$upd_rw = isset( $upd_state['requires_wp'] ) ? (string) $upd_state['requires_wp'] : '';
					$upd_rp = isset( $upd_state['requires_php'] ) ? (string) $upd_state['requires_php'] : '';
					if ( '' !== $upd_rw || '' !== $upd_rp ) {
						$upd_requires_label = sprintf(
						/* translators: 1: minimum WordPress version, 2: minimum PHP version */
							__( 'وردپرس ≥ %1$s؛ PHP ≥ %2$s', 'aban-chat' ),
							'' !== $upd_rw ? $upd_rw : '—',
							'' !== $upd_rp ? $upd_rp : '—'
						);
					}
				}
				$upd_source_label = __( 'نامشخص', 'aban-chat' );
				if ( empty( $upd_state['configured'] ) ) {
					$upd_source_label = __( 'تنظیم نشده', 'aban-chat' );
				} elseif ( ! empty( $upd_state['configured_raw_zip'] ) ) {
					$upd_source_label = __( 'نگاشت خام aban-chat.php + بستهٔ zip پیش‌فرض', 'aban-chat' );
				} elseif ( ! empty( $upd_state['configured_manifest_only'] ) ) {
					$upd_source_label = __( 'مانیفست JSON', 'aban-chat' );
				} else {
					$upd_source_label = __( 'خام + آرشیو / مانیفست', 'aban-chat' );
				}
				?>
				<div class="aban-chat-tab-panel" data-tab="update" hidden>
					<h2 class="screen-reader-text"><?php esc_html_e( 'به‌روزرسانی افزونه از مخزن', 'aban-chat' ); ?></h2>
					<p class="description" style="max-width:54rem;margin-top:0;"><?php esc_html_e( 'منبع نسخه و بسته، همان رویکرد به‌روزرسانی از راه دور خود وردپرس است (فایل اصلی raw برای خواندن نسخه + آرشیؤ zip برای جایگزینی فایل‌های افزونه). پس از نصب موفق صفحه دوباره بارگذاری می‌شود.', 'aban-chat' ); ?></p>
					<table class="form-table aban-upd-versions" role="presentation">
						<tr>
							<th scope="row"><?php esc_html_e( 'نسخهٔ نصب‌شدهٔ فعلی', 'aban-chat' ); ?></th>
							<td><strong id="aban-upd-current"><?php echo esc_html( (string) ( $upd_state['current_version'] ?? '' ) ); ?></strong></td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'آخرین نسخهٔ منتشرشده (از منبع)', 'aban-chat' ); ?></th>
							<td><strong id="aban-upd-remote"><?php echo esc_html( $upd_remote_disp ); ?></strong></td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'نوع منبع', 'aban-chat' ); ?></th>
							<td id="aban-upd-source"><?php echo esc_html( $upd_source_label ); ?></td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'الزاماتِ اعلام‌شده در بستهٔ راه دور', 'aban-chat' ); ?></th>
							<td id="aban-upd-requires"><?php echo esc_html( $upd_requires_label ); ?></td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'خلاصهٔ وضعیت', 'aban-chat' ); ?></th>
							<td id="aban-upd-summary"><?php echo esc_html( $upd_summary_txt ); ?></td>
						</tr>
					</table>
					<p class="submit" style="padding-top:8px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
						<button type="button" class="button button-secondary" id="aban-upd-refresh"><?php esc_html_e( 'بررسی مجدد از سرور', 'aban-chat' ); ?></button>
						<button type="button" class="button button-primary" id="aban-upd-install"<?php echo $upd_install_disabled ? ' disabled aria-disabled="true"' : ''; ?>><?php esc_html_e( 'به‌روزرسانی خودکار (Ajax)', 'aban-chat' ); ?></button>
						<span class="description" id="aban-upd-inline-status" aria-live="polite" style="flex-basis:100%;"></span>
					</p>
					<p class="notice notice-alt" style="max-width:52rem;"><strong><?php esc_html_e( 'مجوز:', 'aban-chat' ); ?></strong>
						<?php
						if ( ! empty( $upd_state['can_install'] ) ) {
							echo esc_html__( 'شما حق به‌روزرسانی این افزونه از این برگه را دارید.', 'aban-chat' );
						} else {
							echo esc_html__( 'برای دکمهٔ نصب باید علاوه بر دسترسی به این تنظیمات، نقش کاربریٔ شما شامل «به‌روزرسانی افزونه‌ها» هم باشد (در چند‌سایت ممکن است محدود شود).', 'aban-chat' );
						}
						?>
					</p>
					<script type="application/json" id="aban-upd-initial-state"><?php echo wp_json_encode( $upd_state ); ?></script>
				</div>
				<div class="aban-chat-tab-panel" data-tab="debug" hidden>
					<h2 class="screen-reader-text"><?php esc_html_e( 'لاگ و عیب‌یابی ویجیت', 'aban-chat' ); ?></h2>
					<?php
					$dbg_preview = Aban_Chat_Debug::get_entries();
					$n_dbg       = is_array( $dbg_preview ) ? count( $dbg_preview ) : 0;
					$dbg_slice   = $n_dbg > 120 ? array_slice( $dbg_preview, -120 ) : $dbg_preview;
					$dbg_flags   = JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE;
					if ( defined( 'JSON_INVALID_UTF8_SUBSTITUTE' ) ) {
						$dbg_flags |= JSON_INVALID_UTF8_SUBSTITUTE;
					}
					$dbg_json = wp_json_encode( $dbg_slice, $dbg_flags );
					if ( false === $dbg_json ) {
						$dbg_json = wp_json_encode(
							array(
								'error'   => 'wp_json_encode_failed',
								'entries' => $n_dbg,
							),
							JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE
						);
						if ( false === $dbg_json ) {
							$dbg_json = '{}';
						}
					}
					?>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><?php esc_html_e( 'ثبت لاگ از مرورگر بازدیدکننده', 'aban-chat' ); ?></th>
							<td>
								<label>
									<input name="<?php echo esc_attr( self::OPTION_NAME . '[widget_debug_logging]' ); ?>" type="checkbox" value="1" <?php checked( 1, (int) ( $o['widget_debug_logging'] ?? 0 ) ); ?> />
									<?php esc_html_e( 'رویدادها و پیام‌های وب‌سوکت (پس از ماسک کردن توکن‌ها) را در این سایت ذخیره کن.', 'aban-chat' ); ?>
								</label>
								<p class="description"><?php esc_html_e( 'فقط برای عیب‌یابی کوتاه فعال کنید؛ حجم اپشن وردپرس و بار سرور کم است اما باز هم پس از تست غیرفعال کنید.', 'aban-chat' ); ?></p>
								<p class="description"><strong><?php esc_html_e( 'توجه:', 'aban-chat' ); ?></strong>
									<?php esc_html_e( 'نشانگر «در حال تایپ» و پیام «به گفتگو پیوست» فقط با اتصال وب‌سوکت زنده به API کار می‌کنند؛ اگر در ویجیت «غیرزنده» می‌بینید آن را بررسی کنید.', 'aban-chat' ); ?>
								</p>
							</td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'پیش‌نمایش لاگ (آخرین ردیف‌ها)', 'aban-chat' ); ?></th>
							<td>
								<textarea readonly rows="18" cols="60" id="aban_widget_dbg_preview" class="large-text code"><?php echo esc_textarea( $dbg_json ); ?></textarea>
								<p class="description">
									<?php
									echo esc_html(
										sprintf(
										/* translators: 1: number of entries currently stored */
											__( 'در حافظه حداکثر %1$d ردیف نگه‌داری می‌شود؛ الان %2$d ردیف دارید.', 'aban-chat' ),
											Aban_Chat_Debug::MAX_ENTRIES,
											$n_dbg
										)
									);
									?>
								</p>
								<p>
									<a class="button" href="<?php echo esc_url( wp_nonce_url( admin_url( 'admin.php?action=aban_export_widget_debug_log' ), 'aban_export_dbg' ) ); ?>">
										<?php esc_html_e( 'دانلود JSON کامل', 'aban-chat' ); ?>
									</a>
									<a class="button button-link-delete" style="margin-inline-start:8px;" href="<?php echo esc_url( wp_nonce_url( admin_url( 'admin.php?action=aban_clear_widget_debug_log' ), 'aban_clear_dbg' ) ); ?>">
										<?php esc_html_e( 'پاک کردن لاگ', 'aban-chat' ); ?>
									</a>
								</p>
							</td>
						</tr>
					</table>
				</div>
				<div class="aban-chat-settings-submit-wrap">
					<?php submit_button(); ?>
				</div>
			</form>
		</div>
		<?php
	}
}
