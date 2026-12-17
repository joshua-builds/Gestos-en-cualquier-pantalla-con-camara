/**
 * GestureEngine v2 – Detects hand gestures via MediaPipe Hands
 * Classifies: point, pinch (click), scroll, open, fist, none
 * Provides smoothed cursor coordinates (mirrored X).
 */
class GestureEngine {
    constructor(videoEl, canvasEl, onFrame) {
        this.video = videoEl;
        this.canvas = canvasEl;
        this.ctx = this.canvas.getContext('2d');
        this.onFrame = onFrame;

        this.hands = new Hands({
            locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`
        });
        this.hands.setOptions({
            maxNumHands: 1,
            modelComplexity: 1,
            minDetectionConfidence: 0.7,
            minTrackingConfidence: 0.6
        });
        this.hands.onResults(r => this._process(r));
        this.cam = null;

        // Smoothing
        this.sX = 0.5;
        this.sY = 0.5;
        this.alpha = 0.35;   // higher = more responsive but jittery
    }

    start() {
        this.cam = new Camera(this.video, {
            onFrame: async () => { await this.hands.send({ image: this.video }); },
            width: 640, height: 480
        });
        this.cam.start();
    }

    stop() { if (this.cam) this.cam.stop(); }

    _process(results) {
        this.ctx.save();
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        if (!results.multiHandLandmarks || !results.multiHandLandmarks.length) {
            this.ctx.restore();
            this.onFrame({ gesture: 'none', x: 0, y: 0 });
            return;
        }

        const lm = results.multiHandLandmarks[0];
        drawConnectors(this.ctx, lm, HAND_CONNECTIONS, { color: '#6366f160', lineWidth: 2 });
        drawLandmarks(this.ctx, lm, { color: '#34d399', lineWidth: 1, radius: 2 });
        this.ctx.restore();

        // ── Finger states ──
        const f = this._fingers(lm);
        const pinch = this._dist(lm[4], lm[8]);
        const ext = [f.index, f.middle, f.ring, f.pinky].filter(Boolean).length;

        let gesture = 'unknown';
        if (pinch < 0.07)                                              gesture = 'pinch';
        else if (f.index && f.middle && !f.ring && !f.pinky)           gesture = 'scroll';
        else if (f.index && !f.middle && !f.ring && !f.pinky)          gesture = 'point';
        else if (ext >= 4)                                             gesture = 'open';
        else if (ext === 0)                                            gesture = 'fist';

        // ── Smooth cursor position (index tip, mirrored) ──
        const rawX = 1 - lm[8].x;
        const rawY = lm[8].y;
        this.sX += (rawX - this.sX) * this.alpha;
        this.sY += (rawY - this.sY) * this.alpha;

        this.onFrame({
            gesture,
            x: this.sX,
            y: this.sY,
            pinchDist: pinch,
            scrollY: gesture === 'scroll' ? (lm[8].y + lm[12].y) / 2 : null,
            fingers: f
        });
    }

    _fingers(lm) {
        const index  = lm[8].y  < lm[6].y;
        const middle = lm[12].y < lm[10].y;
        const ring   = lm[16].y < lm[14].y;
        const pinky  = lm[20].y < lm[18].y;
        const tTip   = this._dist(lm[4], lm[0]);
        const tIp    = this._dist(lm[3], lm[0]);
        const thumb  = tTip > tIp * 1.15;
        return { thumb, index, middle, ring, pinky };
    }

    _dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
}

window.GestureEngine = GestureEngine;
