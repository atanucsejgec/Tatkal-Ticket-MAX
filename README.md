<p align="center">
  <img src="docs/hero.svg" alt="Tatkal Assistant, a Chrome extension: the countdown to the Tatkal opening reaches zero, one press on Fill this page fills From, To, date, class and quota on IRCTC and marks Search Trains as the button you press next. On the passenger page a second press fills in three passengers with age, gender and berth, and marks Continue" width="100%">
</p>

<div align="center">

[![Latest release](https://img.shields.io/github/v/release/atanucsejgec/Tatkal-Ticket-MAX?style=for-the-badge&label=Tatkal%20Assistant&color=213B7C)](https://github.com/atanucsejgec/Tatkal-Ticket-MAX/releases/latest)
[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-1A73E8?style=for-the-badge)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![IRCTC](https://img.shields.io/badge/IRCTC-Tatkal-F47216?style=for-the-badge)](https://www.irctc.co.in/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

**Tatkal Assistant: a Chrome extension that saves your trip and passengers once, and fills them into IRCTC's own pages with one click. You keep the password, the CAPTCHA, the booking and the payment. An autofill helper, not a booking bot.**

<a href="https://github.com/atanucsejgec/Tatkal-Ticket-MAX/releases/latest/download/Tatkal-Assistant.zip"><img src="docs/download.svg" alt="Download the Tatkal Assistant extension" width="266"></a>

[📥 Download Extension](https://github.com/atanucsejgec/Tatkal-Ticket-MAX/releases/latest/download/Tatkal-Assistant.zip) • [🧭 How to install](#-installation) • [✨ Features](#-features) • [🔐 Is this allowed?](#-is-this-allowed) • [🐛 Report Bug](https://github.com/atanucsejgec/Tatkal-Ticket-MAX/issues/new)

</div>

---

## 📱 Screenshots

<div align="center">
  <table style="width:100%">
    <tr>
      <td colspan="2" align="center"><img src="docs/on-irctc.png" alt="A passenger page that the extension has filled: three passengers with age, gender and berth, no travel insurance, and payment by UPI. The Continue button has an orange outline. The panel at the right names one thing to check, a child of 9 for whom IRCTC books a berth, then what was filled, and what to press next" width="100%"></td>
    </tr>
    <tr>
      <td colspan="2" align="center"><b>One click on the passenger page: what was filled, what to check, and what to press next</b></td>
    </tr>
    <tr>
      <td width="50%" align="center"><img src="docs/popup-trip.png" alt="The Trip page of the popup: From New Delhi, To Mumbai Central, five days to choose from, eight classes, quota and train number" width="100%"></td>
      <td width="50%" align="center"><img src="docs/popup-passengers.png" alt="The Passengers page of the popup: Rohan lies on the upper berth and Asha on the lower berth of a coach drawn from the front; Meera stands on the platform, because she has no preference" width="100%"></td>
    </tr>
    <tr>
      <td align="center"><b>Save the trip</b></td>
      <td align="center"><b>Give everyone a berth</b></td>
    </tr>
    <tr>
      <td align="center"><img src="docs/popup-contact.png" alt="The Contact and payment page of the popup: mobile number, no travel insurance, free upgrade, six ways to pay, and a UPI ID" width="100%"></td>
      <td align="center"><img src="docs/popup-saved.png" alt="The Saved trips page of the popup with two trips, Home for Diwali and Mumbai office, each drawn as a destination board" width="100%"></td>
    </tr>
    <tr>
      <td align="center"><b>Choose how to pay</b></td>
      <td align="center"><b>Keep trips for the next time</b></td>
    </tr>
  </table>
</div>

The first picture shows the extension on a plain stand-in for IRCTC's page, the one that the tests use. All names are made up.

---

## 🎯 Why

Tatkal booking opens at a fixed minute, **10:00** for AC classes and **11:00** for non-AC classes, and seats go in seconds. Typing stations, date, class, quota and every passenger by hand costs you the minute that matters.

Tatkal Assistant saves all of that the evening before. In the morning **one click fills the page**, and your time goes to the parts that are, and should stay, **yours**: the password, the CAPTCHA, checking the names, and paying.

---

## ✨ Features

### 🗂️ Set up once, reuse every day

<p align="center"><img src="docs/setup.svg" alt="What you save once. Trip: stations, day of travel, class, quota, train number. Passengers: name, age, gender, berth, food, nationality, ID. Contact and payment: mobile number, UPI or card, free upgrade, no travel insurance. It stays in your browser, and you can keep several trips" width="100%"></p>

### 🔐 Honest by design

<p align="center"><img src="docs/safe.svg" alt="Who does what. 5 minutes before: the extension reminds you, you open IRCTC. Sign in: it types your user name, you type the password and the CAPTCHA. Search page: it fills in the trip, you press Search Trains. Train list: it finds your train, you pick the class and press Book Now. Passenger page: it fills in everybody, you check it and press Continue. Payment: it copies your UPI ID, you pay" width="100%"></p>

### 🧰 In detail

| Feature | What it does |
|---|---|
| ⚡ **One click per page** | Fills the search form or the passenger page from the button at the right edge of IRCTC's page, from the popup, or with **Ctrl+Shift+F** |
| 🆕 **Both IRCTC sites** | Works on the classic site and on the new beta site, in English and in Hindi |
| ✅ **Says what really happened** | A panel lists what was filled and what you have to check. If IRCTC refuses a name, you read IRCTC's own message |
| 👉 **Shows what comes next** | Puts an orange outline around the button to press next, and around your train in the list |
| 🛏️ **Berths you can see** | Press a berth in a drawing of the coach. The drawing follows the class: 2A has no middle berth, chair cars have window seats |
| ⏰ **Countdown and reminders** | Counts down to the opening for your class, and reminds you 5 minutes before and when it opens. Always in Indian time, wherever your computer is |
| 🚉 **427 stations** | Type a name or a code and pick the station, under its current name. For any other station, type its name and code, like `Some Halt - SHLT` |
| 🗂️ **Several trips** | Keep trips under a name, and use them again with a new date |
| 💳 **Way of paying** | Picks UPI or cards on the passenger page, and lets you copy your UPI ID on the payment page |
| 🔒 **Password-safe** | Your IRCTC password is **never stored and never typed** by the extension |
| 🧩 **CAPTCHA stays yours** | It never reads or solves a CAPTCHA |
| 🤝 **You press the buttons** | It never presses Search, Book, Continue or Pay |

---

## 🔐 Is this allowed?

**Only IRCTC can answer that, and there is a risk for your account.** There is no published IRCTC rule about autofill extensions that we know of, so please read this before you use one:

- **Saving data before the Tatkal time has cost someone their login.** In 2016, in reply to an RTI request, IRCTC gave this as the reason why it had cancelled a login ID. It restored that ID later ([Millennium Post](https://www.millenniumpost.in/wrong-procedure-in-tatkal-booking-leads-to-cancellation-of-log-in-ids-165246)).
- **Very fast bookings are watched.** The railways say that they check user IDs every day and deactivate those used for "fast booking" ([PIB, 2019](https://pib.gov.in/PressReleasePage.aspx?PRID=1579197)), and that the passenger page has a minimum time ([PIB, 2021](https://www.pib.gov.in/PressReleasePage.aspx?PRID=1705483)). In 2025 more than 2.5 crore user IDs were blocked as suspicious ([Business Standard](https://www.business-standard.com/india-news/irctc-blocks-25-million-user-ids-reason-ticket-fraud-prevention-125072600601_1.html)).
- **This extension does not hide.** It fakes no key presses and adds no pauses to look like a person typing. IRCTC can see that a page was filled by a tool.
- **The safe way to save passengers is IRCTC's own Master List**, in *My Profile* on its site. You can use it together with the countdown, the reminders and the train finder of this extension.

What it never does:

- ❌ store or type your password
- ❌ read, solve or bypass the CAPTCHA
- ❌ submit the search, the booking or the payment
- ❌ do anything on IRCTC's pages without you, apart from typing your user name when you open the login (you can switch that off)

Use it for your own tickets, and within [IRCTC's terms of use](https://www.irctc.co.in/).

---

## 📥 Installation

You need Chrome 105 or newer. Edge and Brave are built on the same browser and load it the same way.

<p align="center"><img src="docs/install.svg" alt="Installing in four steps. 1: download and extract the zip, and keep the folder where it is. 2: type chrome://extensions in the address bar. 3: switch on Developer mode at the top right, and leave it on. 4: press Load unpacked at the top left, and choose the folder Tatkal-Assistant" width="100%"></p>

1. **[Download Tatkal-Assistant.zip](https://github.com/atanucsejgec/Tatkal-Ticket-MAX/releases/latest/download/Tatkal-Assistant.zip)** and extract it. Keep the folder where it is, because Chrome runs the extension from there
2. Type `chrome://extensions` in the address bar and press Enter
3. Switch on **Developer mode** (top right)
4. Press **Load unpacked** (top left) and choose the folder **`Tatkal-Assistant`**, the one with `manifest.json` in it

Then press the puzzle piece in Chrome's toolbar and pin **IRCTC Tatkal Booking Assistant**, the one with the train icon. If IRCTC is already open, refresh its page once.

> ⚠️ **Leave Developer mode on.** Chrome installs with one click only from its Web Store, and this extension is not there. With Developer mode off, Chrome may stop the extension, or list it as "1 extension that may be unsafe", because it can't verify where it comes from. Switch Developer mode on again, and it works again.

### Updating

1. [Download the new zip](https://github.com/atanucsejgec/Tatkal-Ticket-MAX/releases/latest/download/Tatkal-Assistant.zip) and extract its files into **the folder you use now**, over the old ones
2. Press the reload arrow of the extension in `chrome://extensions`
3. Refresh IRCTC's page once

Your saved trips stay, also those from version 1.0. In another folder, Chrome would see a new extension without your trips.

---

## 🛠️ Build from Source

There is nothing to build: Chrome runs these files as they are. Get the code, and load the folder `Tatkal-Ticket-MAX` as in step 4 above:

```bash
git clone https://github.com/atanucsejgec/Tatkal-Ticket-MAX.git
cd Tatkal-Ticket-MAX
```

After a change, press the reload arrow in `chrome://extensions` and run the tests:

```bash
node --test --test-concurrency=3
```

They need Node 22 and Chrome, no packages, and about 2.5 GB of free memory. The tests start a Chrome of their own with an empty profile and without internet. IRCTC's pages are played by stand-ins in `tests/fixtures`, which have the same field names and habits as the real ones but none of IRCTC's code. If Chrome has another name on your computer, put `CHROME=chromium` in front.

The zip of a release holds only what Chrome needs:

```bash
git archive -o Tatkal-Assistant.zip HEAD ':!docs' ':!tests' ':!README.md' ':!.gitignore'
```

---

## 🏗️ Tech Stack

<div align="center">

[![My Skills](https://skillicons.dev/icons?i=js,html,css&theme=dark)](https://skillicons.dev)

</div>

Plain JavaScript, HTML and CSS: no framework, no packages, no build step.

---

## 🗺️ Architecture

```mermaid
flowchart LR
    P["popup<br>trip, passengers, settings"] -->|"saves as you type"| S[("chrome.storage<br>in your browser")]
    S --> B["background.js<br>alarms"]
    B -->|"5 minutes before, and at the opening"| N["Reminder"]
    S --> C["content.js<br>button and panel on IRCTC's pages"]
    P -->|"Fill this page"| C
    C --> F["fill.js<br>finds IRCTC's fields and fills them"]
    F -->|"what worked, what to check"| C
    C --> Y(["You check, book and pay"])

    style P fill:#213B7C,color:#fff
    style C fill:#213B7C,color:#fff
    style Y fill:#F47216,color:#000
```

---

## 📁 Project Structure

```text
Tatkal-Ticket-MAX/
├── manifest.json        # Manifest V3: permissions, scripts, icons
├── popup.html/.css/.js  # the popup, where you save trips and passengers
├── shared.js            # Tatkal rules: classes, quotas, opening times, checks
├── stations.js          # 427 stations with their codes
├── content.js           # the button and the panel on IRCTC's pages
├── fill.js              # finds the fields of both IRCTC sites and fills them
├── background.js        # reminders
├── styles/content.css   # the orange outline on IRCTC's pages
├── fonts/               # Biryani, with its licence
├── icons/               # 16, 32, 48 and 128 px, and the drawing they come from
├── tests/               # automatic tests
└── docs/                # pictures of this README
```

---

## 🔑 Permissions

| Permission | Reason |
|---|---|
| `storage` | Keeps your trips in your browser |
| `alarms` | Wakes the extension for the reminders |
| `notifications` | Shows the reminders |
| `https://www.irctc.co.in/*` | The only site it can read or fill |

---

## 🚀 How to Use

**The evening before**

1. Click the train icon in the toolbar
2. **Trip**: stations, day of travel, class and quota, and the train number if you know it
3. **Passengers**: add everyone, and press the berth each of them would like
4. **Contact and payment**: a mobile number and a way of paying, if you want them filled
5. **Settings**: your IRCTC user name, and a test of the reminder

**In the morning**

1. Open **irctc.co.in** and sign in a little before 10:00 or 11:00. You type the password and the CAPTCHA
2. On the search page press **Fill my trip** at the right edge, check it, and press *Search Trains*
3. In the train list press **Find my train**, pick your class, and press *Book Now*
4. On the passenger page press **Fill passengers**, check every name and age, correct what the panel lists, and continue
5. **Enter the CAPTCHA and pay** to finish

For Tatkal, IRCTC asks for an [account verified with Aadhaar](https://www.newsonair.gov.in/railways-announces-new-rules-for-tatkal-tickets-aadhaar-based-otp-authentication-must-from-july-1).

---

## ❓ FAQ

**Does it log me in automatically?**
No. It can type your user name, but you type your password and solve the CAPTCHA yourself.

**Does it book the ticket for me?**
No. It fills the forms; you check them, book and pay.

**Where is my data stored?**
In your browser (`chrome.storage`), and the extension sends it nowhere. Your password is never saved, and of an ID card it keeps only the last 4 characters. Anyone who can open your Chrome profile can see the rest.

**When does Tatkal open?**
AC classes at **10:00**, SL and 2S at **11:00**, one day before the journey. There is no Tatkal in First AC (1A), and one Tatkal ticket holds at most 4 passengers ([guide](https://www.easemytrip.com/blog/tatkal-ticket-booking-guide)).

**My train starts its journey a day before it reaches my station. Is the countdown right?**
No. IRCTC counts from the day on which the train leaves its first station, so Tatkal opens a day earlier than the countdown says. Set your own reminder for that train.

**IRCTC changed its page, and something is not filled. What now?**
The panel names the part that it could not fill, and leaves only that part to you. Please [report it](https://github.com/atanucsejgec/Tatkal-Ticket-MAX/issues/new).

---

## ⚠️ Disclaimer

This is an independent, unofficial tool and is **not affiliated with or endorsed by IRCTC or Indian Railways**. It only fills form fields; you remain responsible for logging in, solving the CAPTCHA, checking the details and authorising payment, in accordance with [IRCTC's terms of use](https://www.irctc.co.in/).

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

Released under the [MIT License](LICENSE). The font in `fonts/` has its own licence, the [SIL Open Font License](fonts/OFL.txt).

---

## 🙏 Acknowledgements

- [Biryani](https://fonts.google.com/specimen/Biryani), the typeface, by Dan Reynolds and Mathieu Réguer
- [datameet/railways](https://github.com/datameet/railways), station names and codes in the public domain

---

<div align="center">

⭐ If this saves you time at 10 AM, please star the repository! ⭐

[📥 Download Extension](https://github.com/atanucsejgec/Tatkal-Ticket-MAX/releases/latest/download/Tatkal-Assistant.zip) • [🐛 Report Bug](https://github.com/atanucsejgec/Tatkal-Ticket-MAX/issues/new)

</div>

<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:F47216,100:213B7C&height=120&section=footer&animation=fadeIn" alt="" width="100%"/>
</p>
