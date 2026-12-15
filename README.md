<p align="center">
  <img src="docs/hero.svg" alt="Tatkal-Ticket-MAX, a Chrome extension: the IRCTC booking page is open with a Tatkal-opens-in countdown; one click on Auto-Fill fills the From and To stations, date, class, quota, passenger name, age and sex, and mobile, each with a green tick. It never fills the password, solves the CAPTCHA or presses PAY — the user still enters the password, types the CAPTCHA and confirms the payment" width="100%">
</p>

<div align="center">

[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-1A73E8?style=for-the-badge)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![IRCTC](https://img.shields.io/badge/IRCTC-Tatkal-F47216?style=for-the-badge)](https://www.irctc.co.in/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

**Tatkal Assistant: a Chrome extension that auto-fills the IRCTC Tatkal booking form in one click — journey, passengers and contact details. You keep your password, the CAPTCHA and the PAY NOW press. An autofill helper, not a booking bot.**

<a href="#-installation"><img src="docs/get-started.svg" alt="Install Tatkal Assistant in Chrome" width="266"></a>

[📥 Install](#-installation) • [✨ Features](#-features) • [🔐 Is this allowed?](#-is-this-allowed) • [🐛 Report Bug](https://github.com/atanucsejgec/Tatkal-Ticket-MAX/issues/new)

</div>

---

## 🎯 Why

Tatkal booking opens at a fixed minute — **10:00 AM** for AC classes (1A, 2A, 3A, CC) and **11:00 AM** for non-AC (SL, 2S) — and seats go in seconds. Typing stations, dates, class, quota and every passenger's details by hand costs you the exact minute that matters.

Tatkal Assistant saves your trip and passengers once, then **fills the whole IRCTC form in a single click** so you can spend those seconds on the password, the CAPTCHA and confirming payment — the parts that are, and should stay, **yours**.

---

## ✨ Features

### 🗂️ Set up once, reuse every day

<p align="center"><img src="docs/setup.svg" alt="Four popup tabs: Journey (from and to station, date, class, quota, preferred train number), Passengers (name, age, sex, berth, add several), Payment (UPI, iPay, card, net banking, wallet, saved UPI id) and Settings (IRCTC username, auto-upgrade, travel insurance)" width="100%"></p>

### 🔐 Honest by design

<p align="center"><img src="docs/safe.svg" alt="The extension fills journey details, passenger rows and your contact and payment choice. You keep control of your password (never stored or typed), the CAPTCHA (you enter it) and the payment (you press PAY NOW yourself). An autofill helper, not a booking bot" width="100%"></p>

### 🧰 In detail

| Feature | What it does |
|---|---|
| ⚡ **One-click Auto-Fill** | Fills From/To station, date, class, quota, passengers and mobile on the IRCTC form |
| ⏰ **Tatkal countdown** | Shows time until AC (10:00 AM) and non-AC (11:00 AM) Tatkal opens, with a 5-minute notification |
| 🧍 **Multiple passengers** | Save a list — name, age, sex, berth preference — and fill them all |
| 💳 **Payment preference** | Pre-pick UPI / BHIM, IRCTC iPayment, card, net banking or wallet (you still authorise it) |
| 🔒 **Password-safe** | Your IRCTC password is **never stored and never typed** by the extension |
| 🧩 **CAPTCHA stays yours** | The extension pauses and asks you to read and enter the CAPTCHA |
| 🤝 **You press PAY** | It never submits payment — you confirm **PAY NOW** yourself |

---

## 🔐 Is this allowed?

**Yes — it's an autofill tool, like your browser's own form-fill, scoped to IRCTC.** It does **not**:

- ❌ store or type your password
- ❌ read, solve or bypass the CAPTCHA
- ❌ auto-submit the booking or the payment
- ❌ run on a schedule or book without you

It only pre-fills fields **you** would type anyway, so you can act on the parts that need a human. You stay signed in, you solve the CAPTCHA, and you confirm the payment. Please use it responsibly and within [IRCTC's terms of use](https://www.irctc.co.in/).

---

## 📥 Installation

Load it unpacked into Chrome, Edge or Brave:

### 1. Download the code

```bash
git clone https://github.com/atanucsejgec/Tatkal-Ticket-MAX.git
```

Or download the ZIP and extract it.

### 2. Open the Extensions menu

Type `chrome://extensions` in the address bar.

### 3. Enable Developer Mode

Toggle **Developer mode** (top-right).

### 4. Load unpacked

Click **Load unpacked** (top-left) and select the **`Tatkal-Ticket-MAX`** folder. Pin the 🚂 icon to your toolbar.

---

## 🚀 How to Use

1. Click the **🚂 Tatkal Assistant** icon
2. **Journey** tab — from/to station, date, class, quota (optionally a train number)
3. **Passengers** tab — add each passenger's name, age, sex and berth preference
4. **Payment** tab — pick your preferred method; **Settings** — your IRCTC username
5. A little before 10:00 / 11:00 AM, open **irctc.co.in** and sign in
6. On the booking page, click **⚡ Auto-Fill** — the form fills in a couple of seconds
7. **Enter your password, solve the CAPTCHA, and press PAY NOW** to finish

---

## 🛠️ Tech Stack

<div align="center">

[![My Skills](https://skillicons.dev/icons?i=js,html,css&theme=dark)](https://skillicons.dev)

</div>

| Part | What |
|---|---|
| JavaScript (MV3) | `content.js` (fills the IRCTC form), `background.js` (countdown, alarms, notifications), `popup.js` (the UI) |
| Chrome Extensions API | `storage`, `activeTab`, `tabs`, `alarms`, `notifications`; host-scoped to `irctc.co.in` |
| chrome.alarms + notifications | The Tatkal-opens countdown and reminders |

---

## 📁 Project Structure

```text
Tatkal-Ticket-MAX/
├── manifest.json     # MV3 manifest (host: irctc.co.in)
├── popup.html/.js    # the Journey / Passengers / Payment / Settings popup
├── popup.css
├── content.js        # fills the IRCTC booking form
├── background.js     # Tatkal countdown, alarms, notifications
├── styles/content.css
├── icons/            # 16 / 48 / 128 px
└── docs/             # README pictures (animated SVG)
```

---

## ❓ FAQ

**Does it log me in automatically?**
No. It can fill your username, but you type your password and solve the CAPTCHA yourself.

**Does it book the ticket for me?**
No. It fills the form; you review it and press PAY NOW.

**Where is my data stored?**
Locally in your browser (`chrome.storage`). Nothing is uploaded, and your password is never saved.

**When does Tatkal open?**
AC classes (1A, 2A, 3A, CC) at **10:00 AM**, non-AC (SL, 2S) at **11:00 AM**, one day before travel.

---

## 👨‍💻 Developer

<div align="center">

**Atanu Biswas**

[![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/atanucsejgec)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/atanu-biswas-58aa0b28b/)
[![Instagram](https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](https://www.instagram.com/atanubiswas7450/)

</div>

---

## 👥 Contributors

<div align="center">

[![Contributors](https://contrib.rocks/image?repo=atanucsejgec/Tatkal-Ticket-MAX)](https://github.com/atanucsejgec/Tatkal-Ticket-MAX/graphs/contributors)

</div>

---

## 📄 License

Released under the [MIT License](LICENSE).

---

## ⚠️ Disclaimer

This is an independent, unofficial tool and is **not affiliated with or endorsed by IRCTC or Indian Railways**. It only auto-fills form fields; you remain responsible for logging in, solving the CAPTCHA, and authorising payment, in accordance with [IRCTC's terms of use](https://www.irctc.co.in/).

---

<div align="center">

⭐ If this saves you time at 10 AM, please star the repository! ⭐

[📥 Install](#-installation) • [🐛 Report Bug](https://github.com/atanucsejgec/Tatkal-Ticket-MAX/issues/new)

</div>

<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:F47216,100:213B7C&height=120&section=footer&animation=fadeIn" width="100%"/>
</p>
