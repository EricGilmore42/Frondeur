const ENDPOINT = 'https://script.google.com/macros/s/AKfycbwxT7B0d0_UVjMn_KK3Gyx7Dt3XW4sIWbdK2YzbQKmgUtztoi99LdsIbRxiz1eA56av/exec';
const MAX_EDGE = 2400;
// The end of January 17 in every time zone. Keep in step with apps-script/open-call.gs.
const CLOSES = Date.parse('2027-01-18T12:00:00Z');

const form = document.getElementById('applyForm');
const submitBtn = document.getElementById('applySubmit');
const statusEl = document.getElementById('applyStatus');
const done = document.getElementById('applyDone');
const photo = document.getElementById('photo');
const preview = document.getElementById('photoPreview');
// Reused on retry so a submission that saved but lost its reply isn't stored twice.
const submissionId = Date.now().toString(36) + Math.random().toString(36).slice(2);

function showClosed() {
  form.hidden = true;
  document.getElementById('applyClosed').hidden = false;
}
if (Date.now() >= CLOSES) showClosed();

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('unreadable'));
    img.src = URL.createObjectURL(file);
  });
}

// Phone photos are shrunk before upload; large originals are slow and can exceed Google's request limit.
async function toJpegBase64(file) {
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(img.src);
  return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
}

photo.addEventListener('change', async () => {
  photo.setCustomValidity('');
  preview.hidden = true;
  if (preview.src) URL.revokeObjectURL(preview.src);
  const file = photo.files[0];
  if (!file) return;
  try {
    const img = await loadImage(file);
    if (photo.files[0] !== file) return;
    preview.src = img.src;
    preview.hidden = false;
  } catch {
    photo.setCustomValidity("This image can't be opened. Please choose a JPG or PNG.");
    photo.reportValidity();
  }
});

function showStatus(text, isError) {
  statusEl.textContent = text;
  statusEl.classList.toggle('is-error', isError);
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  submitBtn.disabled = true;
  showStatus('Sending your application. This can take a minute, so keep this page open.', false);

  try {
    const data = Object.fromEntries(new FormData(form));
    data.id = submissionId;
    data.photo = await toJpegBase64(photo.files[0]);
    // No JSON content type: Apps Script can't answer the preflight request it would trigger.
    const res = await fetch(ENDPOINT, { method: 'POST', body: JSON.stringify(data) });
    const result = await res.json();
    if (result.error === 'closed') { showClosed(); return; }
    if (!result.ok) throw new Error(result.error);
    form.hidden = true;
    done.hidden = false;
    done.focus();
    done.scrollIntoView({ block: 'center' });
  } catch (err) {
    console.error(err);
    showStatus("Your application didn't go through. Your answers are still here, so check your connection and try again. If it keeps failing, email contact@frondeurgallery.com.", true);
    submitBtn.disabled = false;
  }
});
