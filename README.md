# SecureExam Monitor AI - Biometric Proctoring Shield

SecureExam Monitor AI is a secure, futuristic online examination environment that detects automated scripts, bot answers, copy-paste activities, and tab defocus switching attempts in real-time. Operating as a **100% serverless client-side proctoring engine**, it runs proctor rules, behavioral keystroke telemetry, and event-security measures directly inside the candidate's browser, making it fully deployable on **Netlify** via drag-and-drop.

---

## 🛡️ Proctoring Security Metrics

The proctor pro suite combines event proctoring filters with behavioral biometrics analysis to grade a **Suspicion Index** (out of 10) and **Human Match Confidence** (%):

### 1. Active Proctors
- **Right-Click Interceptor:** Disables browser context menus to prevent search shortcuts and developer tool inspections.
- **Copy-Paste Blocker:** Blocks physical right-click paste attempts and keyboard `Ctrl+V` commands inside the exam textarea, issuing a warning and adding `+3` suspicion points.
- **Defocus lost detector:** Catches window blurs or tab switches using `visibilitychange`. Swapping tabs increments defocus violations and adds `+3` suspicion points.
- **Large Text Insertion Blocker:** Audits changes in text length against real physical keystroke logs. Rapid growth (e.g. $> 10$ characters instantly) blocks drag-and-drop clipboard hacks and adds `+3` suspicion points.
- **Inactivity Warning:** Monitors key activity. Idleness over 20 seconds changes the candidate status to "Idle" and logs warning proctor reports.

### 2. Behavioral Keystroke Dynamics
- **Robotic Cadence:** Measures interval variation (jitter standard deviation). If average intervals are $< 50\text{ ms}$ and standard deviation $S < 12\text{ ms}$ (highly consistent uniform typing), the system flags automated bots (`+2` suspicion points).
- **Flawless Fluidity:** Continuous typing without brief rhythm pauses ($> 600\text{ ms}$) on long entries flags scripts (`+2` suspicion points).
- **Inhuman Velocity:** Typing speeds exceeding $120\text{ WPM}$ flag automation (`+2` suspicion points).

---

## 🚀 Split-Pane Proctor Dashboard Features

- **Left Sidebar Navigation:** Displays Candidate credentials, photo identifier state, and secure channel badges.
- **Center Main Exam Panel:** Interactive question slider assessment (3 cybersecurity questions), countdown timer with auto-submit locks, secure textarea answer sheet, and blinking violation notification panels.
- **Right AI proctor Panel:**
  - **SVG Circular Gauge:** Real-time suspicion dial reflecting current proctor grading (Low: Cyan; Mid: Yellow; High/Critical: Flashing neon Red).
  - **Human Biometric Match Gauge:** Live confidence percentage.
  - **Oscilloscope Waveform:** Real-time canvas timing graph plotting key flight timings.
  - **Audit Console Logs:** High-tech proctor terminal printing proctor logs.

---

## ⚡ Setup & Verification

As a fully client-side static project, you can launch or deploy the portal in seconds:

### 1. Host on Netlify (Drag & Drop)
This project requires no servers or server setups, making it fully Netlify-ready:
1. Log into your Netlify dashboard and open [Netlify Drop](https://app.netlify.com/drop).
2. Drag and drop your project directory (`secure login` or `project/`) straight into the dashed upload panel.
3. Netlify will deploy your secure proctoring portal instantly!

### 2. Local Desktop Verification
To test the project immediately on your desktop:
- **Direct file load:** Double-click the root [index.html](index.html) file to launch the proctoring panel inside any standard web browser.
- **Start a local files server:**
  ```bash
  python -m http.server 8000
  ```
  Then open `http://localhost:8000/` inside your browser.

---

## 📊 Google Sheets Backend Roster Integration

Instead of managing local credentials files, you can link a live **Google Sheet** to manage authorized student names and passwords in real-time!

### 1. Set Up Your Google Sheet
1. Create a new Google Sheet.
2. Design two columns in the sheet (no header required, or write data in rows starting from Row 1):
   - **Column A**: Student's Full Name (e.g. `John Doe`)
   - **Column B**: Secure Cipher Key Passcode (e.g. `john123`)

### 2. Deploy Google Apps Script Web App
1. Inside your Google Sheet, click **Extensions** -> **Apps Script**.
2. Delete any existing code and paste the following Google Apps Script template:

```javascript
function doGet() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = sheet.getDataRange().getValues();
  var students = [];
  
  // Read names from Column A and passcodes from Column B
  for (var i = 0; i < data.length; i++) {
    var name = String(data[i][0]).trim();
    var passcode = String(data[i][1]).trim();
    if (name && passcode) {
      students.push({
        name: name,
        passcode: passcode
      });
    }
  }
  
  return ContentService.createTextOutput(JSON.stringify({ students: students }))
    .setMimeType(ContentService.MimeType.JSON);
}
```

3. Click **Deploy** -> **New Deployment**.
4. Set the Select type dropdown to **Web App**.
5. Configure the Web App details:
   - **Execute as**: `Me (your email)`
   - **Who has access**: `Anyone` (Crucial so the portal can fetch student lists securely!)
6. Click **Deploy** and copy the generated **Web App URL** (e.g. `https://script.google.com/macros/s/.../exec`).

### 3. Connect to Your Exam Config
Paste your Web App URL into the `"rosterEndpoint"` parameter inside your [exam.json](exam.json) file:
```json
{
    "examTitle": "CYBERSECURITY PROFESSIONAL CORE ASSESSMENT (30 MCQ)",
    "examType": "mcq",
    "durationMinutes": 30,
    "rosterEndpoint": "YOUR_GOOGLE_APPS_SCRIPT_URL_HERE",
    "questions": [ ... ]
}
```
Now, whenever candidates load the login ingress portal, the system will dynamically query your Google Sheet and validate their names and secure ciphers in real-time! If a student is added or removed from the Google Sheet, their access updates instantly!
