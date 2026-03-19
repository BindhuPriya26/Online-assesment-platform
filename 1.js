
        // Global variables
        let currentUser = null;
        let currentTest = null;
        let webcamStream = null;
        let socket = null;
        let testStartTime = null;
        let timerInterval = null;
        let faceDetectionInterval = null;
        let violations = 0;
        const MAX_VIOLATIONS = 5;
        const TEST_DURATION = 30 * 60; // 30 minutes in seconds

        // Initialize the UI
        function initUI() {
            showSection('loginSection');
            document.getElementById('adminUsername').value = '';
            document.getElementById('adminPassword').value = '';
            document.getElementById('studentUsername').value = '';
            document.getElementById('studentPassword').value = '';
        }

        // Set up event listeners
        function bindEvents() {
            // Tab switching
            document.querySelectorAll('.tab').forEach(tab => {
                tab.addEventListener('click', () => {
                    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                    
                    tab.classList.add('active');
                    document.getElementById(`${tab.dataset.tab}Login`).classList.add('active');
                });
            });

            // Login buttons
            document.getElementById('studentLoginBtn').onclick = () => loginUser('student');
            document.getElementById('adminLoginBtn').onclick = () => loginUser('admin');
            
            // Test buttons
            document.getElementById('startTestBtn').onclick = startNewTest;
            document.getElementById('submitTestBtn').onclick = submitTest;
            document.getElementById('generatePdfBtn').onclick = generatePDF;
            document.getElementById('addQuestionBtn').onclick = addQuestion;
            document.getElementById('deleteQuestionBtn').onclick = deleteQuestion;

            // Logout button
            document.getElementById('logoutBtn').onclick = logoutUser;

            // Forgot password
            document.getElementById('forgotPasswordLink').onclick = () => showSection('forgotPasswordSection');
            document.getElementById('forgotAdminPasswordLink').onclick = () => showSection('forgotPasswordSection');
            document.getElementById('resetPasswordBtn').onclick = resetPassword;
            document.getElementById('backToLogin').onclick = () => showSection('loginSection');

            // Toggle question type fields
            const typeSelect = document.getElementById('questionType');
            typeSelect.addEventListener('change', () => {
                const selected = typeSelect.value;
                document.getElementById('mcqOptions').style.display = selected === 'mcq' ? 'block' : 'none';
                document.getElementById('codingInputs').style.display = selected === 'coding' ? 'block' : 'none';
            });
        }

        // Hide all sections
        function hideAllSections() {
            document.querySelectorAll('.section').forEach(section => {
                section.style.display = 'none';
            });
        }

        // Show a specific section
        function showSection(id) {
            hideAllSections();
            const target = document.getElementById(id);
            if (target) {
                target.style.display = 'block';
            }
            
            if (id === 'adminPanel') {
                updateQuestionBank();
            }
        }

        // Simulated login functionality
        async function loginUser(role) {
            const username = role === 'admin'
                ? document.getElementById('adminUsername').value
                : document.getElementById('studentUsername').value;
            const password = role === 'admin'
                ? document.getElementById('adminPassword').value
                : document.getElementById('studentPassword').value;

            if (!username || !password) {
                alert('Please enter both username and password');
                return;
            }

            // Simulate API call delay
            await new Promise(resolve => setTimeout(resolve, 800));

            // Demo credentials
            if ((role === 'admin' && username === 'admin@example.com' && password === 'admin123') ||
                (role === 'student' && username === 'student@example.com' && password === 'student123')) {
                
                // Simulate user data
                currentUser = {
                    _id: `user_${Math.floor(Math.random() * 1000)}`,
                    username: role === 'admin' ? 'Admin User' : 'Student User',
                    role: role
                };

                // Connect WebSocket
                connectWebSocket();
                
                if (currentUser.role === 'admin') {
                    showAdminPanel();
                } else {
                    showCandidatePanel();
                    document.getElementById('studentName').textContent = currentUser.username;
                    checkPendingTests();
                }
            } else {
                alert('Invalid credentials. Please use the demo credentials provided.');
            }
        }

        // Show admin panel
        function showAdminPanel() {
            showSection('adminPanel');
            document.getElementById('dashboard').style.display = 'block';
            fetchDashboardData();
        }

        // Show candidate panel
        function showCandidatePanel() {
            showSection('candidatePanel');
        }

        // Simulated dashboard data
        function fetchDashboardData() {
            // Simulate API call
            setTimeout(() => {
                updateDashboard({
                    totalUsers: 42,
                    totalTests: 18,
                    totalQuestions: 75,
                    activeTests: 3,
                    activeSessions: [
                        { username: 'John Doe', testName: 'JavaScript Fundamentals', startTime: Date.now() - 15*60000, violations: 1 },
                        { username: 'Jane Smith', testName: 'Web Development Quiz', startTime: Date.now() - 8*60000, violations: 0 },
                        { username: 'Robert Brown', testName: 'Algorithms Test', startTime: Date.now() - 25*60000, violations: 3 }
                    ]
                });
            }, 500);
        }

        // Update dashboard with data
        function updateDashboard(data) {
            document.getElementById('totalUsers').textContent = data.totalUsers;
            document.getElementById('totalTests').textContent = data.totalTests;
            document.getElementById('totalQuestions').textContent = data.totalQuestions;
            document.getElementById('activeTests').textContent = data.activeTests || 0;
            
            if (data.activeSessions && data.activeSessions.length > 0) {
                const sessionsList = document.getElementById('activeSessionsList');
                sessionsList.innerHTML = data.activeSessions.map(session => `
                    <div class="alert ${session.violations > 2 ? 'alert-danger' : 'alert-warning'}">
                        <i class="fas fa-user"></i>
                        <div>
                            <strong>${session.username}</strong> - ${session.testName}
                            <br>Started: ${new Date(session.startTime).toLocaleTimeString()}
                            <br>Violations: ${session.violations}
                        </div>
                    </div>
                `).join('');
            } else {
                document.getElementById('activeSessionsList').innerHTML = `
                    <div class="alert alert-info">
                        <i class="fas fa-info-circle"></i> No active proctoring sessions at the moment.
                    </div>
                `;
            }
        }

        // Simulated question bank
        function updateQuestionBank() {
            // Simulate API call
            setTimeout(() => {
                const questionBank = document.getElementById('questionBank');
                questionBank.innerHTML = `
                    <div class="question-item">
                        <p><strong>What is the output of 2+2 in JavaScript?</strong></p>
                        <p>Type: MCQ | ID: Q1</p>
                    </div>
                    <div class="question-item">
                        <p><strong>Write a function to reverse a string.</strong></p>
                        <p>Type: CODING | ID: Q2</p>
                    </div>
                    <div class="question-item">
                        <p><strong>Explain the concept of closures in JavaScript.</strong></p>
                        <p>Type: TEXT | ID: Q3</p>
                    </div>
                    <div class="question-item">
                        <p><strong>What does CSS stand for?</strong></p>
                        <p>Type: MCQ | ID: Q4</p>
                    </div>
                    <div class="question-item">
                        <p><strong>Write a function to check if a number is prime.</strong></p>
                        <p>Type: CODING | ID: Q5</p>
                    </div>
                `;
            }, 500);
        }

        // Simulated question addition
        async function addQuestion() {
            const questionText = document.getElementById('newQuestionText').value;
            const type = document.getElementById('questionType').value;

            if (!questionText) {
                alert('Please enter question text');
                return;
            }

            // Simulate API call
            await new Promise(resolve => setTimeout(resolve, 800));
            
            alert('Question added successfully!');
            document.getElementById('newQuestionText').value = '';
            
            // Update UI
            updateQuestionBank();
            fetchDashboardData();
        }

        // Simulated question deletion
        async function deleteQuestion() {
            const questionId = document.getElementById('deleteQuestionId').value;

            if (!questionId) {
                alert('Please enter a question ID');
                return;
            }

            // Simulate API call
            await new Promise(resolve => setTimeout(resolve, 800));
            
            alert('Question deleted successfully');
            document.getElementById('deleteQuestionId').value = '';
            updateQuestionBank();
            fetchDashboardData();
        }

        // Simulated test history
        function checkPendingTests() {
            // Simulate API call
            setTimeout(() => {
                const pendingTestsDiv = document.getElementById('pendingTests');
                pendingTestsDiv.innerHTML = `
                    <div style="margin: 10px 0; padding: 10px; border-bottom: 1px solid #eee;">
                        <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
                        <p><strong>Test:</strong> JavaScript Fundamentals</p>
                        <p><strong>Score:</strong> 85%</p>
                        <p><strong>Duration:</strong> 25m 42s</p>
                    </div>
                    <div style="margin: 10px 0; padding: 10px; border-bottom: 1px solid #eee;">
                        <p><strong>Date:</strong> ${new Date(Date.now() - 3*24*60*60*1000).toLocaleDateString()}</p>
                        <p><strong>Test:</strong> Web Development Quiz</p>
                        <p><strong>Score:</strong> 92%</p>
                        <p><strong>Duration:</strong> 18m 15s</p>
                    </div>
                `;
            }, 500);
        }

        // Start a new test
        async function startNewTest() {
            // Simulate API call
            await new Promise(resolve => setTimeout(resolve, 800));
            
            currentTest = {
                questions: [
                    { _id: 'q1', questionText: 'What is the output of the following code?<br><code>console.log(2 + "2");</code>', type: 'mcq', options: { A: '4', B: '22', C: '"22"', D: 'TypeError' }, correctAnswer: 'C' },
                    { _id: 'q2', questionText: 'Write a function to reverse a string in JavaScript.', type: 'coding', starterCode: 'function reverseString(str) {\n    // Your code here\n}', expectedOutput: 'olleh' }
                ],
                startTime: new Date()
            };
            
            renderTest(currentTest.questions);
            showSection('testSection');
            startProctoring();
            startTestTimer();
            
            // Reset violations
            violations = 0;
            document.getElementById('violationCount').textContent = violations;
        }

        // Render test questions
        function renderTest(questions) {
            const testContainer = document.getElementById('testQuestions');
            testContainer.innerHTML = '';
            
            questions.forEach((q, index) => {
                const qDiv = document.createElement('div');
                qDiv.className = 'test-question';
                
                if (q.type === 'mcq') {
                    qDiv.innerHTML = `
                        <p><b>Q${index + 1}:</b> ${q.questionText}</p>
                        <div>
                            <input type="radio" name="q${q._id}" id="q${q._id}a" value="A">
                            <label for="q${q._id}a">A) ${q.options.A}</label>
                        </div>
                        <div>
                            <input type="radio" name="q${q._id}" id="q${q._id}b" value="B">
                            <label for="q${q._id}b">B) ${q.options.B}</label>
                        </div>
                        ${q.options.C ? `
                        <div>
                            <input type="radio" name="q${q._id}" id="q${q._id}c" value="C">
                            <label for="q${q._id}c">C) ${q.options.C}</label>
                        </div>` : ''}
                        ${q.options.D ? `
                        <div>
                            <input type="radio" name="q${q._id}" id="q${q._id}d" value="D">
                            <label for="q${q._id}d">D) ${q.options.D}</label>
                        </div>` : ''}
                    `;
                } else if (q.type === 'coding') {
                    qDiv.innerHTML = `
                        <p><b>Q${index + 1}:</b> ${q.questionText}</p>
                        ${q.starterCode ? `<pre style="background: #f5f5f5; padding: 15px; border-radius: 8px;">${q.starterCode}</pre>` : ''}
                        <textarea data-qid="${q._id}" placeholder="Write your code here..." rows="5"></textarea>
                        ${q.expectedOutput ? `<p><small>Expected output: ${q.expectedOutput}</small></p>` : ''}
                    `;
                } else {
                    qDiv.innerHTML = `
                        <p><b>Q${index + 1}:</b> ${q.questionText}</p>
                        <textarea data-qid="${q._id}" placeholder="Write your answer here..." rows="3"></textarea>
                    `;
                }
                
                testContainer.appendChild(qDiv);
            });
        }

        // Start test timer
        function startTestTimer() {
            testStartTime = new Date();
            let timeLeft = TEST_DURATION;
            document.getElementById('testTimer').textContent = formatTime(timeLeft);
            
            clearInterval(timerInterval);
            
            timerInterval = setInterval(() => {
                timeLeft--;
                document.getElementById('testTimer').textContent = formatTime(timeLeft);
                
                if (timeLeft <= 0) {
                    clearInterval(timerInterval);
                    submitTest();
                }
            }, 1000);
        }

        // Format time as MM:SS
        function formatTime(seconds) {
            const mins = Math.floor(seconds / 60);
            const secs = seconds % 60;
            return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }

        // Start proctoring session
        async function startProctoring() {
            violations = 0;
            
            try {
                // Start webcam
                webcamStream = await navigator.mediaDevices.getUserMedia({ 
                    video: { width: 640, height: 480 }, 
                    audio: false 
                });
                
                const video = document.getElementById('webcamFeed');
                video.srcObject = webcamStream;
                
                // Add proctoring alerts
                addProctoringAlert('Webcam access granted', 'success');
                
                // Simulate face detection
                simulateFaceDetection();
                
                // Tab/window switch detection
                document.addEventListener('visibilitychange', handleVisibilityChange);
                
                addProctoringAlert('Proctoring session started', 'info');
            } catch (err) {
                console.error('Proctoring error:', err);
                addProctoringAlert('Proctoring initialization failed: ' + err.message, 'danger');
                addProctoringAlert('Continuing test with basic proctoring', 'warning');
            }
        }

        // Simulate face detection
        function simulateFaceDetection() {
            const alertsDiv = document.getElementById('proctoringAlerts');
            
            // Simulate face detection events
            setTimeout(() => {
                addProctoringAlert('Face detected. Monitoring started.', 'success');
            }, 2000);
            
            // Simulate random events
            const events = [
                { delay: 10000, message: 'No face detected! Please position yourself in front of the camera.', level: 'danger' },
                { delay: 20000, message: 'Multiple faces detected!', level: 'danger' },
                { delay: 35000, message: 'Gaze deviation detected! Look straight at the camera.', level: 'warning' },
                { delay: 45000, message: 'Face detection normal', level: 'success' }
            ];
            
            events.forEach(event => {
                setTimeout(() => {
                    addProctoringAlert(event.message, event.level);
                    
                    if (event.level === 'danger') {
                        violations++;
                        document.getElementById('violationCount').textContent = violations;
                        
                        if (violations >= MAX_VIOLATIONS) {
                            addProctoringAlert('Maximum violations reached. Test will be auto-submitted.', 'danger');
                            setTimeout(() => submitTest(), 3000);
                        }
                    }
                }, event.delay);
            });
        }

        // Handle visibility change
        function handleVisibilityChange() {
            if (document.hidden) {
                violations++;
                document.getElementById('violationCount').textContent = violations;
                addProctoringAlert('Tab/window switch detected!', 'warning');
                document.getElementById('tabSwitchWarning').style.display = 'block';
                
                if (violations >= MAX_VIOLATIONS) {
                    addProctoringAlert('Maximum violations reached. Test will be auto-submitted.', 'danger');
                    setTimeout(() => submitTest(), 3000);
                }
            } else {
                document.getElementById('tabSwitchWarning').style.display = 'none';
            }
        }

        // Add proctoring alert
        function addProctoringAlert(message, level = 'info') {
            const alertsDiv = document.getElementById('proctoringAlerts');
            const alertDiv = document.createElement('div');
            
            let icon = 'fa-info-circle';
            if (level === 'warning') icon = 'fa-exclamation-triangle';
            if (level === 'danger') icon = 'fa-exclamation-circle';
            if (level === 'success') icon = 'fa-check-circle';
            
            alertDiv.className = `alert alert-${level}`;
            alertDiv.innerHTML = `
                <i class="fas ${icon}"></i>
                <div><strong>${new Date().toLocaleTimeString()}:</strong> ${message}</div>
            `;
            alertsDiv.appendChild(alertDiv);
            alertsDiv.scrollTop = alertsDiv.scrollHeight;
        }

        // Submit test
        function submitTest() {
            clearInterval(timerInterval);
            
            // Stop proctoring simulation
            if (webcamStream) {
                webcamStream.getTracks().forEach(track => track.stop());
                webcamStream = null;
            }
            
            // Show success message
            alert('Test submitted successfully! Your results will be available soon.');
            showSection('candidatePanel');
            
            // Update test history
            checkPendingTests();
        }

        // Generate PDF report
        function generatePDF() {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();
            
            doc.setFontSize(18);
            doc.text("Assessment Report", 20, 20);
            
            doc.setFontSize(12);
            doc.text(`Candidate: ${currentUser.username}`, 20, 30);
            doc.text(`Test Date: ${new Date().toLocaleDateString()}`, 20, 40);
            
            const elapsed = Math.floor((new Date() - testStartTime) / 1000);
            doc.text(`Duration: ${formatTime(elapsed)}`, 20, 50);
            
            let yPos = 70;
            const questions = document.querySelectorAll('.test-question');
            
            questions.forEach((q, index) => {
                if (yPos > 280) {
                    doc.addPage();
                    yPos = 20;
                }
                
                const questionText = q.querySelector('p').textContent;
                doc.setFontSize(14);
                doc.text(`Q${index + 1}: ${questionText}`, 20, yPos);
                yPos += 10;
                
                let answer = "No answer provided";
                const textarea = q.querySelector('textarea');
                if (textarea) {
                    answer = textarea.value || answer;
                } else {
                    const selectedRadio = q.querySelector('input[type="radio"]:checked');
                    if (selectedRadio) {
                        answer = selectedRadio.value;
                    }
                }
                
                doc.setFontSize(12);
                doc.text(`Answer: ${answer}`, 25, yPos);
                yPos += 15;
            });
            
            doc.save(`test_report_${currentUser.username}.pdf`);
        }

        // Reset password
        function resetPassword() {
            const email = document.getElementById('forgotEmail').value;

            if (!email) {
                alert('Please enter your email address');
                return;
            }

            alert(`Password reset instructions sent to ${email}`);
            showSection('loginSection');
        }

        // Logout user
        function logoutUser() {
            if (currentTest) {
                clearInterval(timerInterval);
                
                if (webcamStream) {
                    webcamStream.getTracks().forEach(track => track.stop());
                    webcamStream = null;
                }
            }
            
            currentUser = null;
            currentTest = null;
            initUI();
        }

        // Simulated WebSocket connection
        function connectWebSocket() {
            // In a real app, this would connect to the server
            console.log('Simulating WebSocket connection');
            
            // Simulate dashboard updates
            setInterval(() => {
                if (currentUser && currentUser.role === 'admin') {
                    fetchDashboardData();
                }
            }, 10000);
        }

        // Initialize when DOM is loaded
        document.addEventListener('DOMContentLoaded', () => {
            initUI();
            bindEvents();
        });
