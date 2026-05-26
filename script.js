/* SecureExam Monitor AI - Front-End Proctor & 3-Strike Ingress Orchestrator */

document.addEventListener('DOMContentLoaded', () => {
    
    // --- Canvas Matrix rain backdrop ---
    initMatrixCanvas();

    // --- State variables ---
    let keystrokeHistory = [];       // Core biometric timing registry
    const activeKeys = {};          // Hold times registry map
    let suspicionScore = 0;         // Range: 0 to 10 (cheating indicators)
    let tabSwitches = 0;            // Defocus violation count
    let blockedPastes = 0;          // Clipboard violation count
    let totalKeystrokes = 0;        // Total physical keypress counts
    let lastKeydownTime = performance.now();
    let inactivityLogged = false;
    let isSimulating = false;       // Intercept keys during automation
    let isConfirmingSubmission = false; // Prevent false positive blurs during submit confirmations
    let isUnloadingPage = false;        // Prevent false positive blurs during page reloads/unloads
    
    // 3-Strike Proctor System
    let suspiciousStrikes = 0;       // Strike infractions logged (Max 3)
    
    // Exam configuration state
    let currentQuestionIndex = 0;
    let examQuestions = [];          // Loaded dynamically from exam.json
    let examAnswers = [];            // Answers array (WPM words or MCQ choices index)
    let examType = "subjective";     // "subjective" or "mcq"
    let examTitle = "MID-TERM CORE ASSESSMENT";
    let examTimeMinutes = 15;
    let previousTextLength = 0;       // Tracking sudden insertions
    let examPassword = "admin123";    // Legacy fallback passcode
    let studentRoster = [];           // Dynamically loaded list of { name, passcode }
    let rosterEndpoint = "";          // Optional cloud database endpoint (Google Sheets Web App API)
    
    // Multi-Exam Queue Scheduler State
    let scheduledExams = [];          // List of loaded exam configuration objects
    let selectedExamIndex = 0;        // Currently selected exam in the sidebar queue
    let releaseInterval = null;       // Interval for the future locked countdown clock

    // Biometric flags to prevent duplicate suspicion points
    let flags = {
        robotic: false,
        noPauses: false,
        highSpeed: false
    };

    // --- DOM Selectors ---
    
    // Stage Screens
    const loginScreen = document.getElementById('login-screen');
    const examScreen = document.getElementById('exam-screen');
    
    // Ingress Login selectors
    const ingressUsername = document.getElementById('ingress-username');
    const ingressPassword = document.getElementById('ingress-password');
    const btnIngressLogin = document.getElementById('btn-ingress-login');
    const ingressAlertStrip = document.getElementById('ingress-alert-strip');
    const ingressAlertText = document.getElementById('ingress-alert-text');
    
    // Exam workspace selectors
    const studentNameDisplay = document.getElementById('student-name-display');
    const answerTextarea = document.getElementById('answer-textarea');
    const charCounter = document.getElementById('char-counter');
    const inactivityIndicator = document.getElementById('inactivity-indicator');
    
    const btnPrev = document.getElementById('btn-prev');
    const btnNext = document.getElementById('btn-next');
    const btnSubmit = document.getElementById('btn-submit');
    
    const questionNumberLabel = document.getElementById('question-number');
    const questionText = document.getElementById('question-text');
    const navDots = document.querySelectorAll('.carousel-nav-dots .dot');
    
    const countdownTimer = document.getElementById('countdown-timer');
    const proctorAlertStrip = document.getElementById('proctor-alert-strip');
    const proctorAlertText = document.getElementById('proctor-alert-text');
    
    // Telemetry display panels (Background updates)
    const telSpeed = document.getElementById('tel-speed');
    const telJitter = document.getElementById('tel-jitter');
    const telPauses = document.getElementById('tel-pauses');
    const telBackspaces = document.getElementById('tel-backspaces');
    const telTabSwitches = document.getElementById('tel-tabswitches');
    const telPastes = document.getElementById('tel-pastes');
    const auditFeedConsole = document.getElementById('audit-feed-console');
    
    // Gauges selectors (Background updates)
    const suspicionCircle = document.getElementById('suspicion-circle');
    const suspicionScoreText = document.getElementById('suspicion-score-text');
    const confidencePercentage = document.getElementById('confidence-percentage');
    const confidenceFill = document.getElementById('confidence-fill');
    
    // Modals & Overlays
    const resultsModal = document.getElementById('results-modal');
    const modalBtnClose = document.getElementById('modal-btn-close');
    const btnSidebarLogout = document.getElementById('btn-sidebar-logout');

    // Strike warnings
    const suspicionWarningOverlay = document.getElementById('suspicion-warning-overlay');
    const warningBtnClose = document.getElementById('warning-btn-close');
    const warningStrikeTitle = document.getElementById('warning-strike-title');
    const warningStrikeDesc = document.getElementById('warning-strike-desc');



    // --- Oscilloscope Canvas Setup (Background) ---
    const canvas = document.getElementById('waveform-canvas');
    const ctx = canvas.getContext('2d');
    
    function resizeOscilloscope() {
        if (!examScreen.classList.contains('hidden')) {
            canvas.width = canvas.parentElement.clientWidth;
            canvas.height = canvas.parentElement.clientHeight;
            drawOscilloscopeGrid();
        }
    }
    window.addEventListener('resize', resizeOscilloscope);
    // --- Load Dynamic Exam Configuration ---
    const defaultExamConfig = {
        examCategory: "CYBERSECURITY",
        examTitle: "CYBERSECURITY PROFESSIONAL CORE ASSESSMENT (30 MCQ)",
        examType: "mcq",
        durationMinutes: 30,
        releaseTime: "2026-05-26T17:15:00+05:30",
        questions: [
            {
                text: "Which layer of the OSI model does a router primarily operate on, and what is its primary protocol unit called?",
                options: [
                    "Layer 2 (Data Link) - Frames",
                    "Layer 3 (Network) - Packets",
                    "Layer 4 (Transport) - Segments",
                    "Layer 7 (Application) - Messages"
                ],
                correctOption: 1
            },
            {
                text: "What is the primary defense against SQL Injection (SQLi) vulnerabilities in application query interfaces?",
                options: [
                    "Context-aware output character encoding",
                    "Prepared statements with parameterized queries",
                    "Deploying a standard Web Application Firewall (WAF)",
                    "Limiting the maximum length of user query strings"
                ],
                correctOption: 1
            },
            {
                text: "Which of the following encryption algorithms is classified as asymmetric, and utilizes prime number factorization?",
                options: [
                    "Advanced Encryption Standard (AES)",
                    "Data Encryption Standard (DES)",
                    "RSA (Rivest-Shamir-Adleman)",
                    "Blowfish Symmetric Cipher"
                ],
                correctOption: 2
            },
            {
                text: "Which symmetric encryption algorithm is considered the global gold standard today for securing sensitive data?",
                options: [
                    "Blowfish Symmetric Block Cipher",
                    "Data Encryption Standard (DES)",
                    "Advanced Encryption Standard (AES)",
                    "RC4 Stream Cipher"
                ],
                correctOption: 2
            },
            {
                text: "What is the primary cryptographic purpose of a 'Salt' in password hashing algorithms?",
                options: [
                    "To encrypt the password using a secondary key",
                    "To prevent dictionary and precomputed rainbow table attacks",
                    "To compress the hashed string for efficient indexing",
                    "To verify the transmission integrity over untrusted networks"
                ],
                correctOption: 1
            },
            {
                text: "What type of active network attack involves capturing and subsequently re-transmitting authentication packets?",
                options: [
                    "Man-in-the-Middle (MitM) Attack",
                    "Replay Attack",
                    "Distributed Denial of Service (DDoS)",
                    "IP Address Spoofing"
                ],
                correctOption: 1
            },
            {
                text: "What does the 'S' in HTTPS primarily stand for and secure via standard TLS deployment?",
                options: [
                    "Static - Protects static file directories",
                    "Secure - Confirms endpoint encryption and identity validation",
                    "Simple - Implies a lightweight protocol configuration",
                    "Shielded - Represents active intrusion prevention systems"
                ],
                correctOption: 1
            },
            {
                text: "Which core cybersecurity concept asserts that users should only have the minimum privileges required to perform their jobs?",
                options: [
                    "Defense-in-Depth Paradigm",
                    "Principle of Least Privilege (PoLP)",
                    "Role-Based Access Segregation",
                    "Zero-Trust Architecture"
                ],
                correctOption: 1
            },
            {
                text: "What kind of malware encrypts system files and demands financial payment in exchange for the decryption key?",
                options: [
                    "Adware Spyware Bundles",
                    "Rootkit Injection Shells",
                    "Trojan Backdoor Exploits",
                    "Ransomware"
                ],
                correctOption: 3
            },
            {
                text: "What is a 'Zero-Day' vulnerability in software security?",
                options: [
                    "A vulnerability that takes zero days to remediate once discovered",
                    "A security flaw known to threat actors but has no official vendor patch",
                    "An open port that accepts standard incoming null packet commands",
                    "An unauthenticated back door planted by the internal engineering team"
                ],
                correctOption: 1
            },
            {
                text: "Which extension protocol is designed to securely resolve domain names to IP addresses, mitigating DNS spoofing?",
                options: [
                    "DNSSEC (Domain Name System Security Extensions)",
                    "HTTPS Secure Port Redirect",
                    "LDAPS Active Directory Tunneling",
                    "DNS TLS Encapsulated Stream"
                ],
                correctOption: 0
            },
            {
                text: "What are the three core principles represented by the CIA Triad in security management?",
                options: [
                    "Confidentiality, Integrity, Availability",
                    "Control, Identification, Authentication",
                    "Ciphertext, Intrusion, Auditing",
                    "Compliance, Isolation, Accountability"
                ],
                correctOption: 0
            },
            {
                text: "Which default TCP port is standard for establishing secure SSH shell connections?",
                options: [
                    "Port 21 (FTP Control)",
                    "Port 22 (SSH)",
                    "Port 23 (Telnet)",
                    "Port 80 (HTTP)"
                ],
                correctOption: 1
            },
            {
                text: "Which vulnerability exploits the inherent trust that a web application has in a user's authenticated browser?",
                options: [
                    "Cross-Site Scripting (XSS)",
                    "Cross-Site Request Forgery (CSRF)",
                    "Broken Access Control",
                    "Insecure Direct Object Reference"
                ],
                correctOption: 1
            },
            {
                text: "Which vulnerability exploits the trust a user has in a website by injecting malicious scripts into trusted pages?",
                options: [
                    "Cross-Site Scripting (XSS)",
                    "Cross-Site Request Forgery (CSRF)",
                    "SQL Parameter Query Modification",
                    "Server-Side Request Forgery"
                ],
                correctOption: 0
            },
            {
                text: "What is the primary operational purpose of a 'Honeypot' within a corporate network structure?",
                options: [
                    "To accelerate secure packet processing speeds",
                    "To act as a decoy to attract, trap, and analyze malicious attacks",
                    "To back up local directories onto off-site cloud vaults",
                    "To distribute incoming web server workloads"
                ],
                correctOption: 1
            },
            {
                text: "Which protocol suite provides authentication and encryption for VPNs at the network layer (OSI Layer 3)?",
                options: [
                    "IPsec (Internet Protocol Security)",
                    "SSL/TLS Encapsulation",
                    "Point-to-Point Tunneling (PPTP)",
                    "Secure Shell (SSH) Port Mapping"
                ],
                correctOption: 0
            },
            {
                text: "Which hashing algorithm is widely recommended for storing passwords securely due to its adjustable work factor?",
                options: [
                    "MD5 Message Digest",
                    "SHA-1 Secure Hash Algorithm",
                    "SHA-256 Crypto Hash",
                    "bcrypt Hashing Algorithm"
                ],
                correctOption: 3
            },
            {
                text: "What is a phishing attack that specifically targets high-profile corporate executives called?",
                options: [
                    "Smishing Attack",
                    "Spear Phishing",
                    "Whaling",
                    "Vishing Attack"
                ],
                correctOption: 2
            },
            {
                text: "Which command-line command or tool is widely used to capture and analyze network packets on Linux systems?",
                options: [
                    "netstat -an",
                    "tcpdump",
                    "traceroute",
                    "iptables -L"
                ],
                correctOption: 1
            },
            {
                text: "What is the primary role of a Certificate Authority (CA) in a Public Key Infrastructure (PKI)?",
                options: [
                    "To manage local firewall domain block lists",
                    "To cryptographically validate identities and issue digital certificates",
                    "To translate raw IP addresses into readable domain ciphers",
                    "To audit corporate software access license keys"
                ],
                correctOption: 1
            },
            {
                text: "Which authentication mechanism validates user credentials using two or more distinct verification categories?",
                options: [
                    "Single Sign-On (SSO) Portal",
                    "Multi-Factor Authentication (MFA)",
                    "Biometric Key Fingerprint",
                    "Two-Way Cryptographic Handshake"
                ],
                correctOption: 1
            },
            {
                text: "What type of attack coordinates massive volumes of traffic from distributed botnets to crash a target system?",
                options: [
                    "Man-in-the-Middle (MitM)",
                    "Buffer Overflow",
                    "Distributed Denial of Service (DDoS)",
                    "Directory Traversal"
                ],
                correctOption: 2
            },
            {
                text: "Which access control model restricts access based on administrative profiles or job designations?",
                options: [
                    "Discretionary Access Control (DAC)",
                    "Mandatory Access Control (MAC)",
                    "Role-Based Access Control (RBAC)",
                    "Attribute-Based Access Control (ABAC)"
                ],
                correctOption: 2
            },
            {
                text: "What is a buffer overflow vulnerability in system memory management?",
                options: [
                    "Allocating more memory to a buffer than the system has available",
                    "Writing more data to a memory block than it can hold, overwriting adjacent spaces",
                    "Encrypting memory sectors without administrative permissions",
                    "Deleting data buffers before they can be completely written"
                ],
                correctOption: 1
            },
            {
                text: "Which secure protocol manages directory services securely, using encryption over SSL/TLS?",
                options: [
                    "LDAPS (Lightweight Directory Access Protocol Secure)",
                    "SFTP Transfer Tunnel",
                    "SNMP v3 Administration",
                    "HTTPS Socket Redirect"
                ],
                correctOption: 0
            },
            {
                text: "What is the primary operational difference between 'Salting' and 'Peppering' password hashes?",
                options: [
                    "Salts are private keys, while Peppers are public keys",
                    "Salts are stored in the database, whereas Peppers are kept in the application configuration",
                    "Salts are generated statically, while Peppers are generated dynamically",
                    "Salts compress hash strings, while Peppers double hash lengths"
                ],
                correctOption: 1
            },
            {
                text: "Which component of modern CPUs is targeted by hardware side-channel attacks like Spectre?",
                options: [
                    "Arithmetic Logic Unit (ALU)",
                    "Speculative Execution Engine",
                    "L1/L2 Cache Controllers",
                    "Instruction Fetch Registry"
                ],
                correctOption: 1
            },
            {
                text: "What is the default TCP port used for secure, encrypted HTTPS web traffic?",
                options: [
                    "Port 80 (HTTP)",
                    "Port 443 (HTTPS)",
                    "Port 8080 (Proxy)",
                    "Port 8443 (Secure Alternate)"
                ],
                correctOption: 1
            },
            {
                text: "What does the security concept 'Defense-in-Depth' advocate for in system protection?",
                options: [
                    "Relying on a single, extremely powerful perimeter firewall",
                    "Applying multiple layered security controls to protect critical assets",
                    "Encrypting database tables with 1024-bit primary ciphers",
                    "Hiding the physical location of server hardware racks"
                ],
                correctOption: 1
            }
        ]
    };

    const defaultDbmsConfig = {
        examCategory: "DATABASE SYSTEMS",
        examTitle: "DBMS MID-TERM CORE ASSESSMENT (10 MCQ)",
        examType: "mcq",
        durationMinutes: 15,
        examPassword: "dbms123",
        releaseTime: "2026-05-27T12:00:00+05:30",
        questions: [
            {
                text: "What does ACID stand for in the context of database transaction management?",
                options: [
                    "Atomicity, Consistency, Isolation, Durability",
                    "Association, Compliance, Integrity, Distributed",
                    "Algorithm, Compilation, Isolation, Durability",
                    "Auto-commit, Concurrency, Indexing, Delivery"
                ],
                correctOption: 0
            },
            {
                text: "Which SQL clause is strictly required to filter records after applying an aggregate GROUP BY function?",
                options: [
                    "WHERE clause",
                    "HAVING clause",
                    "FILTER clause",
                    "SELECT clause"
                ],
                correctOption: 1
            },
            {
                text: "Which normal form specifically addresses multi-valued dependencies, preventing redundancy in complex models?",
                options: [
                    "First Normal Form (1NF)",
                    "Third Normal Form (3NF)",
                    "Boyce-Codd Normal Form (BCNF)",
                    "Fourth Normal Form (4NF)"
                ],
                correctOption: 3
            },
            {
                text: "What is a primary key that consists of more than one column or attribute called?",
                options: [
                    "Candidate Key",
                    "Foreign Key",
                    "Composite Key",
                    "Alternate Key"
                ],
                correctOption: 2
            },
            {
                text: "Which SQL JOIN returns all matching records plus all unmatched records from both tables?",
                options: [
                    "LEFT OUTER JOIN",
                    "RIGHT OUTER JOIN",
                    "FULL OUTER JOIN",
                    "INNER JOIN"
                ],
                correctOption: 2
            },
            {
                text: "Which concurrency control phenomenon occurs when a transaction reads data that has been modified by another concurrent transaction but not committed yet?",
                options: [
                    "Dirty Read",
                    "Non-repeatable Read",
                    "Phantom Read",
                    "Lost Update"
                ],
                correctOption: 0
            },
            {
                text: "What index structure is most commonly deployed in relational databases to optimize fast range search queries?",
                options: [
                    "Hash Table Index",
                    "B+ Tree Index",
                    "Binary Search Tree",
                    "Red-Black Tree"
                ],
                correctOption: 1
            },
            {
                text: "In transaction management, which SQL command undoes all modifications performed in the current transaction block?",
                options: [
                    "COMMIT",
                    "ROLLBACK",
                    "SAVEPOINT",
                    "REVOKE"
                ],
                correctOption: 1
            },
            {
                text: "Which SQL table constraint explicitly guarantees that no duplicate values are allowed in a specific field?",
                options: [
                    "NOT NULL",
                    "FOREIGN KEY",
                    "CHECK",
                    "UNIQUE"
                ],
                correctOption: 3
            },
            {
                text: "What is a virtual table inside a relational database whose contents are defined by a stored query called?",
                options: [
                    "Index",
                    "Stored Procedure",
                    "View",
                    "Trigger"
                ],
                correctOption: 2
            }
        ]
    };

    async function loadExamConfiguration() {
        try {
            const response = await fetch('exam.json');
            if (!response.ok) throw new Error('Network file access blocked');
            const data = await response.json();
            
            if (data.exams && Array.isArray(data.exams)) {
                scheduledExams = data.exams;
            } else {
                scheduledExams = [data];
            }
            rosterEndpoint = data.rosterEndpoint || "";
            logAudit(`Loaded ${scheduledExams.length} scheduled exam assessments dynamically from exam.json.`, 'success');
        } catch (err) {
            scheduledExams = [defaultExamConfig, defaultDbmsConfig];
            logAudit('Using secure desktop baseline exam fallback configuration.', 'info');
        }
        
        selectedExamIndex = 0;
        
        // Draw the scheduled sidebar widget
        renderScheduledExamsSidebar();
        
        // Load selected exam
        loadSelectedExam(selectedExamIndex);
        
        await loadStudentRoster();
        
        // Check if there is an active proctored session to restore on reload
        const savedCandidate = sessionStorage.getItem('secureCandidate');
        if (savedCandidate && !resultsModal.classList.contains('active') && scheduledExams.length > 0) {
            loginScreen.classList.add('hidden');
            examScreen.classList.remove('hidden');
            studentNameDisplay.textContent = savedCandidate;
            
            const savedTime = sessionStorage.getItem('examTimeSeconds');
            if (savedTime) {
                examTimeSeconds = parseInt(savedTime, 10);
            }
            
            const savedAnswers = sessionStorage.getItem('examAnswers');
            if (savedAnswers) {
                try {
                    examAnswers = JSON.parse(savedAnswers);
                } catch (e) {}
            }
            
            // Re-bind typing listeners to Exam Textarea for subjective exams
            if (examType === 'subjective') {
                answerTextarea.removeEventListener('keydown', recordKeyDown);
                answerTextarea.removeEventListener('keyup', recordKeyUp);
                answerTextarea.addEventListener('keydown', recordKeyDown);
                answerTextarea.addEventListener('keyup', recordKeyUp);
            }
            
            // Re-start countdown from where they left off
            clearInterval(timerInterval);
            startExamCountdown();
            resizeOscilloscope();
            
            logAudit(`Restored active proctored session for candidate '${savedCandidate}'.`, 'info');
        }
    }

    async function loadStudentRoster() {
        if (rosterEndpoint) {
            try {
                const response = await fetch(rosterEndpoint);
                if (!response.ok) throw new Error('Cloud spreadsheet roster blocked or unreachable');
                const data = await response.json();
                if (data.students && Array.isArray(data.students)) {
                    studentRoster = data.students;
                    logAudit(`Loaded ${studentRoster.length} authorized candidates dynamically from cloud sheet!`, 'success');
                    return;
                }
            } catch (err) {
                logAudit('Cloud spreadsheet roster blocked or unreachable. Falling back to local roster.', 'warn');
            }
        }

        try {
            const response = await fetch('roster.json');
            if (!response.ok) throw new Error('Failed to load roster.json');
            const data = await response.json();
            if (data.students && Array.isArray(data.students)) {
                studentRoster = data.students;
                logAudit(`Loaded ${studentRoster.length} authorized candidates from serverless roster.json database.`, 'success');
            }
        } catch (err) {
            // Local file system fallback if local roster.json fetch is blocked by CORS policy locally
            studentRoster = [
                { "name": "Aarav Sharma", "passcode": "aarav123" },
                { "name": "Diya Patel", "passcode": "diya2026" },
                { "name": "Vihaan Reddy", "passcode": "vihaan99" },
                { "name": "Ananya Iyer", "passcode": "ananya88" },
                { "name": "Kabir Malhotra", "passcode": "kabir77" },
                { "name": "Ishaan Gupta", "passcode": "ishaan55" },
                { "name": "Riya Sen", "passcode": "riya101" },
                { "name": "Arjun Verma", "passcode": "arjun22" },
                { "name": "Meera Nair", "passcode": "meera44" },
                { "name": "Sai Krishna", "passcode": "sai33" }
            ];
            logAudit('Using secure local roster fallback for offline desktop operations.', 'info');
        }
    }

    function renderScheduledExamsSidebar() {
        const scheduledList = document.getElementById('scheduled-exams-list');
        if (!scheduledList) return;
        
        if (scheduledExams.length === 0) {
            scheduledList.innerHTML = `<div class="no-exams-msg"><i class="fa-solid fa-calendar-xmark"></i> No test available</div>`;
            return;
        }
        
        scheduledList.innerHTML = "";
        scheduledExams.forEach((exam, idx) => {
            const releaseDate = exam.releaseTime ? new Date(exam.releaseTime) : null;
            const now = new Date();
            const isReleased = !releaseDate || now >= releaseDate;
            
            const card = document.createElement('div');
            card.className = `scheduled-item clickable ${isReleased ? "" : "locked"} ${idx === selectedExamIndex ? "selected-exam" : ""}`;
            
            const dotOrLock = document.createElement('span');
            if (isReleased) {
                dotOrLock.className = "pulse-green";
            } else {
                dotOrLock.innerHTML = `<i class="fa-solid fa-lock"></i>`;
            }
            
            const info = document.createElement('div');
            info.className = "scheduled-item-info";
            
            const cat = document.createElement('span');
            cat.className = "scheduled-cat";
            cat.textContent = (exam.examCategory || "GENERAL").toUpperCase();
            
            const title = document.createElement('span');
            title.className = "scheduled-title";
            title.textContent = exam.examTitle;
            
            info.appendChild(cat);
            info.appendChild(title);
            
            card.appendChild(dotOrLock);
            card.appendChild(info);
            
            if (!isReleased) {
                const padlockIcon = document.createElement('i');
                padlockIcon.className = "fa-solid fa-lock";
                card.appendChild(padlockIcon);
            }
            
            card.addEventListener('click', () => {
                if (idx !== selectedExamIndex) {
                    selectedExamIndex = idx;
                    renderScheduledExamsSidebar();
                    loadSelectedExam(selectedExamIndex);
                }
            });
            
            scheduledList.appendChild(card);
        });
    }

    function loadSelectedExam(examIdx) {
        if (releaseInterval) {
            clearInterval(releaseInterval);
            releaseInterval = null;
        }
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        
        const config = scheduledExams[examIdx];
        if (!config) return;
        
        examType = config.examType || "subjective";
        examTitle = config.examTitle || "MID-TERM CORE ASSESSMENT";
        examPassword = config.examPassword || "admin123";
        
        const examCategory = config.examCategory || "CYBERSECURITY";
        const rawQuestions = config.questions || [];
        examQuestions = rawQuestions;
        
        // Update dynamic category badge
        const categoryBadge = document.getElementById('exam-category-badge');
        if (categoryBadge) {
            categoryBadge.textContent = examCategory.toUpperCase();
        }
        
        const emptyStateCard = document.getElementById('exam-terminal-empty-state');
        const questionContainer = document.querySelector('.question-container');
        const examActions = document.querySelector('.exam-actions');
        const releaseCountdownEl = document.getElementById('radar-release-countdown');
        const releaseDescEl = document.getElementById('radar-release-desc');
        
        const releaseDate = config.releaseTime ? new Date(config.releaseTime) : null;
        const now = new Date();
        const isReleased = !releaseDate || now >= releaseDate;
        
        if (examQuestions.length === 0) {
            if (emptyStateCard) emptyStateCard.classList.remove('hidden');
            if (questionContainer) questionContainer.classList.add('hidden');
            if (examActions) examActions.classList.add('hidden');
            if (releaseCountdownEl) releaseCountdownEl.textContent = "AWAITING DISPATCH";
            if (releaseDescEl) releaseDescEl.textContent = "No assessment questions loaded in configuration. Please release exam sheet.";
            
            countdownTimer.textContent = "00:00";
            document.querySelector('.timer-label').textContent = 'NO EXAM ACTIVE';
            document.querySelector('.exam-title-area h2').textContent = examTitle;
            
            logAudit(`Exam '${examTitle}' loaded with empty question set.`, 'info');
        } else if (!isReleased) {
            if (emptyStateCard) emptyStateCard.classList.remove('hidden');
            if (questionContainer) questionContainer.classList.add('hidden');
            if (examActions) examActions.classList.add('hidden');
            if (releaseDescEl) {
                releaseDescEl.textContent = `This assessment is locked and scheduled to release on ${releaseDate.toLocaleDateString()} at ${releaseDate.toLocaleTimeString()}.`;
            }
            
            countdownTimer.textContent = "00:00";
            document.querySelector('.timer-label').textContent = 'EXAM LOCKED';
            document.querySelector('.exam-title-area h2').textContent = examTitle;
            
            releaseInterval = setInterval(() => {
                const diffMs = releaseDate - new Date();
                
                if (diffMs <= 0) {
                    clearInterval(releaseInterval);
                    releaseInterval = null;
                    logAudit(`Scheduled release time reached for exam '${examTitle}'! Dispatched.`, 'success');
                    renderScheduledExamsSidebar();
                    loadSelectedExam(selectedExamIndex);
                } else {
                    const totalSec = Math.floor(diffMs / 1000);
                    const hours = Math.floor(totalSec / 3600);
                    const minutes = Math.floor((totalSec % 3600) / 60);
                    const seconds = totalSec % 60;
                    
                    const hoursStr = hours > 0 ? `${hours.toString().padStart(2, '0')}:` : "";
                    if (releaseCountdownEl) {
                        releaseCountdownEl.textContent = `EXAM RELEASES IN: ${hoursStr}${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
                    }
                }
            }, 1000);
            
            logAudit(`Exam '${examTitle}' is currently locked. Scheduled release countdown active.`, 'info');
        } else {
            if (emptyStateCard) emptyStateCard.classList.add('hidden');
            if (questionContainer) questionContainer.classList.remove('hidden');
            if (examActions) examActions.classList.remove('hidden');
            
            examAnswers = new Array(examQuestions.length).fill(null).map(() => examType === "subjective" ? "" : null);
            
            examTimeMinutes = config.durationMinutes || 15;
            examTimeSeconds = examTimeMinutes * 60;
            
            const minutes = Math.floor(examTimeSeconds / 60);
            const seconds = examTimeSeconds % 60;
            countdownTimer.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            
            document.querySelector('.exam-title-area h2').textContent = examTitle;
            document.querySelector('.timer-label').textContent = 'SHIELD ACTIVE';
            
            const dotsContainer = document.querySelector('.carousel-nav-dots');
            if (dotsContainer) {
                dotsContainer.innerHTML = "";
                for (let idx = 0; idx < examQuestions.length; idx++) {
                    const dotSpan = document.createElement('span');
                    dotSpan.className = idx === 0 ? 'dot active' : 'dot';
                    dotsContainer.appendChild(dotSpan);
                }
            }
            
            navigateQuestion(0);
            
            // Start the exam countdown timer if the student is logged in
            if (!examScreen.classList.contains('hidden')) {
                startExamCountdown();
            }
            
            logAudit(`Exam '${examTitle}' loaded and unlocked successfully.`, 'success');
        }
    }


    // Trigger dynamic startup configuration loading
    loadExamConfiguration();

    // --- 1. STAGE 1: INGRESS BIOMETRIC LOGIN CONTROLLER ---

    // Bind Timing Recorders to Login Credentials Fields
    [ingressUsername, ingressPassword].forEach(input => {
        input.addEventListener('keydown', recordKeyDown);
        input.addEventListener('keyup', recordKeyUp);
    });

    // Ingress Submission Auth Click
    btnIngressLogin.addEventListener('click', (e) => {
        e.preventDefault();
        
        const username = ingressUsername.value.trim();
        const password = ingressPassword.value.trim();
        
        if (!username || !password) {
            triggerIngressViolation('PLEASE FILL IN ALL CREDENTIAL FIELDS.', 'violation');
            return;
        }

        // 1. Locate student in the loaded roster (case-insensitive name check)
        const student = studentRoster.find(s => s.name.trim().toLowerCase() === username.toLowerCase());
        
        if (!student) {
            triggerIngressViolation('ACCESS DENIED: CANDIDATE NOT REGISTERED IN EXAM ROSTER.', 'violation');
            ingressUsername.value = '';
            ingressPassword.value = '';
            keystrokeHistory = [];
            for (const k in activeKeys) delete activeKeys[k];
            logAudit(`Blocked login attempt: '${username}' is not on the authorized roster.`, 'danger');
            return;
        }

        // 2. Validate passcode matching for this student
        if (password !== student.passcode) {
            triggerIngressViolation('ACCESS DENIED: INVALID SECURE CIPHER KEY.', 'violation');
            ingressPassword.value = '';
            keystrokeHistory = [];
            for (const k in activeKeys) delete activeKeys[k];
            logAudit(`Blocked login attempt: Incorrect passcode entered for candidate '${username}'.`, 'danger');
            return;
        }

        const finalName = student.name;

        // Run timing evaluation on login input speeds
        const biometricResult = evaluateLoginBiometrics();
        
        if (biometricResult.isBot) {
            triggerIngressViolation('ACCESS DENIED: ROBOTIC LOGIN BIOMETRICS TRIGGERED.', 'violation');
            ingressUsername.value = '';
            ingressPassword.value = '';
            keystrokeHistory = [];
            for (const k in activeKeys) delete activeKeys[k];
            logAudit('Blocked automated Ingress login attempt.', 'danger');
        } else {
            // Success! Enter proctor assessment
            ingressAlertStrip.style.background = 'rgba(57, 255, 20, 0.08)';
            ingressAlertStrip.style.borderBottomColor = 'var(--neon-green)';
            ingressAlertText.textContent = 'IDENTITY VERIFIED. ENGAGING EXAM SECURE TERMINAL...';
            ingressAlertText.style.color = 'var(--neon-green)';
            
            // Lock fields during transitions
            ingressUsername.disabled = true;
            ingressPassword.disabled = true;
            btnIngressLogin.disabled = true;
            
            setTimeout(() => {
                // Transition screens
                loginScreen.classList.add('hidden');
                examScreen.classList.remove('hidden');
                
                // Set name dynamically
                studentNameDisplay.textContent = finalName;
                
                // Reset keystroke logs for a fresh exam baseline
                keystrokeHistory = [];
                for (const k in activeKeys) delete activeKeys[k];
                totalKeystrokes = 0;
                
                // Set baseline typing time
                lastKeydownTime = performance.now();
                
                // Clear and bind timing listeners to Exam Textarea
                answerTextarea.addEventListener('keydown', recordKeyDown);
                answerTextarea.addEventListener('keyup', recordKeyUp);
                
                // Print proctor console log
                logAudit(`Exam session initiated. Proctor Shield locked on Candidate '${finalName}'.`, 'success');
                
                // Start countdown
                startExamCountdown();
                
                // Save session credentials
                sessionStorage.setItem('secureCandidate', finalName);
                sessionStorage.setItem('examAnswers', JSON.stringify(examAnswers));
                sessionStorage.setItem('examTimeSeconds', examTimeSeconds);
                
                // Trigger canvas redraws
                resizeOscilloscope();
            }, 1500);
        }
    });

    function evaluateLoginBiometrics() {
        if (keystrokeHistory.length < 4) {
            return { isBot: false };
        }
        const intervals = [];
        for (let i = 0; i < keystrokeHistory.length - 1; i++) {
            intervals.push(keystrokeHistory[i+1].press - keystrokeHistory[i].press);
        }
        const avgInterval = intervals.length > 0 ? (intervals.reduce((a, b) => a + b, 0) / intervals.length) : 0.0;
        const stdDev = calculateStdDev(intervals);
        
        // Bot criteria: Extremely fast, highly consistent (low standard deviation)
        const isBot = avgInterval < 50.0 && stdDev < 12.0;
        return { isBot };
    }

    function triggerIngressViolation(alertMsg, status) {
        if (status === 'violation') {
            ingressAlertStrip.classList.add('violation');
            ingressAlertStrip.style.animation = 'none';
            ingressAlertStrip.offsetHeight; // Reflow
            ingressAlertStrip.style.animation = 'flash-red-border 1.5s infinite alternate, shake-alert 0.3s ease';
        } else {
            ingressAlertStrip.classList.remove('violation');
            ingressAlertStrip.style.animation = 'none';
        }
        ingressAlertText.textContent = alertMsg;
    }

    // --- 2. STAGE 2: EXAM TIMERS COUNTDOWN ---
    let examTimeSeconds = 900;
    let timerInterval;

    function startExamCountdown() {
        if (timerInterval) clearInterval(timerInterval);
        
        // Prevent ticking if current exam is locked or empty
        const config = scheduledExams[selectedExamIndex];
        if (!config) return;
        const releaseDate = config.releaseTime ? new Date(config.releaseTime) : null;
        const now = new Date();
        const isReleased = !releaseDate || now >= releaseDate;
        if (!isReleased || config.questions?.length === 0) return;
        
        timerInterval = setInterval(() => {
            if (isSimulating) return;
            examTimeSeconds--;
            
            const minutes = Math.floor(examTimeSeconds / 60);
            const seconds = examTimeSeconds % 60;
            
            countdownTimer.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            
            // Glow neon red if less than 2 minutes remain
            if (examTimeSeconds <= 120) {
                countdownTimer.parentElement.classList.add('warning');
                document.querySelector('.timer-label').textContent = 'TIMER EXPIRED CRITICAL';
            }
            
            // Save remaining time to sessionStorage
            sessionStorage.setItem('examTimeSeconds', examTimeSeconds);
            
            if (examTimeSeconds <= 0) {
                clearInterval(timerInterval);
                logAudit('EXAM TIME IS EXPIRED. LOCKING INPUT SHEET.', 'danger');
                submitExam(true); // Auto submit
            }
        }, 1000);
    }

    // --- 3. 3-Strike Proctor Rules & Warnings Overlay ---

    function registerSuspiciousStrike(reason) {
        if (isSimulating || examScreen.classList.contains('hidden') || resultsModal.classList.contains('active')) return;
        
        suspiciousStrikes++;
        logAudit(`INFRACTION TRIGGERED: ${reason} (Strike ${suspiciousStrikes} of 3)`, 'danger');
        
        // Update suspicion metrics in the background (so results modal operates correctly)
        updateSuspicionScore(3);
        
        if (suspiciousStrikes < 3) {
            showStrikeWarningPopup(suspiciousStrikes, reason);
        } else {
            terminateExamSessionDueToViolations();
        }
    }

    // Strike 1 & 2 Warning Modal overlay
    function showStrikeWarningPopup(strike, reason) {
        warningStrikeTitle.textContent = `SUSPICIOUS ACTIVITY DETECTED (STRIKE ${strike} OF 3)`;
        warningStrikeDesc.textContent = `The proctor AI proctoring system has flagged a security policy violation: "${reason}". Focus switches, copy actions, and robotic timing patterns are strictly prohibited.`;
        
        triggerProctorViolation(`WARNING: PROCTOR INFRACTION DETECTED (${strike}/3)`, 0);
        
        // Temporarily pause exam textarea inputs
        answerTextarea.disabled = true;
        isSimulating = true;
        
        suspicionWarningOverlay.classList.add('active');
        
        logAudit(`Suspicious activity warning modal shown for Strike ${strike}. Exam paused.`, 'warn');
    }

    // Acknowledge Warning popup click
    warningBtnClose.addEventListener('click', () => {
        suspicionWarningOverlay.classList.remove('active');
        
        // Restore exam controls
        answerTextarea.disabled = false;
        isSimulating = false;
        
        // Reset warnings bar
        proctorAlertStrip.classList.remove('violation');
        proctorAlertStrip.style.animation = 'none';
        proctorAlertText.textContent = 'SECURE EXAMINATION PORTAL ACTIVE. MONITORING RHYTHM IN PROGRESS.';
        
        // Restore focus
        answerTextarea.focus();
        
        logAudit('Candidate acknowledged security warning. Exam session unlocked.', 'info');
    });

    // Strike 3 Permanent Termination Lock
    function terminateExamSessionDueToViolations() {
        clearInterval(timerInterval);
        
        // Lock exam input sheets completely
        answerTextarea.disabled = true;
        btnPrev.disabled = true;
        btnNext.disabled = true;
        btnSubmit.disabled = true;
        isSimulating = true;
        
        triggerProctorViolation('CRITICAL SECURITY BREACH: EXAM SHEET PERMANENTLY LOCKED', 0);
        logAudit('PERMANENT ACCESS BLOCK: Candidate terminated due to 3 suspicious strikes.', 'danger');
        
        // Alert notification prompt
        alert("SECURITY SHIELD BREACHED!\n\nThis examination session has been permanently locked and terminated due to repeated proctoring violations (3 suspicious strikes logged).\n\nYour inputs are saved and proctors have been notified.");
        
        // Force submit
        submitExam(true);
    }

    // --- 4. Interceptors (Cheating Locks) ---
    
    // A. Disable Context Right-Click menu
    document.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (!examScreen.classList.contains('hidden') && !suspicionWarningOverlay.classList.contains('active')) {
            triggerProctorViolation('RIGHT-CLICK ATTEMPT INTERCEPTED & BLOCKED', 0);
            logAudit('Context menu disabled by proctor protocol.', 'warn');
        }
    });

    // C. Copy-Paste Interception inside Answer Sheet
    answerTextarea.addEventListener('paste', (e) => {
        e.preventDefault(); // Stop paste!
        blockedPastes++;
        telPastes.textContent = blockedPastes;
        
        logAudit('Blocked clipboard paste action into exam terminal.', 'danger');
        registerSuspiciousStrike("Copy-paste attempt inside exam sheet.");
    });

    // D. Intercept Ctrl + V shortcuts
    answerTextarea.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
            e.preventDefault();
            blockedPastes++;
            telPastes.textContent = blockedPastes;
            
            logAudit('Blocked Ctrl+V keyboard paste shortcut.', 'danger');
            registerSuspiciousStrike("Ctrl+V keyboard paste shortcut.");
        }
    });

    // Bypass false positive defocus strikes on page reload/unload transitions
    window.addEventListener('beforeunload', () => {
        isUnloadingPage = true;
        // If candidate decides to stay on the page (clicks Cancel on reload prompt), reset the state after 1 second
        setTimeout(() => {
            isUnloadingPage = false;
        }, 1000);
    });

    // E. Visibility Defocus Blocker (Tab switching / Minimizing Browser)
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            if (isUnloadingPage || isConfirmingSubmission || isSimulating || examScreen.classList.contains('hidden') || suspicionWarningOverlay.classList.contains('active')) return;
            tabSwitches++;
            telTabSwitches.textContent = tabSwitches;
            
            logAudit('Defocus Event: Candidate switched tabs or minimized the browser.', 'danger');
            registerSuspiciousStrike("Tab switched / Browser minimized.");
        }
    });

    // F. Sudden Text Insertion Detector (Catch Drag-and-Drop or external inputs)
    answerTextarea.addEventListener('input', (e) => {
        const currentLength = answerTextarea.value.length;
        const diff = currentLength - previousTextLength;
        charCounter.textContent = `${currentLength} Characters Typed`;
        
        // If length grows suddenly (e.g. >10 characters) in a single input tick without physical keys logged
        if (diff > 10 && !isSimulating) {
            // Revert changes
            answerTextarea.value = answerTextarea.value.substring(0, previousTextLength);
            blockedPastes++;
            telPastes.textContent = blockedPastes;
            
            logAudit('Blocked sudden large text insertion (potential drag/clipboard hack).', 'danger');
            registerSuspiciousStrike("Sudden programmatic text block insertion.");
        } else {
            previousTextLength = currentLength;
            if (examType === 'subjective') {
                examAnswers[currentQuestionIndex] = answerTextarea.value;
                sessionStorage.setItem('examAnswers', JSON.stringify(examAnswers));
            }
        }
    });

    // G. Inactivity Checker (20 seconds idle proctor alert)
    setInterval(() => {
        if (isSimulating || examScreen.classList.contains('hidden') || suspicionWarningOverlay.classList.contains('active')) return;
        const idleTime = performance.now() - lastKeydownTime;
        if (idleTime > 20000) { // 20 seconds
            if (!inactivityLogged && answerTextarea.value.length > 0) {
                inactivityIndicator.className = 'text-yellow';
                inactivityIndicator.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i> Idle (20s)';
                logAudit('Student is inactive for over 20 seconds.', 'warn');
                inactivityLogged = true;
            }
        }
    }, 1000);

    // --- 5. Biometric Keystroke Dynamics Logging ---
    
    function recordKeyDown(e) {
        if (isSimulating) return;
        
        const key = e.key;
        if (e.repeat) return; // Ignore auto-repeat hold triggers
        
        // Reset Inactivity Timer
        lastKeydownTime = performance.now();
        if (inactivityLogged) {
            inactivityIndicator.className = 'text-green';
            inactivityIndicator.innerHTML = '<i class="fa-solid fa-circle-check"></i> Active';
            logAudit('Student active typing resumed.', 'info');
            inactivityLogged = false;
        }
        
        activeKeys[key] = performance.now();
        totalKeystrokes++;
    }

    function recordKeyUp(e) {
        if (isSimulating) return;
        
        const key = e.key;
        const releaseTime = performance.now();
        
        if (activeKeys[key] !== undefined) {
            const pressTime = activeKeys[key];
            delete activeKeys[key];
            
            keystrokeHistory.push({
                key: key,
                press: pressTime,
                release: releaseTime
            });
            
            // Only evaluate dynamics if proctored exam is active
            if (!examScreen.classList.contains('hidden')) {
                evaluateTypingDynamics();
            }
        }
    }

    // Standard deviation metrics calculator
    function calculateStdDev(values) {
        if (values.length < 2) return 0.0;
        const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
        const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / (values.length - 1);
        return Math.sqrt(variance);
    }

    // Biometric dynamics evaluator
    function evaluateTypingDynamics() {
        if (keystrokeHistory.length < 2) return;
        
        const dwellTimes = [];
        keystrokeHistory.forEach(k => {
            dwellTimes.push(k.release - k.press);
        });

        const intervals = [];
        for (let i = 0; i < keystrokeHistory.length - 1; i++) {
            intervals.push(keystrokeHistory[i+1].press - keystrokeHistory[i].press);
        }

        const totalKeys = keystrokeHistory.length;
        const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
        const stdDev = calculateStdDev(intervals);
        const pauses = intervals.filter(v => v > 600.0).length;
        const backspaces = keystrokeHistory.filter(k => k.key === 'Backspace').length;

        // Draw timing pulse line on oscilloscope
        const lastInterval = intervals[intervals.length - 1];
        const lastDwell = dwellTimes[dwellTimes.length - 1];
        drawOscilloscopeLine(lastDwell, lastInterval);

        // Speed WPM Estimation
        const startTime = keystrokeHistory[0].press;
        const lastKey = keystrokeHistory[keystrokeHistory.length - 1];
        const endTime = lastKey.release !== undefined ? lastKey.release : lastKey.press;
        let durationMs = endTime - startTime;
        if (durationMs <= 0) durationMs = 1.0;
        
        const wpm = Math.round(((totalKeys / 5.0) / (durationMs / 60000.0)) * 10) / 10;

        // Update telemetry monitors
        telSpeed.textContent = `${wpm} WPM`;
        telJitter.textContent = `${Math.round(stdDev)} ms`;
        telPauses.textContent = pauses;
        telBackspaces.textContent = backspaces;

        // Proctor Detection rules
        // Rule A: Robotic Typing (Extremely fast uniform typing interval)
        if (avgInterval < 50.0 && stdDev < 12.0 && totalKeys >= 4) {
            if (!flags.robotic) {
                flags.robotic = true;
                registerSuspiciousStrike("Robotic typing rhythm detected.");
            }
        }

        // Rule B: Flawless rhythm (No typing pauses on long entries)
        if (pauses === 0 && totalKeys > 30) {
            if (!flags.noPauses) {
                flags.noPauses = true;
                registerSuspiciousStrike("Constant keypresses with zero cognitive pauses.");
            }
        }

        // Rule C: Insane Keyboard speed
        if (wpm > 120.0 && totalKeys > 12) {
            if (!flags.highSpeed) {
                flags.highSpeed = true;
                registerSuspiciousStrike("Inhuman typing velocity exceeded 120 WPM.");
            }
        }
    }

    // --- 6. Suspicion Dials & Scores Mechanics ---
    function updateSuspicionScore(points) {
        suspicionScore = Math.min(suspicionScore + points, 10);
        
        const offset = 251.2 - (251.2 * suspicionScore / 10);
        suspicionCircle.style.strokeDashoffset = offset;
        suspicionScoreText.textContent = suspicionScore;

        const radialGauge = document.querySelector('.radial-gauge');
        radialGauge.className = 'radial-gauge';
        
        if (suspicionScore < 3) {
            radialGauge.classList.add('violation-low');
            suspicionScoreText.style.color = 'var(--text-primary)';
        } else if (suspicionScore < 6) {
            radialGauge.classList.add('violation-mid');
            suspicionScoreText.style.color = 'var(--neon-yellow)';
        } else {
            radialGauge.classList.add('violation-high');
            suspicionScoreText.style.color = 'var(--neon-red)';
            triggerProctorViolation('CRITICAL ALERT: COGNITIVE EXAM VERDICT SUSPICIOUS', 5000);
        }

        const confidence = Math.max(100 - (suspicionScore * 10), 0);
        confidencePercentage.textContent = `${confidence}%`;
        confidenceFill.style.width = `${confidence}%`;

        confidenceFill.className = 'confidence-fill';
        if (confidence > 70) {
            confidenceFill.classList.add('bg-neon-green');
            confidencePercentage.className = 'text-green';
        } else if (confidence >= 40) {
            confidenceFill.classList.add('bg-neon-yellow');
            confidencePercentage.className = 'text-yellow';
        } else {
            confidenceFill.classList.add('bg-neon-red');
            confidencePercentage.className = 'text-neon-red';
        }
    }

    function triggerProctorViolation(alertMsg, duration) {
        clearTimeout(proctorAlertTimeout);
        proctorAlertStrip.classList.add('violation');
        proctorAlertText.textContent = alertMsg;
        
        proctorAlertStrip.style.animation = 'none';
        proctorAlertStrip.offsetHeight; // Reflow
        proctorAlertStrip.style.animation = 'flash-red-border 1.5s infinite alternate, shake-alert 0.3s ease';

        if (duration > 0) {
            proctorAlertTimeout = setTimeout(() => {
                proctorAlertStrip.classList.remove('violation');
                proctorAlertStrip.style.animation = 'none';
                proctorAlertText.textContent = 'SECURE EXAMINATION PORTAL ACTIVE. MONITORING RHYTHM IN PROGRESS.';
            }, duration);
        }
    }

    let proctorAlertTimeout;
    
    function logAudit(message, type) {
        const time = new Date().toTimeString().split(' ')[0];
        const line = document.createElement('p');
        line.className = `feed-line line-${type}`;
        line.textContent = `[${time}] [${type.toUpperCase()}] ${message}`;
        auditFeedConsole.appendChild(line);
        auditFeedConsole.scrollTop = auditFeedConsole.scrollHeight;
    }

    // --- 7. Oscilloscope Visual Grapher ---
    let oscPoints = [];
    const maxOscPoints = 30;

    function drawOscilloscopeGrid() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.04)';
        ctx.lineWidth = 1;
        
        const spacing = 15;
        for (let x = 0; x < canvas.width; x += spacing) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
            ctx.stroke();
        }
        for (let y = 0; y < canvas.height; y += spacing) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }
    }

    function drawOscilloscopeLine(dwell, gap) {
        const mappedHeight = Math.max(Math.min(canvas.height - (dwell / 4), canvas.height - 10), 10);
        oscPoints.push(mappedHeight);
        if (oscPoints.length > maxOscPoints) {
            oscPoints.shift();
        }

        drawOscilloscopeGrid();

        ctx.beginPath();
        ctx.strokeStyle = suspicionScore >= 6 ? 'var(--neon-red)' : 'var(--neon-cyan)';
        ctx.lineWidth = 2.5;
        ctx.shadowBlur = 6;
        ctx.shadowColor = suspicionScore >= 6 ? 'var(--neon-red)' : 'var(--neon-cyan)';

        const stepX = canvas.width / (maxOscPoints - 1);
        for (let i = 0; i < oscPoints.length; i++) {
            const x = i * stepX;
            const y = oscPoints[i];
            
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        }
        ctx.stroke();
        ctx.shadowBlur = 0; // Reset
    }

    // --- 8. Question Slider Carousel ---
    function navigateQuestion(nextIndex) {
        if (examType === 'subjective') {
            examAnswers[currentQuestionIndex] = answerTextarea.value;
        }
        
        currentQuestionIndex = nextIndex;
        
        // Dynamic Answering Viewport Selector
        if (examType === 'subjective') {
            document.getElementById('subjective-wrapper').classList.remove('hidden');
            document.getElementById('mcq-wrapper').classList.add('hidden');
            
            answerTextarea.value = examAnswers[currentQuestionIndex] || "";
            previousTextLength = answerTextarea.value.length;
            charCounter.textContent = `${answerTextarea.value.length} Characters Typed`;
            
            keystrokeHistory = [];
            for (const k in activeKeys) delete activeKeys[k];
            
            questionText.textContent = examQuestions[currentQuestionIndex] || "";
        } else {
            document.getElementById('subjective-wrapper').classList.add('hidden');
            document.getElementById('mcq-wrapper').classList.remove('hidden');
            
            const questionData = examQuestions[currentQuestionIndex] || {};
            questionText.textContent = questionData.text || "";
            
            // Build Dynamic MCQ Radio Card Options
            const optionsList = document.getElementById('mcq-options-list');
            optionsList.innerHTML = "";
            const options = questionData.options || [];
            
            options.forEach((optText, optIdx) => {
                const card = document.createElement('div');
                card.className = 'mcq-option-card';
                if (examAnswers[currentQuestionIndex] === optIdx) {
                    card.classList.add('selected');
                }
                
                const radio = document.createElement('div');
                radio.className = 'mcq-option-radio';
                
                const text = document.createElement('span');
                text.className = 'mcq-option-text';
                text.textContent = optText;
                
                card.appendChild(radio);
                card.appendChild(text);
                
                card.addEventListener('click', () => {
                    const siblings = optionsList.querySelectorAll('.mcq-option-card');
                    siblings.forEach(sib => sib.classList.remove('selected'));
                    
                    card.classList.add('selected');
                    examAnswers[currentQuestionIndex] = optIdx;
                    
                    logAudit(`Selected MCQ Option ${optIdx + 1} for Question ${currentQuestionIndex + 1}.`, 'info');
                });
                
                optionsList.appendChild(card);
            });
        }

        questionNumberLabel.textContent = `QUESTION ${currentQuestionIndex + 1} OF ${examQuestions.length}`;
        btnPrev.disabled = currentQuestionIndex === 0;
        
        if (currentQuestionIndex === examQuestions.length - 1) {
            btnNext.innerHTML = 'REVIEW SHEETS <i class="fa-solid fa-arrow-right-long"></i>';
        } else {
            btnNext.innerHTML = 'NEXT QUESTION <i class="fa-solid fa-arrow-right-long"></i>';
        }

        // Update nav dots classes dynamically
        const dots = document.querySelectorAll('.carousel-nav-dots .dot');
        dots.forEach((dot, idx) => {
            dot.className = idx === currentQuestionIndex ? 'dot active' : 'dot';
        });
        
        logAudit(`Navigated to assessment question ${currentQuestionIndex + 1}.`, 'info');
    }

    btnPrev.addEventListener('click', () => {
        if (currentQuestionIndex > 0) {
            navigateQuestion(currentQuestionIndex - 1);
        }
    });

    btnNext.addEventListener('click', () => {
        if (currentQuestionIndex < examQuestions.length - 1) {
            navigateQuestion(currentQuestionIndex + 1);
        } else {
            logAudit('Exams terminal sheets check completed.', 'info');
            alert("All answers save confirmed. Click 'SUBMIT EXAM SHEET' to complete proctor analysis.");
        }
    });

    // --- 9. Proctor Submit Modal Overlay ---
    btnSubmit.addEventListener('click', () => {
        isConfirmingSubmission = true;
        const confirmSubmit = confirm("ARE YOU SURE YOU WANT TO SUBMIT YOUR EXAM SHEET?\n\nThis will lock your responses and transmit your biometric session profile for proctor evaluation. This action cannot be undone.\n\nClick 'OK' to submit, or 'Cancel' to return to your exam.");
        
        if (confirmSubmit) {
            isConfirmingSubmission = false;
            submitExam(false);
        } else {
            // Use 250ms delay to let the browser focus/blur events settle after dialog close
            setTimeout(() => {
                isConfirmingSubmission = false;
                if (examType === 'subjective') {
                    answerTextarea.focus();
                }
            }, 250);
            logAudit('Candidate cancelled manual exam submission and returned to exam sheet.', 'info');
        }
    });

    function submitExam(isAutoSubmit) {
        if (examType === 'subjective') {
            examAnswers[currentQuestionIndex] = answerTextarea.value;
        }

        logAudit(`Exam submission triggered. ${isAutoSubmit ? "[AUTO-SUBMIT]" : "[STUDENT ACTION]"}`, 'success');
        
        const attemptedCount = examAnswers.filter(ans => ans !== "" && ans !== null).length;
        
        // Populate Attempted Counts
        document.getElementById('modal-attempted-count').textContent = `${attemptedCount} / ${examQuestions.length}`;
        
        // Calculate Scored Marks if it's an MCQ exam
        const scoreRowElement = document.getElementById('modal-score-row');
        if (examType === 'mcq') {
            let correctCount = 0;
            examQuestions.forEach((q, idx) => {
                if (q.correctOption !== undefined && examAnswers[idx] === q.correctOption) {
                    correctCount++;
                }
            });
            document.getElementById('modal-score-count').textContent = `${correctCount} / ${examQuestions.length} (${Math.round((correctCount / examQuestions.length) * 100)}%)`;
            scoreRowElement.classList.remove('hidden');
        } else {
            scoreRowElement.classList.add('hidden');
        }

        resultsModal.classList.add('active');
    }

    // Modal Close RETAKE Button (Transitions back to login ingress stage)
    modalBtnClose.addEventListener('click', () => {
        resultsModal.classList.remove('active');
        examScreen.classList.add('hidden');
        loginScreen.classList.remove('hidden');
        
        // Reset Ingress elements
        ingressUsername.value = '';
        ingressPassword.value = '';
        ingressUsername.disabled = false;
        ingressPassword.disabled = false;
        btnIngressLogin.disabled = false;
        
        triggerIngressViolation('INGRESS SHIELD ENGAGED. AWAITING BIOMETRIC SIGNATURE.', '');
        ingressAlertStrip.style.background = 'rgba(0, 240, 255, 0.05)';
        ingressAlertStrip.style.borderBottomColor = 'rgba(0, 240, 255, 0.2)';
        ingressAlertText.style.color = 'var(--text-primary)';
        
        // Stop timer
        clearInterval(timerInterval);
        countdownTimer.parentElement.classList.remove('warning');
        document.querySelector('.timer-label').textContent = 'SHIELD ACTIVE';
        
        // Reset biometrics metrics & unlocks inputs
        answerTextarea.value = "";
        answerTextarea.disabled = false;
        
        btnPrev.disabled = true;
        btnNext.disabled = false;
        btnSubmit.disabled = false;
        
        previousTextLength = 0;
        charCounter.textContent = '0 Characters Typed';
        
        keystrokeHistory = [];
        for (const k in activeKeys) delete activeKeys[k];
        
        suspicionScore = 0;
        suspiciousStrikes = 0;
        tabSwitches = 0;
        blockedPastes = 0;
        totalKeystrokes = 0;
        lastKeydownTime = performance.now();
        inactivityLogged = false;
        
        flags.robotic = false;
        flags.noPauses = false;
        flags.highSpeed = false;
        
        updateSuspicionScore(0);
        telSpeed.textContent = '0 WPM';
        telJitter.textContent = '0 ms';
        telPauses.textContent = '0';
        telBackspaces.textContent = '0';
        telTabSwitches.textContent = '0';
        telPastes.textContent = '0';
        
        currentQuestionIndex = 0;

        // Clear warning modal
        suspicionWarningOverlay.classList.remove('active');

        // Clear audit logs
        auditFeedConsole.innerHTML = `
            <p class="feed-line line-info">[SYSTEM] AI cognitive shields enabled...</p>
            <p class="feed-line line-info">[SYSTEM] Focus tracking active...</p>
            <p class="feed-line line-info">[SYSTEM] Copy-paste interception live...</p>
        `;
        
        isSimulating = false;

        // Clear sessionStorage keys on log out / evaluation reset
        sessionStorage.removeItem('secureCandidate');
        sessionStorage.removeItem('examTimeSeconds');
        sessionStorage.removeItem('examAnswers');

        // Re-load fresh config to restore state
        loadExamConfiguration();
    });

    // Sidebar Sign Out Button click handler
    btnSidebarLogout.addEventListener('click', (e) => {
        e.preventDefault();
        
        const confirmLogout = confirm("ARE YOU SURE YOU WANT TO SIGN OUT?\n\nYour active proctored session will be terminated and your saved answers will be cleared.");
        if (confirmLogout) {
            // Programmatically trigger reset routine which clears sessions and returns to Ingress
            modalBtnClose.click();
            logAudit('Candidate manually signed out of exam session.', 'warn');
        }
    });



    // --- 11. Falling Matrix Code Canvas animation ---
    function initMatrixCanvas() {
        const canvas = document.getElementById('matrix-canvas');
        const ctx = canvas.getContext('2d');

        function resizeCanvas() {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        }
        window.addEventListener('resize', resizeCanvas);
        resizeCanvas();

        const chars = '01EXAMSECURITYSHIELDPROCTORINGAI01010101';
        const alphabet = chars.split('');
        const fontSize = 13;
        let columns = Math.floor(canvas.width / fontSize);
        if (columns < 50) columns = 50;

        const rainDrops = [];
        for (let x = 0; x < columns; x++) {
            rainDrops[x] = Math.random() * -100;
        }

        function draw() {
            ctx.fillStyle = 'rgba(4, 5, 8, 0.08)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.font = fontSize + 'px monospace';

            for (let i = 0; i < rainDrops.length; i++) {
                const text = alphabet[Math.floor(Math.random() * alphabet.length)];
                
                const colorRand = Math.random();
                if (colorRand > 0.96) {
                    ctx.fillStyle = 'var(--neon-purple)';
                } else if (colorRand > 0.88) {
                    ctx.fillStyle = '#ffffff';
                } else {
                    ctx.fillStyle = 'rgba(0, 240, 255, 0.55)'; // Dimmer cyber cyan for background matrix
                }
                
                ctx.fillText(text, i * fontSize, rainDrops[i] * fontSize);

                if (rainDrops[i] * fontSize > canvas.height && Math.random() > 0.985) {
                    rainDrops[i] = 0;
                }
                rainDrops[i]++;
            }
        }
        setInterval(draw, 35);
    }
});

/* Visual Shake effect when proctor triggers warnings */
const shakeStyle = document.createElement('style');
shakeStyle.innerHTML = `
@keyframes shake-alert {
    0%, 100% { transform: translateX(0); }
    20%, 60% { transform: translateX(-6px); }
    40%, 80% { transform: translateX(6px); }
}
`;
document.head.appendChild(shakeStyle);
