/**
 * Admin JavaScript for Aban V2
 *
 * @since      2.0.0
 * @package    Aban_V2
 */

(function($) {
	'use strict';

	/**
	 * Main Aban V2 Admin object
	 */
	var AbanV2Admin = {

		summaryRequest: null,

		/**
		 * Initialize
		 */
		init: function() {
			this.bindEvents();
			this.bindChangeBusinessWarning();
			this.bindDisconnect();
			this.initTooltips();
			this.bootstrapConnectionPanels();
		},

		/**
		 * Bind events
		 */
		bindEvents: function() {
			// Test connection
			$(document).on('click', '.aban-v2-test-connection', this.testConnection);

			$(document).on('click', '#aban-v2-bridge-generate-token', this.bridgeGenerateToken);

			$(document).on('click', '#aban-v2-mp-refresh-license', this.refreshMarketplaceLicense);
			$(document).on('click', '#aban-v2-mp-dismiss-banner', this.dismissMarketplaceBanner);
		},

		refreshMarketplaceLicense: function(e) {
			e.preventDefault();
			if (typeof aban_v2_ajax === 'undefined') {
				return;
			}
			var st = aban_v2_ajax.strings || {};
			var $btn = $(this);
			if (!$btn.data('orig-label')) {
				$btn.data('orig-label', $btn.text());
			}
			$btn.prop('disabled', true).text(st.mp_checking || '…');
			$.post(aban_v2_ajax.ajax_url, {
				action: 'aban_v2_marketplace_license_refresh',
				nonce: aban_v2_ajax.nonce
			})
				.done(function(res) {
					if (res && res.success && res.data && res.data.active) {
						window.alert(st.mp_active || '');
						window.location.reload();
						return;
					}
					var msg = (res && res.data && res.data.status && res.data.status.error)
						? res.data.status.error
						: (st.mp_inactive || '');
					window.alert(msg);
					$btn.prop('disabled', false).text($btn.data('orig-label'));
				})
				.fail(function() {
					window.alert(st.error || '');
					$btn.prop('disabled', false).text($btn.data('orig-label'));
				});
		},

		dismissMarketplaceBanner: function(e) {
			e.preventDefault();
			if (typeof aban_v2_ajax === 'undefined') {
				return;
			}
			var st = aban_v2_ajax.strings || {};
			$.post(aban_v2_ajax.ajax_url, {
				action: 'aban_v2_marketplace_banner_dismiss',
				nonce: aban_v2_ajax.nonce
			})
				.done(function(res) {
					if (res && res.success) {
						$('.aban-v2-mp-banner').slideUp(200, function() {
							$(this).remove();
						});
					} else {
						window.alert(st.error || '');
					}
				})
				.fail(function() {
					window.alert(st.error || '');
				});
		},

		bootstrapConnectionPanels: function() {
			var $settings = $('#aban-v2-settings-connection-live');
			var $dash = $('#aban-v2-dashboard-connection-extra');

			function fill($container) {
				if (!$container || !$container.length) {
					return;
				}
				var st = aban_v2_ajax.strings || {};
				$container.attr('aria-busy', 'true');
				AbanV2Admin.requestConnectionSummary(function(response) {
					$container.removeAttr('aria-busy');
					if (response.success) {
						$container.html(AbanV2Admin.buildSnapshotMarkup(response));
					} else {
						$container.html(
							'<p class="aban-v2-muted">' + AbanV2Admin.escapeHtml(st.connection_detail_failed) + '</p>' +
								'<p class="description">' + AbanV2Admin.escapeHtml(response.message || '') + '</p>'
						);
					}
				});
			}

			fill($settings);
			fill($dash);
		},

		requestConnectionSummary: function(doneCb) {
			if (typeof aban_v2_ajax === 'undefined') {
				return;
			}
			if (this.summaryRequest && this.summaryRequest.abort) {
				try {
					this.summaryRequest.abort();
				} catch (e) { /* noop */ }
			}
			this.summaryRequest = $.ajax({
				url: aban_v2_ajax.ajax_url,
				type: 'POST',
				data: {
					action: 'aban_v2_connection_summary',
					nonce: aban_v2_ajax.nonce
				},
				success: function(response) {
					if (typeof doneCb === 'function') {
						doneCb(response || {});
					}
				},
				error: function() {
					if (typeof doneCb === 'function') {
						var st = (aban_v2_ajax && aban_v2_ajax.strings) ? aban_v2_ajax.strings : {};
						doneCb({
							success: false,
							message: st.connection_detail_failed || ''
						});
					}
				}
			});
		},

		escapeHtml: function(value) {
			if (value == null || value === '') {
				return '';
			}
			return $('<span/>').text(String(value)).html();
		},

		buildSnapshotMarkup: function(payload) {
			var st = (aban_v2_ajax && aban_v2_ajax.strings) ? aban_v2_ajax.strings : {};
			if (!payload || !payload.connection) {
				return '<p class="aban-v2-muted">' + this.escapeHtml(st.connection_detail_failed) + '</p>';
			}
			var conn = payload.connection || {};
			var rows = [];

			function row(label, value) {
				if (value == null || value === '') {
					return '';
				}
				return '<tr><th scope="row">' + AbanV2Admin.escapeHtml(label) +
					'</th><td>' + AbanV2Admin.escapeHtml(value) + '</td></tr>';
			}

			var bid = parseInt(conn.stored_business_id, 10);
			if (!bid) {
				return '<p class="aban-v2-muted">' +
					AbanV2Admin.escapeHtml(st.connection_detail_failed) + '</p>';
			}

			rows.push(row(st.lbl_business_id, String(bid)));

			var b = conn.business;
			if (b && b.name) {
				rows.push(row(st.lbl_linked_business, b.name));
			}
			if (b && b.business_type) {
				rows.push(row(st.lbl_type, b.business_type));
			}
			if (b && b.business_field) {
				rows.push(row(st.lbl_field, b.business_field));
			}
			if (b && (b.role || typeof b.is_owner !== 'undefined')) {
				var rolePart = '';
				if (b.role) {
					rolePart += String(b.role);
				}
				if (b.is_owner && st.lbl_owner_suffix) {
					rolePart += (rolePart ? ' — ' : '') + String(st.lbl_owner_suffix);
				}
				if (rolePart.trim()) {
					rows.push(row(st.lbl_your_role, rolePart.trim()));
				}
			}
			if (conn.owner_display) {
				rows.push(row(st.lbl_owner, conn.owner_display));
			}

			var fy = conn.fiscal_year;
			if (fy && fy.title) {
				var fyLineParts = [];
				fyLineParts.push(String(fy.title));
				if (fy.id) {
					fyLineParts.push('#' + String(fy.id));
				}
				var fyLine = fyLineParts.join(' ');
				if (fy.start_date || fy.end_date) {
					var start = fy.start_date != null ? String(fy.start_date) : '';
					var end = fy.end_date != null ? String(fy.end_date) : '';
					fyLine += ' — ' + start + ' ‒ ' + end;
				}
				rows.push(row(st.lbl_fiscal_current, fyLine.trim()));
			}

			var user = payload.user || {};
			var who = '';
			var fn = (user.first_name || '').trim();
			var ln = (user.last_name || '').trim();
			if (fn || ln) {
				who = (fn + ' ' + ln).trim();
			}
			if (!who && user.email) {
				who = user.email;
			} else if (!who && user.mobile) {
				who = user.mobile;
			}
			if (who || user.id) {
				var uline = who;
				if (user.id) {
					uline += (uline ? ' — ID ' : '') + String(user.id);
				}
				rows.push(row(st.lbl_api_key_owner, uline));
			}

			var notices = '';
			if (conn.business_note) {
				notices += '<p class="aban-v2-muted aban-v2-connection-note">' +
					this.escapeHtml(conn.business_note) + '</p>';
			}
			if (conn.fiscal_year_note) {
				notices += '<p class="aban-v2-muted aban-v2-connection-note">' +
					this.escapeHtml(conn.fiscal_year_note) + '</p>';
			}

			var body = notices + '<table class="aban-v2-connection-detail-table widefat striped"><tbody>' +
				rows.join('') + '</tbody></table>';
			return body;
		},

		bindChangeBusinessWarning: function() {
			$(document).on('click', '.aban-v2-change-connection-trigger', function(e) {
				var dest = $(this).attr('href');
				if (!dest) {
					return;
				}
				e.preventDefault();
				AbanV2Admin.openConnectionActionDialog({
					mode: 'change',
					destUrl: dest
				});
			});
		},

		bindDisconnect: function() {
			$(document).on('click', '.aban-v2-disconnect-trigger', function(e) {
				e.preventDefault();
				AbanV2Admin.openConnectionActionDialog({
					mode: 'disconnect'
				});
			});
		},

		/**
		 * @param {{mode:string, destUrl?:string}} opts
		 */
		openConnectionActionDialog: function(opts) {
			var st = (aban_v2_ajax && aban_v2_ajax.strings) ? aban_v2_ajax.strings : {};
			var mode = opts && opts.mode === 'change' ? 'change' : 'disconnect';
			var title = mode === 'change' ? (st.warn_change_business_title || '') : (st.warn_disconnect_title || '');
			var body = mode === 'change' ? (st.warn_change_business_body || '') : (st.warn_disconnect_body || '');
			var okLabel = mode === 'change' ? (st.warn_change_business_ok || '') : (st.warn_disconnect_ok || '');
			var cancelLabel = mode === 'change' ? (st.warn_change_business_cancel || '') : (st.warn_disconnect_cancel || '');

			var html = ''
				+ '<div class="aban-v2-warn-overlay" role="presentation">'
				+ '<div class="aban-v2-warn-dialog" role="dialog" aria-labelledby="aban-v2-warn-title">'
				+ '<div class="aban-v2-warn-dialog__header"><h3 id="aban-v2-warn-title">'
				+ this.escapeHtml(title)
				+ '</h3></div>'
				+ '<div class="aban-v2-warn-dialog__body"><p>'
				+ this.escapeHtml(body)
				+ '</p>'
				+ '<p class="aban-v2-warn-status aban-v2-muted" hidden></p>'
				+ '</div>'
				+ '<div class="aban-v2-warn-dialog__footer">'
				+ '<button type="button" class="button button-primary aban-v2-warn-ok">' + this.escapeHtml(okLabel) + '</button> '
				+ '<button type="button" class="button aban-v2-warn-cancel">' + this.escapeHtml(cancelLabel) + '</button>'
				+ '</div></div></div>';

			var $ovl = $(html);
			$('body').append($ovl);
			var busy = false;

			function teardown() {
				if (busy) {
					return;
				}
				$ovl.remove();
				$(document).off('keydown.abanv2warn');
			}

			function setBusy(on) {
				busy = !!on;
				$ovl.find('.aban-v2-warn-ok, .aban-v2-warn-cancel').prop('disabled', busy);
				var $status = $ovl.find('.aban-v2-warn-status');
				if (busy) {
					$status.text(st.disconnecting || '…').prop('hidden', false);
				} else {
					$status.prop('hidden', true).text('');
				}
			}

			function runDisconnect() {
				if (typeof aban_v2_ajax === 'undefined') {
					return;
				}
				setBusy(true);
				$.post(aban_v2_ajax.ajax_url, {
					action: 'aban_v2_disconnect',
					nonce: aban_v2_ajax.nonce,
					redirect_to_setup: mode === 'change' ? 1 : 0
				})
					.done(function(resp) {
						if (resp && resp.success && resp.redirect) {
							window.location.href = resp.redirect;
							return;
						}
						setBusy(false);
						var msg = (resp && resp.message) ? resp.message : (st.disconnect_failed || '');
						$ovl.find('.aban-v2-warn-status').text(msg).prop('hidden', false);
					})
					.fail(function() {
						setBusy(false);
						$ovl.find('.aban-v2-warn-status').text(st.disconnect_failed || '').prop('hidden', false);
					});
			}

			$ovl.on('click', function(ev) {
				if (ev.target === $ovl[0]) {
					teardown();
				}
			});

			$ovl.find('.aban-v2-warn-cancel').on('click', function() {
				teardown();
			});

			$ovl.find('.aban-v2-warn-ok').on('click', function() {
				runDisconnect();
			});

			$(document).on('keydown.abanv2warn', function(ev) {
				if (ev.keyCode === 27) {
					ev.preventDefault();
					teardown();
				}
			});

			setTimeout(function() {
				$ovl.find('.aban-v2-warn-cancel').trigger('focus');
			}, 30);
		},

		openChangeBusinessDialog: function(destUrl) {
			this.openConnectionActionDialog({
				mode: 'change',
				destUrl: destUrl
			});
		},

		bridgeGenerateToken: function(e) {
			if (e) {
				e.preventDefault();
			}
			if (typeof aban_v2_ajax === 'undefined') {
				return;
			}
			var $btn = $('#aban-v2-bridge-generate-token');
			var $out = $('#aban-v2-bridge-token-inline');
			$btn.prop('disabled', true);
			$out.text('…');
			$.ajax({
				url: aban_v2_ajax.ajax_url,
				type: 'POST',
				data: {
					action: 'aban_v2_bridge_generate_token',
					nonce: aban_v2_ajax.nonce
				},
				success: function(response) {
					var token = (response && response.data && response.data.token) ? response.data.token : '';
					if (response && response.success && token) {
						$out.html('<strong style="color:#1d2327;">' + AbanV2Admin.escapeHtml(token) + '</strong>');
					} else {
						var m = (response && response.data && response.data.message) ? response.data.message : '';
						if (!m && response && response.message) {
							m = response.message;
						}
						$out.text(m || 'Error');
					}
				},
				error: function() {
					$out.text('Request failed');
				},
				complete: function() {
					$btn.prop('disabled', false);
				}
			});
		},

		/**
		 * Test API connection
		 */
		testConnection: function(e) {
			if (e) {
				e.preventDefault();
			}

			var $btn = $(this);
			var resultSel = ($btn.attr('data-aban-connection-result') || '#connection-result').trim();
			var extraSel = ($btn.attr('data-aban-connection-extra') || '#aban-v2-dashboard-connection-extra').trim();
			var $result = $(resultSel);
			var extra = $(extraSel);
			var originalText = $btn.data('abanOriginalLabel');
			if (typeof originalText !== 'string' || originalText === '') {
				originalText = $btn.text().trim();
				$btn.data('abanOriginalLabel', originalText);
			}
			var st = (aban_v2_ajax && aban_v2_ajax.strings) ? aban_v2_ajax.strings : {};
			var testingText = st.testing_connection || '';

			$btn.prop('disabled', true).text(testingText || originalText || '…');
			$result.html('');

			if (extra.length && st.loading_connection_detail) {
				extra.html('<p class="aban-v2-muted">' + AbanV2Admin.escapeHtml(st.loading_connection_detail) + '</p>');
			}

			$.ajax({
				url: aban_v2_ajax.ajax_url,
				type: 'POST',
				data: {
					action: 'aban_v2_test_connection',
					nonce: aban_v2_ajax.nonce
				},
				success: function(response) {
					if (extra.length) {
						if (response.success) {
							extra.html(AbanV2Admin.buildSnapshotMarkup(response));
						} else if (response.connection) {
							extra.empty();
						}
					}
					var noticeCls = response.success ? 'notice-success' : 'notice-error';
					var msg = AbanV2Admin.escapeHtml(response.message || (st.error || ''));
					$result.html('<div class="notice ' + noticeCls + '"><p>' + msg + '</p></div>');
				},
				error: function(xhr, status, error) {
					if (extra.length) {
						extra.empty();
					}
					$result.html('<div class="notice notice-error"><p>'
						+ AbanV2Admin.escapeHtml((st.error || '') + ': ' + (error || status))
						+ '</p></div>');
				},
				complete: function() {
					$btn.prop('disabled', false).text(originalText);
				}
			});
		},

		/**
		 * Initialize tooltips
		 */
		initTooltips: function() {
			$('.aban-tooltip').hover(
				function() {
					$(this).attr('title', '');
				},
				function() {
				}
			);
		},

		showLoading: function($element) {
			$element.html('<div class="aban-v2-loading">در حال بارگذاری</div>');
		},

		showSuccess: function($element, message) {
			$element.html('<div class="notice notice-success"><p>' + message + '</p></div>');
		},

		showError: function($element, message) {
			$element.html('<div class="notice notice-error"><p>' + message + '</p></div>');
		},

		toPersianNumber: function(num) {
			var persianDigits = '۰۱۲۳۴۵۶۷۸۹';
			return num.toString().replace(/\d/g, function(x) {
				return persianDigits[parseInt(x)];
			});
		}
	};

	$(document).ready(function() {
		AbanV2Admin.init();

		var $tabWrap = $('.aban-v2-settings-tabs');
		if ($tabWrap.length) {
			var $tabs = $tabWrap.find('.nav-tab');
			var $panels = $('.aban-v2-tab-panel');
			function activateTab(id) {
				$tabs.removeClass('nav-tab-active').attr('aria-selected', 'false');
				$tabs.filter('[data-tab="' + id + '"]').addClass('nav-tab-active').attr('aria-selected', 'true');
				$panels.attr('hidden', true);
				$panels.filter('[data-tab="' + id + '"]').removeAttr('hidden');
				var $saveWrap = $('#aban-v2-settings-save-wrap');
				if ($saveWrap.length) {
					if (id === 'system') {
						$saveWrap.attr('hidden', true);
					} else {
						$saveWrap.removeAttr('hidden');
					}
				}
				if (window.history && window.history.replaceState) {
					window.history.replaceState(null, '', '#aban-v2-tab-' + id);
				}
			}
			$tabWrap.on('click', '.nav-tab', function(ev) {
				ev.preventDefault();
				var id = $(this).data('tab');
				if (id) {
					activateTab(id);
				}
			});
			var m = /^#aban-v2-tab-(.+)$/.exec(window.location.hash || '');
			if (m && m[1] && $panels.filter('[data-tab="' + m[1] + '"]').length) {
				activateTab(m[1]);
			}
		}

		var $finalizeRow = $('.aban-v2-proforma-finalize-settings');
		if ($finalizeRow.length) {
			function abanV2ToggleProformaFinalize() {
				var proformaSelected = $('input[name="invoice_doc_mode"][value="proforma"]').is(':checked');
				$finalizeRow.css('display', proformaSelected ? '' : 'none');
			}
			$(document).on('change', 'input[name="invoice_doc_mode"]', abanV2ToggleProformaFinalize);
			abanV2ToggleProformaFinalize();
		}

		var $productSyncPreset = $('#aban_v2_product_sync_preset');
		if ($productSyncPreset.length) {
			function abanV2ToggleProductSyncFields() {
				var preset = $productSyncPreset.val() || 'accounting';
				var $advanced = $('.aban-v2-product-sync-advanced-only');
				var $fieldRows = $('.aban-v2-product-sync-field-rows .aban-v2-product-sync-field-row');

				$advanced.toggle(preset === 'advanced');
				$fieldRows.toggle(preset !== 'import_only');
			}

			$productSyncPreset.on('change', abanV2ToggleProductSyncFields);
			abanV2ToggleProductSyncFields();
		}
	});

	window.AbanV2Admin = AbanV2Admin;

})(jQuery);
