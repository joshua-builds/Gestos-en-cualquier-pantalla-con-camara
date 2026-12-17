/**
 * GestureFlow App – Sends gesture data to Python backend via WebSocket
 * to control the REAL system mouse across all of Windows.
 */
document.addEventListener('DOMContentLoaded', () => {

    // ── DOM ──
    const connBadge   = document.getElementById('conn-badge');
    const noCamera    = document.getElementById('no-camera');
    const gIcon       = document.getElementById('g-icon');
    const gName       = document.getElementById('g-name');
    const gHint       = document.getElementById('g-hint');
    const gestureBar  = document.getElementById('gesture-bar');
    const btnStart    = document.getElementById('btn-start');
    const btnStop     = document.getElementById('btn-stop');
    const screenInfo  = document.getElementById('screen-info');
    const emergencyEl = document.getElementById('emergency-overlay');
    const dismissBtn  = document.getElementById('btn-dismiss');
    const toastEl     = document.getElementById('toast');
    const webcam      = document.getElementById('webcam');
    const overlay     = document.getElementById('hands-overlay');

    // ── State ──
    let ws = null;
    let engine = null;
    let active = false;
    let lastScrollY = null;
    let clickCooldown = false;
    let screenW = 0, screenH = 0;

    // ── WebSocket ──
    function connectWS() {
        ws = new WebSocket('ws://localhost:8765');

        ws.onopen = () => {
            connBadge.className = 'conn-badge connected';
            connBadge.innerHTML = '<span class="conn-dot"></span> Conectado';
            toast('📡 Conectado al servidor');
        };

        ws.onmessage = (e) => {
            const data = JSON.parse(e.data);
            if (data.type === 'config') {
                screenW = data.screenWidth;
                screenH = data.screenHeight;
                screenInfo.textContent = `🖥️ ${screenW}×${screenH}`;
            }
        };

        ws.onclose = () => {
            connBadge.className = 'conn-badge';
            connBadge.innerHTML = '<span class="conn-dot"></span> Desconectado';
            if (active) stopTracking();
            // Auto-reconnect
            setTimeout(connectWS, 2000);
        };

        ws.onerror = () => ws.close();
    }

    function send(obj) {
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(obj));
        }
    }

    // ── Start / Stop ──
    function startTracking() {
        if (!engine) {
            engine = new GestureEngine(webcam, overlay, handleFrame);
        }
        engine.start();
        active = true;
        noCamera.classList.add('hidden');
        btnStart.classList.add('hidden');
        btnStop.classList.remove('hidden');
        send({ action: 'start' });
        setGesture('👁️', 'Detectando...', 'Muestra tu mano a la cámara', '');
        toast('🎥 Control activado – muestra tu mano');
    }

    function stopTracking() {
        if (engine) engine.stop();
        active = false;
        noCamera.classList.remove('hidden');
        btnStop.classList.add('hidden');
        btnStart.classList.remove('hidden');
        send({ action: 'stop' });
        setGesture('🖐️', 'Detenido', 'Presiona INICIAR para activar', '');
        lastScrollY = null;
    }

    function emergencyStop() {
        stopTracking();
        emergencyEl.classList.add('active');
    }

    // ── ESC key – EMERGENCY ──
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') emergencyStop();
    });

    btnStart.addEventListener('click', startTracking);
    btnStop.addEventListener('click', stopTracking);
    dismissBtn.addEventListener('click', () => emergencyEl.classList.remove('active'));

    // ── Frame handler (runs ~30fps from MediaPipe) ──
    function handleFrame(data) {
        if (!active) return;
        const { gesture, x, y, scrollY } = data;

        if (gesture === 'none') {
            setGesture('👁️', 'Sin mano', 'Muestra tu mano a la cámara', '');
            lastScrollY = null;
            return;
        }

        switch (gesture) {
            case 'point':
                // ☝️ Move cursor
                send({ action: 'move', x, y });
                setGesture('☝️', 'Cursor', 'Moviendo el mouse...', 'mode-point');
                lastScrollY = null;
                break;

            case 'pinch':
                // 🤏 Click!
                send({ action: 'move', x, y }); // keep cursor at position
                if (!clickCooldown) {
                    clickCooldown = true;
                    send({ action: 'click' });
                    setGesture('🤏', '¡CLICK!', 'Junta pulgar e índice', 'mode-click');
                    toast('🖱️ Click!');
                    setTimeout(() => { clickCooldown = false; }, 700);
                }
                lastScrollY = null;
                break;

            case 'scroll':
                // ✌️ Scroll
                if (scrollY !== null && lastScrollY !== null) {
                    const delta = Math.round((scrollY - lastScrollY) * -30);
                    if (Math.abs(delta) > 0) {
                        send({ action: 'scroll', delta });
                    }
                }
                lastScrollY = scrollY;
                setGesture('✌️', 'Scroll', 'Mueve arriba/abajo', 'mode-scroll');
                break;

            case 'open':
                // 🖐️ Pause – don't move mouse
                setGesture('🖐️', 'Pausa', 'Mano abierta = sin acción', 'mode-open');
                lastScrollY = null;
                break;

            case 'fist':
                // ✊ Also pause
                setGesture('✊', 'Reposo', 'Puño cerrado = sin acción', '');
                lastScrollY = null;
                break;

            default:
                send({ action: 'move', x, y });
                lastScrollY = null;
        }
    }

    // ── UI helpers ──
    function setGesture(icon, name, hint, barClass) {
        gIcon.textContent = icon;
        gName.textContent = name;
        gHint.textContent = hint;
        gestureBar.className = barClass || '';
    }

    let toastTimer = null;
    function toast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 1500);
    }

    // ── Init ──
    connectWS();
});
