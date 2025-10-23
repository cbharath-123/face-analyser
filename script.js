// Global variables
const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const emotionText = document.getElementById('emotion');
const statusText = document.getElementById('status');
const startButton = document.getElementById('startButton');
const captureButton = document.getElementById('captureButton');
const capturedSection = document.getElementById('capturedSection');
const capturedCanvas = document.getElementById('capturedCanvas');
const emotionBreakdown = document.getElementById('emotionBreakdown');
const emotionDisplay = document.querySelector('.emotion-display');

let isModelLoaded = false;
let isDetecting = false;

// Wait for the DOM to be fully loaded
document.addEventListener('DOMContentLoaded', async () => {
    // Load face-api.js models
    await loadModels();
    
    // Add event listener to start button
    startButton.addEventListener('click', startWebcam);
    
    // Add event listener to capture button
    captureButton.addEventListener('click', captureAndAnalyze);
});

// Function to load face-api.js models
async function loadModels() {
    try {
        statusText.innerHTML = '<p>Loading AI models...</p>';
        
        const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';
        
        // Load the required models
        await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
        await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
        await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL);
        await faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL);
        
        isModelLoaded = true;
        statusText.innerHTML = '<p>✓ Models loaded successfully! Click "Start Camera" to begin.</p>';
        startButton.disabled = false;
        
        console.log('Models loaded successfully');
    } catch (error) {
        console.error('Error loading models:', error);
        statusText.innerHTML = '<p style="color: red;">Error loading models. Please refresh the page.</p>';
    }
}

// Function to start webcam
async function startWebcam() {
    try {
        statusText.innerHTML = '<p>Requesting camera access...</p>';
        
        // Request access to the user's webcam
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 640 },
                height: { ideal: 480 }
            },
            audio: false
        });
        
        // Set the video source to the webcam stream
        video.srcObject = stream;
        
        // Wait for video to be ready
        video.addEventListener('loadedmetadata', () => {
            // Set canvas dimensions to match video
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            
            statusText.innerHTML = '<p>✓ Camera started! Detecting faces...</p>';
            startButton.textContent = 'Camera Running';
            startButton.disabled = true;
            captureButton.disabled = false;
            
            // Start face detection
            startDetection();
        });
        
    } catch (error) {
        console.error('Error accessing webcam:', error);
        
        if (error.name === 'NotAllowedError') {
            statusText.innerHTML = '<p style="color: red;">Camera access denied. Please allow camera access and try again.</p>';
        } else if (error.name === 'NotFoundError') {
            statusText.innerHTML = '<p style="color: red;">No camera found. Please connect a camera and try again.</p>';
        } else {
            statusText.innerHTML = '<p style="color: red;">Error accessing camera: ' + error.message + '</p>';
        }
        
        startButton.disabled = false;
    }
}

// Function to start continuous face detection
function startDetection() {
    if (!isModelLoaded) {
        console.error('Models not loaded yet');
        return;
    }
    
    isDetecting = true;
    detectFaces();
}

// Function to detect faces and emotions in real-time
async function detectFaces() {
    if (!isDetecting) return;
    
    try {
        // Detect faces with landmarks and expressions
        const detections = await faceapi
            .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions())
            .withFaceLandmarks()
            .withFaceExpressions();
        
        // Clear previous drawings
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // If faces are detected
        if (detections.length > 0) {
            // Resize detections to match canvas size
            const resizedDetections = faceapi.resizeResults(detections, {
                width: canvas.width,
                height: canvas.height
            });
            
            // Draw detections on canvas
            faceapi.draw.drawDetections(canvas, resizedDetections);
            faceapi.draw.drawFaceLandmarks(canvas, resizedDetections);
            faceapi.draw.drawFaceExpressions(canvas, resizedDetections);
            
            // Get the first detected face
            const detection = detections[0];
            const expressions = detection.expressions;
            
            // Find the emotion with highest probability
            const emotionEntries = Object.entries(expressions);
            const [emotion, confidence] = emotionEntries.reduce((prev, current) => 
                current[1] > prev[1] ? current : prev
            );
            
            // Update the emotion display
            displayEmotion(emotion, confidence);
            
            statusText.innerHTML = '<p>✓ Face detected! Analyzing emotions...</p>';
        } else {
            // No face detected
            emotionText.textContent = 'No face detected';
            emotionDisplay.className = 'emotion-display';
            statusText.innerHTML = '<p>Looking for faces...</p>';
        }
        
    } catch (error) {
        console.error('Error during detection:', error);
    }
    
    // Continue detection loop
    requestAnimationFrame(detectFaces);
}

// Function to display the detected emotion
function displayEmotion(emotion, confidence) {
    // Format the emotion name
    const emotionName = emotion.charAt(0).toUpperCase() + emotion.slice(1);
    
    // Update the emotion text
    emotionText.textContent = `You look: ${emotionName}`;
    
    // Add confidence percentage
    const confidencePercent = (confidence * 100).toFixed(1);
    emotionText.textContent += ` (${confidencePercent}% confident)`;
    
    // Change the background color based on emotion
    emotionDisplay.className = `emotion-display emotion-${emotion}`;
    
    // Log for debugging
    console.log(`Detected emotion: ${emotionName} (${confidencePercent}%)`);
}

// Function to capture image and analyze emotion
async function captureAndAnalyze() {
    try {
        captureButton.disabled = true;
        captureButton.textContent = 'Analyzing...';
        
        // Create a canvas to capture the current video frame
        const ctx = capturedCanvas.getContext('2d');
        capturedCanvas.width = video.videoWidth;
        capturedCanvas.height = video.videoHeight;
        
        // Draw the current video frame (mirrored)
        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(video, -capturedCanvas.width, 0, capturedCanvas.width, capturedCanvas.height);
        ctx.restore();
        
        // Detect face and emotions in the captured image
        const detections = await faceapi
            .detectAllFaces(capturedCanvas, new faceapi.TinyFaceDetectorOptions())
            .withFaceLandmarks()
            .withFaceExpressions();
        
        if (detections.length > 0) {
            // Draw detections on the captured canvas
            const resizedDetections = faceapi.resizeResults(detections, {
                width: capturedCanvas.width,
                height: capturedCanvas.height
            });
            
            faceapi.draw.drawDetections(capturedCanvas, resizedDetections);
            faceapi.draw.drawFaceLandmarks(capturedCanvas, resizedDetections);
            
            // Get the first detected face
            const detection = detections[0];
            const expressions = detection.expressions;
            
            // Sort emotions by confidence
            const sortedEmotions = Object.entries(expressions)
                .sort((a, b) => b[1] - a[1]);
            
            // Display detailed emotion breakdown
            displayEmotionBreakdown(sortedEmotions);
            
            // Show the captured section
            capturedSection.style.display = 'block';
            
            // Scroll to the results
            setTimeout(() => {
                capturedSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }, 100);
            
            statusText.innerHTML = '<p>✓ Image captured and analyzed successfully!</p>';
        } else {
            alert('No face detected in the image. Please make sure your face is clearly visible and try again.');
            statusText.innerHTML = '<p style="color: orange;">No face detected. Please position your face clearly in the camera.</p>';
        }
        
        captureButton.disabled = false;
        captureButton.textContent = 'Capture & Analyze';
        
    } catch (error) {
        console.error('Error capturing and analyzing:', error);
        alert('Error analyzing image. Please try again.');
        captureButton.disabled = false;
        captureButton.textContent = 'Capture & Analyze';
    }
}

// Function to display detailed emotion breakdown
function displayEmotionBreakdown(sortedEmotions) {
    emotionBreakdown.innerHTML = '';
    
    sortedEmotions.forEach(([emotion, confidence], index) => {
        const percentage = (confidence * 100).toFixed(1);
        const isPrimary = index === 0;
        
        const emotionBar = document.createElement('div');
        emotionBar.className = 'emotion-bar';
        
        const label = document.createElement('div');
        label.className = 'emotion-label';
        label.innerHTML = `
            <span>${emotion.charAt(0).toUpperCase() + emotion.slice(1)}${isPrimary ? ' 🎯' : ''}</span>
            <span>${percentage}%</span>
        `;
        
        const progressContainer = document.createElement('div');
        progressContainer.className = 'emotion-progress';
        
        const progressFill = document.createElement('div');
        progressFill.className = `emotion-progress-fill ${isPrimary ? 'primary-emotion' : ''}`;
        progressFill.style.width = `${percentage}%`;
        
        progressContainer.appendChild(progressFill);
        emotionBar.appendChild(label);
        emotionBar.appendChild(progressContainer);
        emotionBreakdown.appendChild(emotionBar);
    });
}

// Handle page visibility changes (pause detection when tab is hidden)
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        isDetecting = false;
    } else if (video.srcObject && isModelLoaded) {
        isDetecting = true;
        detectFaces();
    }
});