// ── custom cursor ──
const cursor = document.querySelector('.cursor');
if (cursor) {
  window.addEventListener('pointermove', (e) => {
    cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
  });
  document.querySelectorAll('a, button, .show-card').forEach((el) => {
    el.addEventListener('mouseenter', () => cursor.classList.add('is-big'));
    el.addEventListener('mouseleave', () => cursor.classList.remove('is-big'));
  });
}

// ── film grain ──
const grainCanvas = document.querySelector('.grain');
if (grainCanvas) {
  const ctx = grainCanvas.getContext('2d');
  function sizeGrain() {
    grainCanvas.width = window.innerWidth;
    grainCanvas.height = window.innerHeight;
  }
  function drawGrain() {
    const w = grainCanvas.width, h = grainCanvas.height;
    const imageData = ctx.createImageData(w, h);
    const buffer = new Uint32Array(imageData.data.buffer);
    for (let i = 0; i < buffer.length; i++) {
      const v = (Math.random() * 255) | 0;
      buffer[i] = (255 << 24) | (v << 16) | (v << 8) | v;
    }
    ctx.putImageData(imageData, 0, 0);
  }
  sizeGrain();
  drawGrain();
  window.addEventListener('resize', () => { sizeGrain(); drawGrain(); });
  setInterval(drawGrain, 120);
}

// ── manifesto marquee: duplicate content so the loop is seamless ──
const track = document.querySelector('.manifesto-track');
if (track) {
  track.innerHTML += track.innerHTML;
}
