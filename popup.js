document.addEventListener('DOMContentLoaded', () => {
  // ========== Tab Navigation ==========
  const tabs = document.querySelectorAll('.tab');
  const tabContents = document.querySelectorAll('.tab-content');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tabContents.forEach(tc => tc.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`${tab.dataset.tab}-tab`).classList.add('active');
    });
  });

  // ========== Timer Logic ==========
  function updateTimers() {
    const now = new Date();
    const acTime = new Date(now);
    acTime.setHours(10, 0, 0, 0);
    const nonAcTime = new Date(now);
    nonAcTime.setHours(11, 0, 0, 0);

    // If time has passed today, show next day
    if (now > acTime) acTime.setDate(acTime.getDate() + 1);
    if (now > nonAcTime) nonAcTime.setDate(nonAcTime.getDate() + 1);

    const acDiff = acTime - now;
    const nonAcDiff = nonAcTime - now;

    document.getElementById('ac-timer').textContent = formatTime(acDiff);
    document.getElementById('nonac-timer').textContent = formatTime(nonAcDiff);

    // Add urgent class if less than 5 minutes
    const acEl = document.getElementById('ac-timer');
    const nonAcEl = document.getElementById('nonac-timer');
    if (acDiff < 300000) acEl.classList.add('urgent');
    else acEl.classList.remove('urgent');
    if (nonAcDiff < 300000) nonAcEl.classList.add('urgent');
    else nonAcEl.classList.remove('urgent');
  }

  function formatTime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }

  function pad(n) {
    return n.toString().padStart(2, '0');
  }

  setInterval(updateTimers, 1000);
  updateTimers();

  // ========== Passenger Management ==========
  let passengerCount = 0;
  const MAX_PASSENGERS = 4;

  function addPassengerCard(data = null) {
    if (passengerCount >= MAX_PASSENGERS) {
      showStatus('Maximum 4 passengers allowed for Tatkal!', 'error');
      return;
    }

    passengerCount++;
    const card = document.createElement('div');
    card.className = 'passenger-card';
    card.id = `passenger-${passengerCount}`;
    card.innerHTML = `
      <h4>Passenger ${passengerCount}</h4>
      <button class="remove-passenger" data-id="${passengerCount}">✕</button>
      <div class="passenger-row">
        <div class="form-group full-width">
          <label>Full Name (as per ID)</label>
          <input type="text" class="p-name" value="${data?.name || ''}" placeholder="Full name">
        </div>
        <div class="form-group">
          <label>Age</label>
          <input type="number" class="p-age" value="${data?.age || ''}" placeholder="Age" min="1" max="120">
        </div>
        <div class="form-group">
          <label>Gender</label>
          <select class="p-gender">
            <option value="M" ${data?.gender === 'M' ? 'selected' : ''}>Male</option>
            <option value="F" ${data?.gender === 'F' ? 'selected' : ''}>Female</option>
            <option value="T" ${data?.gender === 'T' ? 'selected' : ''}>Transgender</option>
          </select>
        </div>
        <div class="form-group">
          <label>Berth Preference</label>
          <select class="p-berth">
            <option value="" ${!data?.berth ? 'selected' : ''}>No Preference</option>
            <option value="LB" ${data?.berth === 'LB' ? 'selected' : ''}>Lower</option>
            <option value="MB" ${data?.berth === 'MB' ? 'selected' : ''}>Middle</option>
            <option value="UB" ${data?.berth === 'UB' ? 'selected' : ''}>Upper</option>
            <option value="SL" ${data?.berth === 'SL' ? 'selected' : ''}>Side Lower</option>
            <option value="SU" ${data?.berth === 'SU' ? 'selected' : ''}>Side Upper</option>
          </select>
        </div>
        <div class="form-group">
          <label>ID Type</label>
          <select class="p-id-type">
            <option value="Aadhaar" ${data?.idType === 'Aadhaar' ? 'selected' : ''}>Aadhaar</option>
            <option value="PAN" ${data?.idType === 'PAN' ? 'selected' : ''}>PAN Card</option>
            <option value="Passport" ${data?.idType === 'Passport' ? 'selected' : ''}>Passport</option>
            <option value="VoterID" ${data?.idType === 'VoterID' ? 'selected' : ''}>Voter ID</option>
            <option value="DrivingLicense" ${data?.idType === 'DrivingLicense' ? 'selected' : ''}>Driving License</option>
          </select>
        </div>
        <div class="form-group">
          <label>ID Number</label>
          <input type="text" class="p-id-number" value="${data?.idNumber || ''}" placeholder="ID Number">
        </div>
        <div class="form-group">
          <label>Nationality</label>
          <select class="p-nationality">
            <option value="IN" ${data?.nationality !== 'FO' ? 'selected' : ''}>Indian</option>
            <option value="FO" ${data?.nationality === 'FO' ? 'selected' : ''}>Foreign</option>
          </select>
        </div>
        <div class="form-group">
          <label>
            <input type="checkbox" class="p-food" ${data?.food ? 'checked' : ''}> Veg Food (if available)
          </label>
        </div>
      </div>
    `;

    document.getElementById('passenger-list').appendChild(card);

    // Remove passenger handler
    card.querySelector('.remove-passenger').addEventListener('click', function () {
      card.remove();
      passengerCount--;
      renumberPassengers();
    });
  }

  function renumberPassengers() {
    const cards = document.querySelectorAll('.passenger-card');
    cards.forEach((card, index) => {
      card.querySelector('h4').textContent = `Passenger ${index + 1}`;
    });
    passengerCount = cards.length;
  }

  document.getElementById('add-passenger').addEventListener('click', () => addPassengerCard());

  // ========== Payment Method Toggle ==========
  document.getElementById('payment-method').addEventListener('change', function () {
    const upiDetails = document.getElementById('upi-details');
    upiDetails.style.display = this.value === 'upi' ? 'block' : 'none';
  });

  // ========== Collect All Data ==========
  function collectAllData() {
    const passengers = [];
    document.querySelectorAll('.passenger-card').forEach(card => {
      passengers.push({
        name: card.querySelector('.p-name').value,
        age: card.querySelector('.p-age').value,
        gender: card.querySelector('.p-gender').value,
        berth: card.querySelector('.p-berth').value,
        idType: card.querySelector('.p-id-type').value,
        idNumber: card.querySelector('.p-id-number').value,
        nationality: card.querySelector('.p-nationality').value,
        food: card.querySelector('.p-food').checked
      });
    });

    return {
      journey: {
        from: document.getElementById('from-station').value,
        to: document.getElementById('to-station').value,
        date: document.getElementById('journey-date').value,
        class: document.getElementById('journey-class').value,
        quota: document.getElementById('journey-quota').value,
        trainNumber: document.getElementById('train-number').value
      },
      passengers: passengers,
      contact: {
        mobile: document.getElementById('mobile-number').value,
        autoUpgrade: document.getElementById('auto-upgrade').checked,
        optOutInsurance: document.getElementById('travel-insurance').checked
      },
      payment: {
        method: document.getElementById('payment-method').value,
        upiId: document.getElementById('upi-id').value
      },
      settings: {
        username: document.getElementById('irctc-username').value,
        autoFillLogin: document.getElementById('auto-fill-login').checked,
        highlightButtons: document.getElementById('highlight-buttons').checked,
        autoDismissAlerts: document.getElementById('auto-dismiss-alerts').checked,
        enableSounds: document.getElementById('enable-sounds').checked
      }
    };
  }

  function populateForm(data) {
    if (!data) return;

    // Journey
    if (data.journey) {
      document.getElementById('from-station').value = data.journey.from || '';
      document.getElementById('to-station').value = data.journey.to || '';
      document.getElementById('journey-date').value = data.journey.date || '';
      document.getElementById('journey-class').value = data.journey.class || '';
      document.getElementById('journey-quota').value = data.journey.quota || 'TQ';
      document.getElementById('train-number').value = data.journey.trainNumber || '';
    }

    // Passengers
    if (data.passengers && data.passengers.length > 0) {
      document.getElementById('passenger-list').innerHTML = '';
      passengerCount = 0;
      data.passengers.forEach(p => addPassengerCard(p));
    }

    // Contact
    if (data.contact) {
      document.getElementById('mobile-number').value = data.contact.mobile || '';
      document.getElementById('auto-upgrade').checked = data.contact.autoUpgrade || false;
      document.getElementById('travel-insurance').checked = data.contact.optOutInsurance !== false;
    }

    // Payment
    if (data.payment) {
      document.getElementById('payment-method').value = data.payment.method || '';
      document.getElementById('upi-id').value = data.payment.upiId || '';
      if (data.payment.method === 'upi') {
        document.getElementById('upi-details').style.display = 'block';
      }
    }

    // Settings
    if (data.settings) {
      document.getElementById('irctc-username').value = data.settings.username || '';
      document.getElementById('auto-fill-login').checked = data.settings.autoFillLogin !== false;
      document.getElementById('highlight-buttons').checked = data.settings.highlightButtons !== false;
      document.getElementById('auto-dismiss-alerts').checked = data.settings.autoDismissAlerts !== false;
      document.getElementById('enable-sounds').checked = data.settings.enableSounds || false;
    }
  }

  // ========== Save Data ==========
  document.getElementById('save-data').addEventListener('click', () => {
    const data = collectAllData();
    chrome.storage.local.set({ irctcData: data }, () => {
      showStatus('✅ All data saved successfully!', 'success');
    });
  });

  // ========== Load Saved Data ==========
  chrome.storage.local.get(['irctcData'], (result) => {
    if (result.irctcData) {
      populateForm(result.irctcData);
    } else {
      // Add one empty passenger card by default
      addPassengerCard();
    }
  });

  // ========== Auto-Fill Button ==========
  document.getElementById('auto-fill').addEventListener('click', () => {
    const data = collectAllData();

    // Save first
    chrome.storage.local.set({ irctcData: data }, () => {
      // Send message to content script
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          const url = tabs[0].url || '';
          if (!url.includes('irctc.co.in')) {
            showStatus('⚠️ Please open IRCTC website first!', 'error');
            return;
          }

          chrome.tabs.sendMessage(tabs[0].id, {
            action: 'AUTO_FILL',
            data: data
          }, (response) => {
            if (chrome.runtime.lastError) {
              showStatus('⚠️ Please refresh the IRCTC page and try again.', 'error');
            } else if (response && response.success) {
              showStatus('🚀 Auto-fill completed! Check the page.', 'success');
            } else {
              showStatus('⚠️ Partial fill. Some fields may need manual input.', 'info');
            }
          });
        }
      });
    });
  });

  // ========== Profile Management ==========
  function loadProfileList() {
    chrome.storage.local.get(['profiles'], (result) => {
      const profiles = result.profiles || {};
      const select = document.getElementById('load-profile');
      select.innerHTML = '<option value="">Load Profile...</option>';
      Object.keys(profiles).forEach(name => {
        const option = document.createElement('option');
        option.value = name;
        option.textContent = name;
        select.appendChild(option);
      });
    });
  }

  document.getElementById('save-profile').addEventListener('click', () => {
    const profileName = document.getElementById('profile-name').value.trim();
    if (!profileName) {
      showStatus('Please enter a profile name!', 'error');
      return;
    }
    const data = collectAllData();
    chrome.storage.local.get(['profiles'], (result) => {
      const profiles = result.profiles || {};
      profiles[profileName] = data;
      chrome.storage.local.set({ profiles }, () => {
        showStatus(`✅ Profile "${profileName}" saved!`, 'success');
        loadProfileList();
      });
    });
  });

  document.getElementById('load-profile').addEventListener('change', function () {
    const profileName = this.value;
    if (!profileName) return;
    chrome.storage.local.get(['profiles'], (result) => {
      const profiles = result.profiles || {};
      if (profiles[profileName]) {
        document.getElementById('passenger-list').innerHTML = '';
        passengerCount = 0;
        populateForm(profiles[profileName]);
        document.getElementById('profile-name').value = profileName;
        showStatus(`📂 Profile "${profileName}" loaded!`, 'success');
      }
    });
  });

  document.getElementById('delete-profile').addEventListener('click', () => {
    const profileName = document.getElementById('load-profile').value;
    if (!profileName) {
      showStatus('Select a profile to delete!', 'error');
      return;
    }
    chrome.storage.local.get(['profiles'], (result) => {
      const profiles = result.profiles || {};
      delete profiles[profileName];
      chrome.storage.local.set({ profiles }, () => {
        showStatus(`🗑️ Profile "${profileName}" deleted!`, 'success');
        loadProfileList();
      });
    });
  });

  loadProfileList();

  // ========== Status Message ==========
  function showStatus(message, type) {
    const el = document.getElementById('status-message');
    el.textContent = message;
    el.className = `status-message ${type}`;
    setTimeout(() => {
      el.className = 'status-message';
    }, 4000);
  }
});