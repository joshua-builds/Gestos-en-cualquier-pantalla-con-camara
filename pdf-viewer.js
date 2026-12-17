const pdfjsLib = window['pdfjs-dist/build/pdf'];
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.4.120/build/pdf.worker.min.js';

class PDFViewer {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.pdf = null;
        this.currentPage = 1;
        this.scale = 1.5;
        this.rotation = 0;
        this.renderTask = null;
    }

    async loadDocument(url) {
        try {
            const loadingTask = pdfjsLib.getDocument(url);
            this.pdf = await loadingTask.promise;
            this.currentPage = 1;
            await this.renderPage(this.currentPage);
            return true;
        } catch (error) {
            console.error('Error loading PDF:', error);
            return false;
        }
    }

    async renderPage(pageNumber) {
        if (!this.pdf) return;
        
        // Cancel previous render if any
        if (this.renderTask) {
            this.renderTask.cancel();
        }

        const page = await this.pdf.getPage(pageNumber);
        const viewport = page.getViewport({ scale: this.scale, rotation: this.rotation });

        this.canvas.height = viewport.height;
        this.canvas.width = viewport.width;

        const renderContext = {
            canvasContext: this.ctx,
            viewport: viewport
        };

        this.renderTask = page.render(renderContext);
        
        try {
            await this.renderTask.promise;
            this.renderTask = null;
        } catch (err) {
            if (err.name === 'RenderingCancelledException') {
                console.log('Rendering cancelled');
            } else {
                console.error(err);
            }
        }
    }

    async nextPage() {
        if (this.pdf && this.currentPage < this.pdf.numPages) {
            this.currentPage++;
            await this.renderPage(this.currentPage);
            return true;
        }
        return false;
    }

    async prevPage() {
        if (this.pdf && this.currentPage > 1) {
            this.currentPage--;
            await this.renderPage(this.currentPage);
            return true;
        }
        return false;
    }

    zoomIn() {
        this.scale += 0.2;
        this.renderPage(this.currentPage);
    }

    zoomOut() {
        if (this.scale > 0.5) {
            this.scale -= 0.2;
            this.renderPage(this.currentPage);
        }
    }

    setScale(newScale) {
        this.scale = Math.max(0.5, Math.min(newScale, 4));
        this.renderPage(this.currentPage);
    }
}

window.PDFViewer = PDFViewer;
