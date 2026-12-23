(function ($) {
	'use strict';

	var accountsCache = [];
	var activeJobId = '';

	function resetActiveJob() {
		activeJobId = '';
		$('#aban_v2_obinv_cancel').hide().prop('disabled', false);
		$('#aban_v2_obinv_cancel_hint').hide();
	}

	function s(key) {
		return (window.aban_v2_ob_inv && window.aban_v2_ob_inv.strings && window.aban_v2_ob_inv.strings[key]) || '';
	}

	function prereq() {
		return (window.aban_v2_ob_inv && window.aban_v2_ob_inv.prereq) || {};
	}

	function checklist() {
		if (!window.aban_v2_ob_inv) {
			return {};
		}
		if (!window.aban_v2_ob_inv.checklist) {
			window.aban_v2_ob_inv.checklist = {};
		}
		return window.aban_v2_ob_inv.checklist;
	}

	function setPrereqFromResponse(data) {
		if (!window.aban_v2_ob_inv || !data) {
			return;
		}
		if (data.prereq) {
			window.aban_v2_ob_inv.prereq = data.prereq;
		}
		if (data.checklist) {
			window.aban_v2_ob_inv.checklist = data.checklist;
		}
		refreshChecklistUi();
	}

	function refreshWarehouseRowOnly() {
		var c = checklist();
		var def = parseInt($('#aban_v2_default_warehouse_id').val() || '0', 10);
		var ov = parseInt($('#ob_inv_warehouse_override').val() || '0', 10);
		c.warehouse = ov > 0 || def > 0;
		refreshChecklistUi();
	}

	function refreshChecklistUi() {
		var c = checklist();
		$('#aban_v2_obinv_checklist li[data-key]').each(function () {
			var k = $(this).attr('data-key');
			var ok = !!c[k];
			$(this).toggleClass('is-ok', ok).toggleClass('is-bad', !ok);
		});
	}

	function logLine(t) {
		var $log = $('#aban_v2_obinv_log');
		$log.show().append(document.createTextNode(t + '\n'));
	}

	function toggleEquityRow() {
		var on = $('#ob_inv_auto_balance').is(':checked');
		$('.aban-v2-obinv-equity-row').toggle(on);
	}

	function accountSearchQuery() {
		return ($('#aban_v2_obinv_account_search').val() || '').trim().toLowerCase();
	}

	function filterAccountsList(all, q) {
		var list = all || [];
		if (!q) {
			return list.slice();
		}
		return list.filter(function (a) {
			var lab = (a.label || '').toLowerCase();
			var code = (a.code || '').toLowerCase();
			var name = (a.name || '').toLowerCase();
			var typ = (a.account_type || '').toLowerCase();
			return (
				lab.indexOf(q) !== -1 ||
				code.indexOf(q) !== -1 ||
				name.indexOf(q) !== -1 ||
				typ.indexOf(q) !== -1
			);
		});
	}

	function accountDisplayLabel(a) {
		var base = a.label || '';
		var t = (a.account_type || '').trim();
		if (!t) {
			return base;
		}
		return base + ' — ' + t;
	}

	function ensureSelectedInList(filtered, selectedId, fullList) {
		var sid = parseInt(selectedId || '0', 10);
		if (!sid) {
			return filtered;
		}
		var inF = false;
		for (var i = 0; i < filtered.length; i++) {
			if (filtered[i].id === sid) {
				inF = true;
				break;
			}
		}
		if (inF) {
			return filtered;
		}
		var extra = null;
		(fullList || []).forEach(function (a) {
			if (a.id === sid) {
				extra = a;
			}
		});
		if (!extra) {
			return filtered;
		}
		return [extra].concat(filtered);
	}

	function fillAccountSelects() {
		var invSel = $('#ob_inv_inventory_account_id');
		var eqSel = $('#ob_inv_equity_account_id');
		var invKeep = invSel.val();
		var eqKeep = eqSel.val();
		var $ini = $('#aban-v2-obinv-initial');
		var invInit = parseInt($ini.attr('data-inventory-id') || '0', 10);
		var eqInit = parseInt($ini.attr('data-equity-id') || '0', 10);
		var q = accountSearchQuery();
		var base = filterAccountsList(accountsCache, q);
		var invList = ensureSelectedInList(base, invKeep || String(invInit || ''), accountsCache);
		var eqList = ensureSelectedInList(base, eqKeep || String(eqInit || ''), accountsCache);

		invSel.find('option:not(:first)').remove();
		eqSel.find('option:not(:first)').remove();
		invList.forEach(function (a) {
			invSel.append($('<option></option>').attr('value', a.id).text(accountDisplayLabel(a)));
		});
		eqList.forEach(function (a) {
			eqSel.append($('<option></option>').attr('value', a.id).text(accountDisplayLabel(a)));
		});
		if (invKeep && invKeep !== '0') {
			invSel.val(invKeep);
		} else if (invInit) {
			invSel.val(String(invInit));
		}
		if (eqKeep && eqKeep !== '0') {
			eqSel.val(eqKeep);
		} else if (eqInit) {
			eqSel.val(String(eqInit));
		}
	}

	function loadAccounts(cb) {
		$('#aban_v2_obinv_status').text(s('loadAccounts'));
		$.post(window.aban_v2_ob_inv.ajax_url, {
			action: 'aban_v2_opening_inventory_accounts',
			nonce: window.aban_v2_ob_inv.nonce,
		})
			.done(function (res) {
				if (res && res.success && res.data && res.data.accounts) {
					accountsCache = res.data.accounts;
					setPrereqFromResponse(res.data);
					fillAccountSelects();
					if (res.data.message) {
						logLine(res.data.message);
					}
					if (cb) {
						cb(true);
					}
				} else {
					var msg =
						(res && res.data && res.data.message) || s('accountsError');
					if (cb) {
						cb(false, msg);
					}
				}
			})
			.fail(function () {
				if (cb) {
					cb(false, s('requestFail'));
				}
			});
	}

	function validateBeforeConfirm() {
		var p = prereq();
		if (!p.fiscal_year_id) {
			return s('needFiscalYear');
		}
		if (!p.currency_id) {
			return s('needCurrency');
		}
		var inv = parseInt($('#ob_inv_inventory_account_id').val() || '0', 10);
		if (!inv) {
			return s('needInventoryAccount');
		}
		if ($('#ob_inv_auto_balance').is(':checked')) {
			var eq = parseInt($('#ob_inv_equity_account_id').val() || '0', 10);
			if (!eq) {
				return s('needEquity');
			}
		}
		var wh = parseInt($('#ob_inv_warehouse_override').val() || '0', 10);
		if (wh < 1) {
			var savedWh = $('#aban_v2_default_warehouse_id').val();
			if (!savedWh || savedWh === '0' || savedWh === '') {
				return s('needWarehouse');
			}
		}
		return null;
	}

	function summarizeConfirm() {
		var tax = $('#ob_inv_include_tax').is(':checked') ? s('taxYes') : s('taxNo');
		var post = $('#ob_inv_do_post').is(':checked') ? s('postYes') : s('postNo');
		var bal = $('#ob_inv_auto_balance').is(':checked') ? s('autoBalYes') : s('autoBalNo');
		var basis = $('#ob_inv_cost_basis option:selected').text();
		var lines = [
			s('confirmIntro'),
			'',
			tax,
			basis,
			bal,
			post,
		];
		return lines.join('\n');
	}

	function collectPayload() {
		return {
			include_tax: $('#ob_inv_include_tax').is(':checked') ? 1 : 0,
			cost_basis: $('#ob_inv_cost_basis').val(),
			auto_balance_to_equity: $('#ob_inv_auto_balance').is(':checked') ? 1 : 0,
			do_post: $('#ob_inv_do_post').is(':checked') ? 1 : 0,
			inventory_account_id: parseInt($('#ob_inv_inventory_account_id').val() || '0', 10),
			equity_account_id: parseInt($('#ob_inv_equity_account_id').val() || '0', 10),
			batch_size: parseInt($('#ob_inv_batch_size').val() || '12', 10),
			warehouse_id: parseInt($('#ob_inv_warehouse_override').val() || '0', 10),
		};
	}

	function collectPreviewPayload() {
		return {
			include_tax: $('#ob_inv_include_tax').is(':checked') ? 1 : 0,
			cost_basis: $('#ob_inv_cost_basis').val(),
			batch_size: parseInt($('#ob_inv_batch_size').val() || '12', 10),
			warehouse_id: parseInt($('#ob_inv_warehouse_override').val() || '0', 10),
		};
	}

	function escapeHtml(t) {
		return $('<span/>').text(String(t)).html();
	}

	function renderPreview(data) {
		var $box = $('#aban_v2_obinv_preview_box');
		if (!data) {
			$box.empty().attr('hidden', true);
			return;
		}
		var html = '';
		html += '<p><strong>' + escapeHtml(s('previewTitle')) + '</strong></p>';
		html += '<p class="description">' + escapeHtml(s('previewTotal')) + ': <strong>' + escapeHtml(String(data.total)) + '</strong> — ';
		html += escapeHtml(s('previewBatches')) + ': <strong>' + escapeHtml(String(data.batches_est)) + '</strong>';
		if (data.batch_size) {
			html += ' <span dir="ltr">(batch=' + escapeHtml(String(data.batch_size)) + ')</span>';
		}
		html += '</p>';
		if (data.opening_balance_posted) {
			html += '<div class="notice notice-warning inline"><p>' + escapeHtml(s('previewPostedWarn')) + '</p></div>';
		}
		html += '<table><thead><tr>';
		html += '<th>' + escapeHtml(s('previewColProduct')) + '</th>';
		html += '<th>' + escapeHtml(s('previewColQty')) + '</th>';
		html += '<th>' + escapeHtml(s('previewColCost')) + '</th>';
		html += '<th>' + escapeHtml(s('previewColKind')) + '</th>';
		html += '</tr></thead><tbody>';
		(data.samples || []).forEach(function (row) {
			html += '<tr>';
			html += '<td dir="auto">' + escapeHtml(row.name || '') + ' <code dir="ltr\">#' + escapeHtml(String(row.wc_id)) + '</code></td>';
			html += '<td dir="ltr">' + escapeHtml(String(row.qty)) + '</td>';
			html += '<td dir="ltr">' + escapeHtml(String(row.unit_cost)) + '</td>';
			html += '<td>' + escapeHtml(row.kind || '') + '</td>';
			html += '</tr>';
		});
		html += '</tbody></table>';
		$box.html(html).removeAttr('hidden');
	}

	function updateProgress(cursor, total) {
		var $wrap = $('#aban_v2_obinv_progress_wrap');
		var $p = $('#aban_v2_obinv_progress');
		var $lbl = $('#aban_v2_obinv_progress_label');
		if (cursor == null || total == null || total < 1) {
			$wrap.hide();
			return;
		}
		$wrap.show();
		var pct = Math.min(100, Math.round((cursor / total) * 100));
		$p.attr('max', 100).attr('value', pct);
		$lbl.text(String(cursor) + ' / ' + String(total));
	}

	function hideProgress() {
		$('#aban_v2_obinv_progress_wrap').hide();
		$('#aban_v2_obinv_progress').attr('value', 0);
	}

	function confirmPostIfNeeded() {
		if (!$('#ob_inv_do_post').is(':checked')) {
			return true;
		}
		var phrase = (window.aban_v2_ob_inv && window.aban_v2_ob_inv.post_confirm_phrase)
			? String(window.aban_v2_ob_inv.post_confirm_phrase).trim()
			: '';
		if (!phrase) {
			return window.confirm(s('confirmPostDanger'));
		}
		var typed = window.prompt(s('confirmPostDanger') + '\n\n«' + phrase + '»', '');
		if (typed !== phrase) {
			window.alert(s('confirmPostMismatch'));
			return false;
		}
		return true;
	}

	function runBatches(jobId, onDone) {
		activeJobId = jobId;
		$('#aban_v2_obinv_cancel').show();
		$('#aban_v2_obinv_cancel_hint').show();
		function one() {
			$('#aban_v2_obinv_status').text(s('running'));
			$.post(window.aban_v2_ob_inv.ajax_url, {
				action: 'aban_v2_opening_inventory_batch',
				nonce: window.aban_v2_ob_inv.nonce,
				job_id: jobId,
			})
				.done(function (res) {
					if (!res || !res.success) {
						var msg = (res && res.data && res.data.message) || s('genericFail');
						var det = res && res.data && res.data.detail;
						if (det && det.length) {
							det.forEach(function (r) {
								logLine('#' + r.wc_id + ' — ' + (r.message || '') + (r.ok ? ' ✓' : ' ✗'));
							});
						}
						$('#aban_v2_obinv_status').text(msg);
						$('#aban_v2_obinv_run').prop('disabled', false);
						hideProgress();
						resetActiveJob();
						return;
					}
					var d = res.data || {};
					if (d.cancelled) {
						hideProgress();
						var cmsg = d.message || s('stoppedBetweenBatches');
						logLine(cmsg);
						$('#aban_v2_obinv_status').text(cmsg);
						$('#aban_v2_obinv_run').prop('disabled', false);
						resetActiveJob();
						return;
					}
					if (d.cursor != null && d.total != null) {
						updateProgress(d.cursor, d.total);
						logLine((d.cursor || 0) + ' / ' + (d.total || 0));
					}
					if (d.detail && d.detail.length) {
						d.detail.forEach(function (r) {
							logLine('#' + r.wc_id + ' — ' + (r.message || '') + (r.ok ? ' ✓' : ' ✗'));
						});
					}
					if (d.done) {
						hideProgress();
						finalizeJob(jobId, onDone);
					} else {
						one();
					}
				})
				.fail(function (xhr) {
					var msg = s('requestFail');
					var data = xhr.responseJSON && xhr.responseJSON.data;
					if (data && data.message) {
						msg = data.message;
					}
					if (data && data.detail && data.detail.length) {
						data.detail.forEach(function (r) {
							logLine('#' + r.wc_id + ' — ' + (r.message || ''));
						});
					}
					$('#aban_v2_obinv_status').text(msg);
					$('#aban_v2_obinv_run').prop('disabled', false);
					hideProgress();
					resetActiveJob();
				});
		}
		one();
	}

	function finalizeJob(jobId, onDone) {
		resetActiveJob();
		$('#aban_v2_obinv_status').text(s('finalizing'));
		$.post(window.aban_v2_ob_inv.ajax_url, {
			action: 'aban_v2_opening_inventory_finalize',
			nonce: window.aban_v2_ob_inv.nonce,
			job_id: jobId,
		})
			.done(function (res) {
				if (!res || !res.success) {
					var msg = (res && res.data && res.data.message) || s('genericFail');
					$('#aban_v2_obinv_status').text(msg);
					$('#aban_v2_obinv_run').prop('disabled', false);
					return;
				}
				$('#aban_v2_obinv_status').text(res.data && res.data.message ? res.data.message : s('done'));
				if (onDone) {
					onDone();
				}
			})
			.fail(function (xhr) {
				var msg = s('requestFail');
				if (xhr.responseJSON && xhr.responseJSON.data && xhr.responseJSON.data.message) {
					msg = xhr.responseJSON.data.message;
				}
				$('#aban_v2_obinv_status').text(msg);
				$('#aban_v2_obinv_run').prop('disabled', false);
			});
	}

	$(function () {
		if (!window.aban_v2_ob_inv) {
			return;
		}
		if (window.aban_v2_ob_inv.completed) {
			return;
		}

		refreshChecklistUi();
		refreshWarehouseRowOnly();

		$('#ob_inv_auto_balance').on('change', toggleEquityRow);
		toggleEquityRow();

		$('#aban_v2_default_warehouse_id').on('change', refreshWarehouseRowOnly);
		$('#ob_inv_warehouse_override').on('input change', refreshWarehouseRowOnly);

		$('#aban_v2_obinv_load_accounts').on('click', function () {
			loadAccounts(function (ok, err) {
				$('#aban_v2_obinv_status').text(ok ? '' : err || s('accountsError'));
			});
		});

		$('#aban_v2_obinv_preview').on('click', function () {
			var $btn = $(this);
			$btn.prop('disabled', true);
			$('#aban_v2_obinv_status').text(s('previewLoading'));
			$.post(
				window.aban_v2_ob_inv.ajax_url,
				$.extend(
					{ action: 'aban_v2_opening_inventory_preview', nonce: window.aban_v2_ob_inv.nonce },
					collectPreviewPayload()
				)
			)
				.done(function (res) {
					$btn.prop('disabled', false);
					if (!res || !res.success || !res.data) {
						var msg = (res && res.data && res.data.message) || s('genericFail');
						$('#aban_v2_obinv_status').text(msg);
						return;
					}
					setPrereqFromResponse(res.data);
					renderPreview(res.data);
					$('#aban_v2_obinv_status').text('');
				})
				.fail(function (xhr) {
					$btn.prop('disabled', false);
					var msg = s('requestFail');
					if (xhr.responseJSON && xhr.responseJSON.data && xhr.responseJSON.data.message) {
						msg = xhr.responseJSON.data.message;
					}
					$('#aban_v2_obinv_status').text(msg);
				});
		});

		$('#aban_v2_obinv_account_search').on('input', function () {
			if (accountsCache.length) {
				fillAccountSelects();
			}
		});

		$('#aban_v2_obinv_copy_log').on('click', function () {
			var el = document.getElementById('aban_v2_obinv_log');
			if (!el || !el.textContent || !el.textContent.trim()) {
				window.alert(s('copyLogEmpty'));
				return;
			}
			if (navigator.clipboard && navigator.clipboard.writeText) {
				navigator.clipboard.writeText(el.textContent).then(function () {
					window.alert(s('copyLogDone'));
				}, function () {
					window.alert(s('genericFail'));
				});
			} else {
				var ta = document.createElement('textarea');
				ta.value = el.textContent;
				document.body.appendChild(ta);
				ta.select();
				try {
					document.execCommand('copy');
					window.alert(s('copyLogDone'));
				} catch (e) {
					window.alert(s('genericFail'));
				}
				document.body.removeChild(ta);
			}
		});

		$('.aban-v2-settings-tabs').on('click', 'a[data-tab="opening_inv"]', function () {
			loadAccounts(function () {
				$('#aban_v2_obinv_status').text('');
			});
		});

		$('#aban_v2_obinv_run').on('click', function () {
			var err = validateBeforeConfirm();
			if (err) {
				window.alert(err);
				return;
			}
			if (!confirmPostIfNeeded()) {
				return;
			}
			if (!window.confirm(s('confirmTitle') + '\n\n' + summarizeConfirm())) {
				return;
			}
			resetActiveJob();
			$('#aban_v2_obinv_log').empty().hide();
			$('#aban_v2_obinv_preview_box').empty().attr('hidden', true);
			hideProgress();
			$('#aban_v2_obinv_run').prop('disabled', true);
			var payload = collectPayload();
			$.post(window.aban_v2_ob_inv.ajax_url, $.extend({ action: 'aban_v2_opening_inventory_prepare', nonce: window.aban_v2_ob_inv.nonce }, payload))
				.done(function (res) {
					if (!res || !res.success || !res.data || !res.data.job_id) {
						var msg = (res && res.data && res.data.message) || s('genericFail');
						$('#aban_v2_obinv_status').text(msg);
						$('#aban_v2_obinv_run').prop('disabled', false);
						resetActiveJob();
						return;
					}
					var d = res.data;
					var pre = 'job: ' + d.job_id + ', total: ' + d.total;
					if (d.resumed) {
						pre += ' (' + s('resumedHint') + ')';
					}
					logLine(pre);
					if (d.total != null) {
						updateProgress(d.cursor != null ? d.cursor : 0, d.total);
					}
					if (d.needs_finalize) {
						if (d.message) {
							$('#aban_v2_obinv_status').text(d.message);
						}
						hideProgress();
						finalizeJob(d.job_id, function () {
							window.location.reload();
						});
						return;
					}
					runBatches(d.job_id, function () {
						window.location.reload();
					});
				})
				.fail(function (xhr) {
					var msg = s('requestFail');
					if (xhr.responseJSON && xhr.responseJSON.data && xhr.responseJSON.data.message) {
						msg = xhr.responseJSON.data.message;
					}
					$('#aban_v2_obinv_status').text(msg);
					$('#aban_v2_obinv_run').prop('disabled', false);
					resetActiveJob();
				});
		});

		$('#aban_v2_obinv_cancel').on('click', function () {
			if (!activeJobId) {
				return;
			}
			var $btn = $(this);
			$btn.prop('disabled', true);
			$.post(window.aban_v2_ob_inv.ajax_url, {
				action: 'aban_v2_opening_inventory_cancel',
				nonce: window.aban_v2_ob_inv.nonce,
				job_id: activeJobId,
			})
				.done(function (res) {
					$btn.prop('disabled', false);
					if (res && res.success) {
						var m = (res.data && res.data.message) || s('cancelRequestSent');
						logLine(m);
						$('#aban_v2_obinv_status').text(s('cancelRequestSent'));
					} else {
						var err = (res && res.data && res.data.message) || s('cancelRunFail');
						window.alert(err);
					}
				})
				.fail(function (xhr) {
					$btn.prop('disabled', false);
					var err = s('cancelRunFail');
					if (xhr.responseJSON && xhr.responseJSON.data && xhr.responseJSON.data.message) {
						err = xhr.responseJSON.data.message;
					}
					window.alert(err);
				});
		});
	});
})(jQuery);
