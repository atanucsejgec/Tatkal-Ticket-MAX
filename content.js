// ============================================================
// IRCTC Tatkal Booking Assistant - Content Script
// IMPORTANT: This script ONLY fills form fields.
// It does NOT click any button, submit any form,
// or navigate any page automatically.
// All final actions must be done manually by the user.
// ============================================================

(function () {
  'use strict';

  logger('log', 'Content script loaded on: ' + window.location.href);

  // ==========================================================
  // SECTION 1: UTILITY HELPERS
  // ==========================================================

  /**
   * Safe logger
   */
  function logger(level, message, data) {
    try {
      var prefix = '[Tatkal Assistant]';
      if (data !== undefined) {
        console[level](prefix + ' ' + message, data);
      } else {
        console[level](prefix + ' ' + message);
      }
    } catch (e) { /* silent */ }
  }

  /**
   * Delay helper
   * @param {number} ms
   * @returns {Promise<void>}
   */
  function delay(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  /**
   * Find first matching element from a list of selectors
   * @param {string[]} selectors
   * @returns {Element|null}
   */
  function findElement(selectors) {
    for (var i = 0; i < selectors.length; i++) {
      try {
        var el = document.querySelector(selectors[i]);
        if (el) return el;
      } catch (e) { /* invalid selector, skip */ }
    }
    return null;
  }

  /**
   * Find all matching elements from one selector
   * @param {string} selector
   * @returns {NodeList}
   */
  function findAllElements(selector) {
    try {
      return document.querySelectorAll(selector);
    } catch (e) {
      return [];
    }
  }

  /**
   * CORE FILL FUNCTION
   * Simulates real user typing so Angular/React detects the change.
   * Does NOT submit or click — only sets the value.
   * @param {Element} element
   * @param {string} value
   * @returns {boolean}
   */
  function fillField(element, value) {
    if (!element) {
      logger('warn', 'fillField: element is null');
      return false;
    }
    if (value === undefined || value === null || value === '') {
      logger('warn', 'fillField: value is empty — skipping');
      return false;
    }

    try {
      // Focus the element first
      element.focus();

      // Use native setter to bypass React/Angular value tracking
      var nativeInputSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype, 'value'
      );
      var nativeSelectSetter = Object.getOwnPropertyDescriptor(
        window.HTMLSelectElement.prototype, 'value'
      );

      if (element.tagName === 'SELECT') {
        if (nativeSelectSetter && nativeSelectSetter.set) {
          nativeSelectSetter.set.call(element, value);
        } else {
          element.value = value;
        }
      } else {
        if (nativeInputSetter && nativeInputSetter.set) {
          nativeInputSetter.set.call(element, value);
        } else {
          element.value = value;
        }
      }

      // Fire all necessary events so the framework detects the change
      element.dispatchEvent(new Event('focus',  { bubbles: true }));
      element.dispatchEvent(new Event('input',  { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      element.dispatchEvent(new Event('blur',   { bubbles: true }));
      element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));
      element.dispatchEvent(new KeyboardEvent('keyup',   { bubbles: true }));

      // Mark field as filled with green border (visual feedback only)
      markFieldAsFilled(element);

      logger('log', 'Filled field: ' + (element.id || element.name || element.className));
      return true;

    } catch (e) {
      logger('error', 'fillField error: ' + e.message);
      return false;
    }
  }

  /**
   * Adds a green border to visually confirm a field was filled.
   * User can still edit the value manually.
   * @param {Element} element
   */
  function markFieldAsFilled(element) {
    element.style.border     = '2px solid #27ae60';
    element.style.background = '#f0fff4';
  }

  /**
   * Waits for an element to appear in the DOM (for dynamic pages).
   * @param {string[]} selectors
   * @param {number} timeout - ms
   * @returns {Promise<Element>}
   */
  function waitForElement(selectors, timeout) {
    timeout = timeout || 8000;

    return new Promise(function (resolve, reject) {
      // Check immediately first
      var el = findElement(selectors);
      if (el) {
        resolve(el);
        return;
      }

      var observer = new MutationObserver(function () {
        var found = findElement(selectors);
        if (found) {
          observer.disconnect();
          resolve(found);
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree:   true
      });

      setTimeout(function () {
        observer.disconnect();
        reject(new Error('Timeout waiting for: ' + selectors.join(', ')));
      }, timeout);
    });
  }

  // ==========================================================
  // SECTION 2: FIELD FILLERS
  // (Only fills — never clicks, never submits)
  // ==========================================================

  /**
   * Fill the station autocomplete input field ONLY.
   * The user must manually select from the dropdown suggestion.
   * We type the value and show a tooltip telling user to select.
   * @param {string[]} inputSelectors
   * @param {string} stationName
   * @returns {Promise<boolean>}
   */
  function fillStationField(inputSelectors, stationName) {
    return new Promise(function (resolve) {
      if (!stationName) {
        resolve(false);
        return;
      }

      var input = findElement(inputSelectors);
      if (!input) {
        logger('warn', 'Station input not found');
        resolve(false);
        return;
      }

      // Type the station name into the field
      fillField(input, stationName);

      // Show a helper tooltip — user must manually pick from dropdown
      showHelperTooltip(
        input,
        '👆 Please select "' + stationName + '" from the dropdown list'
      );

      logger('log', 'Station field filled: ' + stationName + ' — user must select from dropdown');
      resolve(true);
    });
  }

  /**
   * Fill the journey date field.
   * @param {string} dateValue - YYYY-MM-DD format
   * @returns {boolean}
   */
  function fillDateField(dateValue) {
    if (!dateValue) return false;

    var dateInput = findElement([
      '#jDate input',
      'input[formcontrolname="journeyDate"]',
      'input[placeholder*="Date"]',
      '#journeyDate input',
      'p-calendar input',
      'input[type="date"]'
    ]);

    if (!dateInput) {
      logger('warn', 'Date input not found');
      return false;
    }

    // Convert YYYY-MM-DD to DD/MM/YYYY for IRCTC format
    var parts  = dateValue.split('-');
    var day    = parts[2] || '';
    var month  = parts[1] || '';
    var year   = parts[0] || '';
    var formatted = day + '/' + month + '/' + year;

    var filled = fillField(dateInput, formatted);

    if (filled) {
      showHelperTooltip(dateInput, '📅 Verify date: ' + formatted);
    }

    return filled;
  }

  /**
   * Fill journey class dropdown.
   * @param {string} classValue - e.g. '2A', '3A', 'SL'
   * @returns {boolean}
   */
  function fillClassDropdown(classValue) {
    if (!classValue) return false;

    var classSelect = findElement([
      'select[formcontrolname="journeyClass"]',
      '#journeyClass select',
      'select.journey-class',
      '#class select'
    ]);

    if (!classSelect) {
      logger('warn', 'Class dropdown not found');
      return false;
    }

    return fillField(classSelect, classValue);
  }

  /**
   * Fill quota dropdown (Tatkal, General etc.)
   * @param {string} quotaValue - e.g. 'TQ'
   * @returns {boolean}
   */
  function fillQuotaDropdown(quotaValue) {
    if (!quotaValue) return false;

    var quotaSelect = findElement([
      'select[formcontrolname="journeyQuota"]',
      '#journeyQuota select',
      'select.quota-type',
      '#quotaType select'
    ]);

    if (!quotaSelect) {
      logger('warn', 'Quota dropdown not found');
      return false;
    }

    return fillField(quotaSelect, quotaValue);
  }

  /**
   * Fill all passenger rows on the passenger details page.
   * Fills: name, age, gender, berth, nationality, ID type, ID number.
   * Does NOT click Add Passenger or Next button.
   * @param {Array} passengers
   * @returns {Promise<number>} - count of passengers filled
   */
  function fillPassengerFields(passengers) {
    return new Promise(function (resolve) {
      if (!passengers || passengers.length === 0) {
        resolve(0);
        return;
      }

      var filled = 0;

      // Common selectors for IRCTC passenger table rows
      var nameSelectors = [
        'input[formcontrolname="passengerName"]',
        'input[id*="psgn_name"]',
        'input[placeholder*="Passenger Name"]',
        'input.psgn-name',
        'input[id*="name"]'
      ];

      var ageSelectors = [
        'input[formcontrolname="passengerAge"]',
        'input[id*="psgn_age"]',
        'input[placeholder*="Age"]',
        'input.psgn-age'
      ];

      var genderSelectors = [
        'select[formcontrolname="passengerGender"]',
        'select[id*="psgn_gender"]',
        'select.psgn-gender'
      ];

      var berthSelectors = [
        'select[formcontrolname="passengerBerthChoice"]',
        'select[id*="psgn_berth"]',
        'select[id*="berth"]',
        'select.psgn-berth'
      ];

      var nationalitySelectors = [
        'select[formcontrolname="passengerNationality"]',
        'select[id*="nationality"]'
      ];

      var idTypeSelectors = [
        'select[formcontrolname="passengerIdType"]',
        'select[id*="id_card_type"]',
        'select[id*="idcard_type"]'
      ];

      var idNumberSelectors = [
        'input[formcontrolname="passengerIdNo"]',
        'input[id*="id_card_no"]',
        'input[id*="idcard_no"]'
      ];

      // Grab all matching input rows
      var allNames       = findAllElements(nameSelectors.join(', '));
      var allAges        = findAllElements(ageSelectors.join(', '));
      var allGenders     = findAllElements(genderSelectors.join(', '));
      var allBerths      = findAllElements(berthSelectors.join(', '));
      var allNationality = findAllElements(nationalitySelectors.join(', '));
      var allIdTypes     = findAllElements(idTypeSelectors.join(', '));
      var allIdNumbers   = findAllElements(idNumberSelectors.join(', '));

      for (var i = 0; i < passengers.length; i++) {
        var p = passengers[i];

        // Name
        if (allNames[i] && p.name) {
          fillField(allNames[i], p.name);
          filled++;
        }

        // Age
        if (allAges[i] && p.age) {
          fillField(allAges[i], String(p.age));
        }

        // Gender
        if (allGenders[i] && p.gender) {
          fillField(allGenders[i], p.gender);
        }

        // Berth preference
        if (allBerths[i] && p.berth) {
          fillField(allBerths[i], p.berth);
        }

        // Nationality
        if (allNationality[i] && p.nationality) {
          fillField(allNationality[i], p.nationality);
        }

        // ID Type
        if (allIdTypes[i] && p.idType) {
          fillField(allIdTypes[i], p.idType);
        }

        // ID Number
        if (allIdNumbers[i] && p.idNumber) {
          fillField(allIdNumbers[i], p.idNumber);
        }
      }

      logger('log', 'Passengers filled: ' + filled + ' of ' + passengers.length);
      resolve(filled);
    });
  }

  /**
   * Fill mobile number field.
   * @param {string} mobile
   * @returns {boolean}
   */
  function fillMobileField(mobile) {
    if (!mobile) return false;

    var mobileInput = findElement([
      '#mobileNumber',
      'input[formcontrolname="mobileNumber"]',
      'input[placeholder*="Mobile"]',
      'input[type="tel"]',
      'input[maxlength="10"]'
    ]);

    if (!mobileInput) {
      logger('warn', 'Mobile input not found');
      return false;
    }

    return fillField(mobileInput, mobile);
  }

  /**
   * Fill IRCTC username field on login page ONLY.
   * Password is intentionally NOT filled for security.
   * @param {string} username
   * @returns {boolean}
   */
  function fillUsernameField(username) {
    if (!username) return false;

    var usernameInput = findElement([
      '#userId',
      'input[formcontrolname="userId"]',
      'input[placeholder*="User Name"]',
      'input[placeholder*="Username"]',
      '#username',
      'input[name="username"]'
    ]);

    if (!usernameInput) {
      logger('warn', 'Username input not found');
      return false;
    }

    var filled = fillField(usernameInput, username);
    if (filled) {
      showHelperTooltip(usernameInput, '🔒 Please enter your password manually');
    }
    return filled;
  }

  // ==========================================================
  // SECTION 3: UI HELPERS
  // (Visual guidance only — no interaction)
  // ==========================================================

  /**
   * Shows a small helper tooltip next to a field.
   * Disappears after 5 seconds.
   * @param {Element} element
   * @param {string} message
   */
  function showHelperTooltip(element, message) {
    try {
      // Remove existing tooltip on this element
      var existingId = element.getAttribute('data-tatkal-tooltip-id');
      if (existingId) {
        var existing = document.getElementById(existingId);
        if (existing) existing.remove();
      }

      var tooltip = document.createElement('div');
      var uid     = 'tatkal-tip-' + Date.now();
      tooltip.id  = uid;
      tooltip.className = 'tatkal-tooltip';
      tooltip.textContent = message;

      // Position tooltip below the element
      var rect = element.getBoundingClientRect();
      tooltip.style.cssText = [
        'position: fixed',
        'top: ' + (rect.bottom + window.scrollY + 5) + 'px',
        'left: ' + (rect.left + window.scrollX) + 'px',
        'background: #2c3e50',
        'color: #fff',
        'padding: 6px 12px',
        'border-radius: 6px',
        'font-size: 12px',
        'font-family: Arial, sans-serif',
        'z-index: 999999',
        'max-width: 280px',
        'box-shadow: 0 2px 8px rgba(0,0,0,0.3)',
        'pointer-events: none'
      ].join(';');

      document.body.appendChild(tooltip);
      element.setAttribute('data-tatkal-tooltip-id', uid);

      // Auto-remove after 5 seconds
      setTimeout(function () {
        if (tooltip && tooltip.parentNode) {
          tooltip.remove();
        }
      }, 5000);

    } catch (e) {
      logger('error', 'Tooltip error: ' + e.message);
    }
  }

  /**
   * Shows a floating toast notification on screen.
   * Pure visual info — no interaction.
   * @param {string} message
   * @param {string} type - 'success' | 'error' | 'info'
   * @param {number} duration - ms
   */
  function showToast(message, type, duration) {
    type     = type     || 'info';
    duration = duration || 4000;

    try {
      var toast = document.createElement('div');
      toast.className = 'tatkal-toast tatkal-toast-' + type;

      var colors = {
        success: '#27ae60',
        error:   '#e74c3c',
        info:    '#2980b9',
        warning: '#f39c12'
      };

      toast.style.cssText = [
        'position: fixed',
        'bottom: 30px',
        'right: 30px',
        'background: ' + (colors[type] || colors.info),
        'color: #fff',
        'padding: 14px 22px',
        'border-radius: 8px',
        'font-size: 13px',
        'font-family: Arial, sans-serif',
        'font-weight: bold',
        'z-index: 999999',
        'box-shadow: 0 4px 15px rgba(0,0,0,0.3)',
        'max-width: 320px',
        'line-height: 1.5',
        'transition: opacity 0.3s ease'
      ].join(';');

      toast.textContent = message;
      document.body.appendChild(toast);

      setTimeout(function () {
        toast.style.opacity = '0';
        setTimeout(function () {
          if (toast && toast.parentNode) {
            toast.remove();
          }
        }, 300);
      }, duration);

    } catch (e) {
      logger('error', 'Toast error: ' + e.message);
    }
  }

  /**
   * Adds a persistent floating info panel on the IRCTC page
   * showing what the extension has filled and what the user
   * must do manually.
   * @param {object} summary
   */
  function showFillSummaryPanel(summary) {
    // Remove existing panel
    var existing = document.getElementById('tatkal-summary-panel');
    if (existing) existing.remove();

    var panel = document.createElement('div');
    panel.id  = 'tatkal-summary-panel';

    panel.style.cssText = [
      'position: fixed',
      'top: 70px',
      'right: 15px',
      'width: 280px',
      'background: #fff',
      'border: 2px solid #27ae60',
      'border-radius: 10px',
      'padding: 14px',
      'z-index: 999998',
      'box-shadow: 0 4px 20px rgba(0,0,0,0.15)',
      'font-family: Arial, sans-serif',
      'font-size: 12px',
      'line-height: 1.6'
    ].join(';');

    var html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">';
    html    += '<strong style="color:#27ae60;font-size:14px;">🚂 Tatkal Assistant</strong>';
    html    += '<button id="tatkal-close-panel" style="background:none;border:none;cursor:pointer;font-size:16px;color:#999;">✕</button>';
    html    += '</div>';

    // Filled fields
    html += '<div style="margin-bottom:10px;">';
    html += '<div style="color:#27ae60;font-weight:bold;margin-bottom:4px;">✅ Auto-Filled:</div>';
    if (summary.filled && summary.filled.length > 0) {
      for (var i = 0; i < summary.filled.length; i++) {
        html += '<div style="padding:2px 0;color:#333;">• ' + summary.filled[i] + '</div>';
      }
    } else {
      html += '<div style="color:#888;">Nothing filled yet</div>';
    }
    html += '</div>';

    // Manual actions required
    html += '<div style="border-top:1px solid #eee;padding-top:10px;">';
    html += '<div style="color:#e74c3c;font-weight:bold;margin-bottom:4px;">👆 Do Manually:</div>';
    if (summary.manual && summary.manual.length > 0) {
      for (var j = 0; j < summary.manual.length; j++) {
        html += '<div style="padding:2px 0;color:#333;">• ' + summary.manual[j] + '</div>';
      }
    }
    html += '</div>';

    // Not filled
    if (summary.notFilled && summary.notFilled.length > 0) {
      html += '<div style="border-top:1px solid #eee;padding-top:10px;">';
      html += '<div style="color:#f39c12;font-weight:bold;margin-bottom:4px;">⚠️ Not Found:</div>';
      for (var k = 0; k < summary.notFilled.length; k++) {
        html += '<div style="padding:2px 0;color:#888;">• ' + summary.notFilled[k] + '</div>';
      }
      html += '</div>';
    }

    panel.innerHTML = html;
    document.body.appendChild(panel);

    // Close button — just closes the panel, nothing else
    document.getElementById('tatkal-close-panel').addEventListener('click', function () {
      panel.remove();
    });
  }

  /**
   * Highlights important buttons on the page with a glowing border
   * so the user can find them easily.
   * Does NOT click them.
   * @param {string[]} selectors
   * @param {string} color
   */
  function highlightButton(selectors, color) {
    color = color || '#e74c3c';

    var btn = findElement(selectors);
    if (!btn) return;

    btn.style.boxShadow = '0 0 0 3px ' + color + ', 0 0 15px ' + color + '80';
    btn.style.outline   = '3px solid ' + color;
    btn.setAttribute('title', '👆 Click this button manually to proceed');

    logger('log', 'Button highlighted (not clicked): ' + (btn.textContent || '').trim());
  }

  // ==========================================================
  // SECTION 4: PAGE DETECTION & ORCHESTRATION
  // ==========================================================

  /**
   * Detects which IRCTC page is currently open.
   * @returns {string} page type
   */
  function detectPage() {
    var url  = window.location.href.toLowerCase();
    var body = document.body.innerText.toLowerCase();

    if (url.includes('login') || body.includes('user name') && body.includes('password')) {
      return 'LOGIN';
    }
    if (url.includes('train-search') || url.includes('nget') && body.includes('from')) {
      return 'SEARCH';
    }
    if (body.includes('passenger name') || body.includes('passenger details')) {
      return 'PASSENGER';
    }
    if (body.includes('payment') || url.includes('payment')) {
      return 'PAYMENT';
    }
    return 'UNKNOWN';
  }

  /**
   * Main auto-fill orchestrator.
   * Fills fields based on current page — never clicks.
   * @param {object} data - saved user data
   * @returns {Promise<object>} summary
   */
  function performAutoFill(data) {
    var page    = detectPage();
    var filled  = [];
    var manual  = [];
    var notFill = [];

    logger('log', 'Detected page: ' + page);
    logger('log', 'Starting auto-fill (no buttons will be clicked)');

    return new Promise(function (resolve) {

      // ---- LOGIN PAGE ----
      if (page === 'LOGIN') {
        if (data.settings && data.settings.autoFillLogin && data.settings.username) {
          var ok = fillUsernameField(data.settings.username);
          if (ok) filled.push('Username');
          else    notFill.push('Username field');
        }
        manual.push('Enter your password');
        manual.push('Complete CAPTCHA');
        manual.push('Click "SIGN IN" button');

        resolve({ filled: filled, manual: manual, notFilled: notFill });
        return;
      }

      // ---- SEARCH PAGE ----
      if (page === 'SEARCH') {
        var searchPromises = [];

        if (data.journey) {
          // From station — fill text, user selects from dropdown
          if (data.journey.from) {
            searchPromises.push(
              fillStationField([
                '#origin input',
                'p-autocomplete[id="origin"] input',
                'input[placeholder*="From"]',
                '#fromStation input'
              ], data.journey.from).then(function (ok) {
                if (ok) filled.push('From Station (typed)');
                else    notFill.push('From Station');
                manual.push('Select "' + data.journey.from + '" from FROM dropdown');
              })
            );
          }

          // To station
          if (data.journey.to) {
            searchPromises.push(
              fillStationField([
                '#destination input',
                'p-autocomplete[id="destination"] input',
                'input[placeholder*="To"]',
                '#toStation input'
              ], data.journey.to).then(function (ok) {
                if (ok) filled.push('To Station (typed)');
                else    notFill.push('To Station');
                manual.push('Select "' + data.journey.to + '" from TO dropdown');
              })
            );
          }

          // Date
          if (data.journey.date) {
            var dateOk = fillDateField(data.journey.date);
            if (dateOk) filled.push('Journey Date');
            else        notFill.push('Journey Date');
            manual.push('Verify the date is correct');
          }

          // Class
          if (data.journey.class) {
            var classOk = fillClassDropdown(data.journey.class);
            if (classOk) filled.push('Travel Class (' + data.journey.class + ')');
            else         notFill.push('Class Dropdown');
          }

          // Quota
          if (data.journey.quota) {
            var quotaOk = fillQuotaDropdown(data.journey.quota);
            if (quotaOk) filled.push('Quota (' + data.journey.quota + ')');
            else         notFill.push('Quota Dropdown');
          }
        }

        manual.push('Click "SEARCH TRAINS" button yourself');

        Promise.all(searchPromises).then(function () {
          resolve({ filled: filled, manual: manual, notFilled: notFill });
        });
        return;
      }

      // ---- PASSENGER DETAILS PAGE ----
      if (page === 'PASSENGER') {
        var tasks = [];

        // Fill passenger rows
        if (data.passengers && data.passengers.length > 0) {
          tasks.push(
            fillPassengerFields(data.passengers).then(function (count) {
              if (count > 0) filled.push(count + ' Passenger(s) details');
              else           notFill.push('Passenger fields');
            })
          );
        }

        // Mobile number
        if (data.contact && data.contact.mobile) {
          var mobileOk = fillMobileField(data.contact.mobile);
          if (mobileOk) filled.push('Mobile Number');
          else          notFill.push('Mobile Number');
        }

        manual.push('Review all passenger details carefully');
        manual.push('Check insurance option manually');
        manual.push('Click "CONTINUE" button yourself');

        Promise.all(tasks).then(function () {

          // Highlight the Continue/Next button — DO NOT CLICK
          highlightButton([
            'button[label="Continue"]',
            'button.train_Search',
            'button[type="submit"]',
            '.btnDefault'
          ], '#e74c3c');

          resolve({ filled: filled, manual: manual, notFilled: notFill });
        });
        return;
      }

      // ---- PAYMENT PAGE ----
      if (page === 'PAYMENT') {
        filled.push('Payment page detected');
        manual.push('Select your payment method manually');
        manual.push('Enter payment details manually');
        manual.push('Click "PAY NOW" button yourself');

        // Just highlight where the payment options are
        highlightButton([
          'button[label="Pay & Book"]',
          '.pay-btn',
          '#paymentBtn'
        ], '#2980b9');

        resolve({ filled: filled, manual: manual, notFilled: notFill });
        return;
      }

      // ---- UNKNOWN PAGE ----
      manual.push('Navigate to IRCTC train search page');
      resolve({ filled: filled, manual: manual, notFilled: notFill });
    });
  }

  // ==========================================================
  // SECTION 5: FLOATING BADGE (visual only)
  // ==========================================================

  function addFloatingBadge() {
    var existing = document.getElementById('tatkal-badge');
    if (existing) return;

    var badge = document.createElement('div');
    badge.id  = 'tatkal-badge';

    badge.style.cssText = [
      'position: fixed',
      'top: 15px',
      'right: 15px',
      'background: linear-gradient(135deg, #e74c3c, #c0392b)',
      'color: #fff',
      'padding: 8px 14px',
      'border-radius: 20px',
      'font-size: 12px',
      'font-weight: bold',
      'font-family: Arial, sans-serif',
      'z-index: 999999',
      'box-shadow: 0 2px 10px rgba(0,0,0,0.3)',
      'cursor: pointer',
      'user-select: none'
    ].join(';');

    badge.textContent = '🚂 Tatkal Assistant';
    badge.setAttribute('title', 'Click to auto-fill saved data into current page');

    // Click badge → fill fields from saved storage
    badge.addEventListener('click', function () {
      chrome.storage.local.get(['irctcData'], function (result) {
        if (!result.irctcData) {
          showToast(
            '⚠️ No saved data found. Open the extension popup to save your details first.',
            'warning',
            5000
          );
          return;
        }

        showToast('⏳ Filling fields... Please wait.', 'info', 2000);

        performAutoFill(result.irctcData).then(function (summary) {
          showFillSummaryPanel(summary);
          showToast(
            '✅ Fields filled! Review and click buttons manually.',
            'success',
            4000
          );
        }).catch(function (e) {
          logger('error', 'Auto-fill error: ' + e.message);
          showToast('❌ Error during fill: ' + e.message, 'error', 5000);
        });
      });
    });

    document.body.appendChild(badge);
    logger('log', 'Floating badge added');
  }

  // ==========================================================
  // SECTION 6: KEYBOARD SHORTCUT
  // Ctrl + Shift + F → fill fields
  // ==========================================================

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey && e.shiftKey && e.key === 'F') {
      e.preventDefault();
      logger('log', 'Keyboard shortcut triggered: Ctrl+Shift+F');

      chrome.storage.local.get(['irctcData'], function (result) {
        if (!result.irctcData) {
          showToast('⚠️ No saved data. Save details in the extension popup first.', 'warning', 5000);
          return;
        }

        performAutoFill(result.irctcData).then(function (summary) {
          showFillSummaryPanel(summary);
          showToast('✅ Fields filled! Click buttons manually to proceed.', 'success', 4000);
        });
      });
    }
  });

  // ==========================================================
  // SECTION 7: MESSAGE LISTENER (from popup.js)
  // ==========================================================

  chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    logger('log', 'Message received: ' + message.action);

    if (message.action === 'AUTO_FILL') {
      if (!message.data) {
        sendResponse({ success: false, error: 'No data provided' });
        return false;
      }

      performAutoFill(message.data)
        .then(function (summary) {
          showFillSummaryPanel(summary);
          showToast(
            '✅ ' + summary.filled.length + ' field(s) filled! Do the rest manually.',
            'success',
            5000
          );
          sendResponse({ success: true, summary: summary });
        })
        .catch(function (e) {
          logger('error', 'AUTO_FILL error: ' + e.message);
          sendResponse({ success: false, error: e.message });
        });

      return true; // keep channel open for async
    }

    if (message.action === 'PING') {
      sendResponse({ status: 'alive', page: detectPage() });
      return false;
    }

    sendResponse({ success: false, error: 'Unknown action' });
    return false;
  });

  // ==========================================================
  // SECTION 8: INITIALIZE
  // ==========================================================

  function initialize() {
    addFloatingBadge();

    // Auto-fill username on login page if setting is enabled
    chrome.storage.local.get(['irctcData'], function (result) {
      var data = result.irctcData;
      if (!data) return;

      var page = detectPage();

      if (page === 'LOGIN' &&
          data.settings &&
          data.settings.autoFillLogin &&
          data.settings.username) {

        waitForElement(['#userId', 'input[formcontrolname="userId"]'], 5000)
          .then(function () {
            fillUsernameField(data.settings.username);
            showToast('Username filled — enter password manually', 'info', 4000);
          })
          .catch(function () {
            logger('warn', 'Login field not found for auto-fill');
          });
      }
    });

    logger('log', 'Initialization complete — page: ' + detectPage());
  }

  // Run after page settles
  if (document.readyState === 'complete') {
    setTimeout(initialize, 1500);
  } else {
    window.addEventListener('load', function () {
      setTimeout(initialize, 1500);
    });
  }

}());