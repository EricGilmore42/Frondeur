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
  // One small noise tile, redrawn at random offsets: full-screen noise every frame is too slow on phones.
  const TILE = 256;
  const tile = document.createElement('canvas');
  tile.width = tile.height = TILE;
  const tileCtx = tile.getContext('2d');
  const imageData = tileCtx.createImageData(TILE, TILE);
  const buffer = new Uint32Array(imageData.data.buffer);
  for (let i = 0; i < buffer.length; i++) {
    const v = (Math.random() * 255) | 0;
    buffer[i] = (255 << 24) | (v << 16) | (v << 8) | v;
  }
  tileCtx.putImageData(imageData, 0, 0);

  let pattern;
  function sizeGrain() {
    grainCanvas.width = window.innerWidth;
    grainCanvas.height = window.innerHeight;
    pattern = ctx.createPattern(tile, 'repeat');
  }
  function drawGrain() {
    const x = (Math.random() * TILE) | 0, y = (Math.random() * TILE) | 0;
    ctx.setTransform(1, 0, 0, 1, -x, -y);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, grainCanvas.width + TILE, grainCanvas.height + TILE);
  }
  sizeGrain();
  drawGrain();
  window.addEventListener('resize', () => { sizeGrain(); drawGrain(); });
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setInterval(() => { if (!document.hidden) drawGrain(); }, 120);
  }
}

// ── manifesto marquee: duplicate content so the loop is seamless ──
const track = document.querySelector('.manifesto-track');
if (track) {
  track.innerHTML += track.innerHTML;
}
