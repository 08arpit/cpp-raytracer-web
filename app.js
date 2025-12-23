// Ensure we extend the existing Module created in index.html
if (typeof Module === 'undefined') {
    Module = {};
}

Module.onRuntimeInitialized = function () {
    const canvasW = 640;
    const canvasH = 360;

    const canvas = document.getElementById('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    const imageData = ctx.createImageData(canvasW, canvasH);

    const create_buffer = Module.cwrap('create_buffer', 'number', ['number', 'number']);
    const destroy_buffer = Module.cwrap('destroy_buffer', null, ['number']);
    // render_frame(bufferPtr, yaw, pitch, radius, reset, qualityMode, sceneIndex)
    const render_frame = Module.cwrap(
        'render_frame',
        null,
        ['number', 'number', 'number', 'number', 'number', 'number', 'number']
    );

    const bufferPtr = create_buffer(canvasW, canvasH);

    const yawSlider = document.getElementById('yaw');
    const pitchSlider = document.getElementById('pitch');
    const radiusSlider = document.getElementById('radius');

    let lastYaw = parseFloat(yawSlider.value);
    let lastPitch = parseFloat(pitchSlider.value);
    let lastRadius = parseFloat(radiusSlider.value);

    let needsReset = 1;
    let qualityMode = 1; // 0 = low, 1 = high
    let sceneIndex = 0;

    let idleTimer = null;
    const idleDelayMs = 500;

    function onUserChangeStart() {
        qualityMode = 0;
        needsReset = 1;
        if (idleTimer) {
            clearTimeout(idleTimer);
            idleTimer = null;
        }
    }

    function onUserChangeEnd() {
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(function () {
            qualityMode = 1;
            needsReset = 1;
        }, idleDelayMs);
    }

    [yawSlider, pitchSlider, radiusSlider].forEach(function (slider) {
        slider.addEventListener('mousedown', onUserChangeStart);
        slider.addEventListener('touchstart', onUserChangeStart);
        slider.addEventListener('mouseup', onUserChangeEnd);
        slider.addEventListener('mouseleave', onUserChangeEnd);
        slider.addEventListener('touchend', onUserChangeEnd);
    });

    const sceneButtons = Array.from(document.querySelectorAll('.scene-btn'));
    sceneButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.getAttribute('data-scene'), 10);
            if (idx === sceneIndex) return;
            sceneIndex = idx;
            needsReset = 1;

            sceneButtons.forEach(b => b.classList.remove('scene-btn-active'));
            btn.classList.add('scene-btn-active');
        });
    });

    function drawFrame() {
        const yaw = parseFloat(yawSlider.value);
        const pitch = parseFloat(pitchSlider.value);
        const radius = parseFloat(radiusSlider.value);

        const eps = 0.0001;
        if (Math.abs(yaw - lastYaw) > eps ||
            Math.abs(pitch - lastPitch) > eps ||
            Math.abs(radius - lastRadius) > eps) {
            needsReset = 1;
            lastYaw = yaw;
            lastPitch = pitch;
            lastRadius = radius;
        }

        render_frame(bufferPtr, yaw, pitch, radius, needsReset, qualityMode, sceneIndex);

        const size = canvasW * canvasH * 4;
        const heapU8Now = Module.HEAPU8;
        const src = heapU8Now.subarray(bufferPtr, bufferPtr + size);
        imageData.data.set(src);
        ctx.putImageData(imageData, 0, 0);

        needsReset = 0;

        requestAnimationFrame(drawFrame);
    }

    drawFrame();

    window.addEventListener('beforeunload', function () {
        destroy_buffer(bufferPtr);
    });
};
