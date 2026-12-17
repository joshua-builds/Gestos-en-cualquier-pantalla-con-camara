document.addEventListener('DOMContentLoaded', () => {
    const viewer = new PDFViewer('presentation-canvas');
    const webcamElement = document.getElementById('webcam');
    const overlayCanvas = document.getElementById('hands-overlay');
    const fileInput = document.getElementById('file-upload');
    const initialZone = document.getElementById('initial-upload-zone');
    const cameraBtn = document.getElementById('btn-camera');
    const cameraDot = document.getElementById('camera-status-dot');
    const gestureStatus = document.getElementById('gesture-status');
    const gestureLabel = document.getElementById('gesture-label');
    const handPointer = document.getElementById('hand-pointer');

    let engine = null;
    let isCameraRunning = false;

    const onGesture = (type, data) => {
        const canvas = document.getElementById('presentation-canvas');
        
        switch(type) {
            case 'swipe-up':
            case 'swipe-left':
                animateSlide('next');
                showStatus('Siguiente ⮕');
                break;
            case 'swipe-down':
            case 'swipe-right':
                animateSlide('prev');
                showStatus('⬅ Anterior');
                break;
            case 'pointer':
                updatePointer(data);
                break;
            case 'open-hand':
                // Use CSS scale instead of viewer.setScale to avoid re-render distortion
                canvas.style.transform = `scale(1.8)`;
                canvas.style.boxShadow = '0 50px 150px rgba(0,0,0,0.8)';
                showStatus('Vista Expandida 🖐');
                break;
            case 'touch-drag':
                const dragX = (0.5 - data.x) * 300;
                const dragY = (0.5 - data.y) * 200;
                canvas.style.transform = `translate3d(${dragX}px, ${dragY}px, 0) scale(1.1)`;
                canvas.style.boxShadow = '0 40px 80px rgba(0,0,0,0.5)';
                showStatus('Moviendo 👆');
                break;
            case 'touch-release':
                canvas.style.transform = `translate3d(0,0,0) scale(1)`;
                canvas.style.boxShadow = '0 20px 50px rgba(0,0,0,0.5)';
                break;
            case 'lost':
                handPointer.style.display = 'none';
                // Don't reset everything instantly to avoid flickering
                break;
        }
    };

    async function animateSlide(direction) {
        const presentationCanvas = document.getElementById('presentation-canvas');
        const offset = direction === 'next' ? -100 : 100;
        
        // Slide out
        presentationCanvas.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
        presentationCanvas.style.opacity = '0';
        presentationCanvas.style.transform = `translateX(${offset}px) scale(0.95)`;
        
        setTimeout(async () => {
            if (direction === 'next') await viewer.nextPage();
            else await viewer.prevPage();
            
            // Prepare for slide in from opposite side
            presentationCanvas.style.transition = 'none';
            presentationCanvas.style.transform = `translateX(${-offset}px) scale(0.95)`;
            
            // Slide in
            setTimeout(() => {
                presentationCanvas.style.transition = 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
                presentationCanvas.style.opacity = '1';
                presentationCanvas.style.transform = `translateX(0) scale(1)`;
            }, 50);
        }, 300);
    }

    function showStatus(text) {
        gestureLabel.innerText = text;
        gestureStatus.style.opacity = '1';
        setTimeout(() => {
            gestureStatus.style.opacity = '0';
        }, 1500);
    }

    function updatePointer(pos) {
        handPointer.style.display = 'block';
        // Map normalized coordinates (0-1) to viewport
        // Note: x is mirrored in the engine for drawing, but here we need to match the screen
        // If x is 0 on the left (webcam mirrored), then 1-pos.x is what we want for screen?
        // Actually, MediaPipe returns mirrored coordinates if the video is mirrored? 
        // Let's test standard mapping.
        const x = (1 - pos.x) * window.innerWidth;
        const y = pos.y * window.innerHeight;
        
        handPointer.style.transform = `translate(${x}px, ${y}px)`;
    }

    // Camera Toggle
    cameraBtn.addEventListener('click', async () => {
        if (!isCameraRunning) {
            if (!engine) {
                engine = new GestureEngine(webcamElement, overlayCanvas, onGesture);
            }
            engine.start();
            cameraDot.style.background = '#10b981';
            cameraDot.style.boxShadow = '0 0 10px #10b981';
            isCameraRunning = true;
        } else {
            engine.stop();
            cameraDot.style.background = '#ef4444';
            cameraDot.style.boxShadow = '0 0 10px #ef4444';
            isCameraRunning = false;
        }
    });

    // File Upload
    fileInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (file && file.type === 'application/pdf') {
            const url = URL.createObjectURL(file);
            const success = await viewer.loadDocument(url);
            if (success) {
                initialZone.style.display = 'none';
                document.getElementById('presentation-canvas').style.display = 'block';
            }
        } else {
            alert('Please upload a valid PDF file.');
        }
    });

    // Handle Window Resize
    window.addEventListener('resize', () => {
        if (viewer.pdf) {
            viewer.renderPage(viewer.currentPage);
        }
    });
});
