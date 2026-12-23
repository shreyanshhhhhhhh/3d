import { MOVIES, generateSeats } from './hallConfig.js';
import { createTheaterScene } from './theaterScene.js';

// --- State ---
let currentMovieId = 'spiderverse';
let seats = generateSeats(currentMovieId);
const selectedIds = new Set();
let hoveredSeat = null;

// --- DOM References ---
const canvas = document.getElementById('cinema-canvas');
const movieChips = document.querySelectorAll('.movie-chip');
const presetButtons = document.querySelectorAll('.preset-btn');
const btnSeatPov = document.getElementById('btn-seat-pov');
const elevSlider = document.getElementById('elevation-slider');
const autoHoverToggle = document.getElementById('auto-hover-cam');
const tierCards = document.querySelectorAll('.tier-card');

const inspBadge = document.getElementById('insp-tier-badge');
const inspTitle = document.getElementById('insp-seat-title');
const inspComfort = document.getElementById('insp-comfort');
const inspPrice = document.getElementById('insp-price');
const inspSightline = document.getElementById('insp-sightline');
const inspMetrics = document.getElementById('insp-metrics');
const inspDist = document.getElementById('insp-dist');
const inspAngle = document.getElementById('insp-angle');
const inspType = document.getElementById('insp-type');

const availCountEl = document.getElementById('avail-count');
const selectedEmptyEl = document.getElementById('selected-empty');
const selectedListEl = document.getElementById('selected-list');
const btnClearSeats = document.getElementById('btn-clear-seats');
const ticketCountEl = document.getElementById('ticket-count');
const subtotalEl = document.getElementById('subtotal-val');
const feeEl = document.getElementById('fee-val');
const totalEl = document.getElementById('total-val');
const btnCheckout = document.getElementById('btn-checkout');

const bookingDialog = document.getElementById('booking-dialog');
const checkoutForm = document.getElementById('checkout-form');
const dialogSeatSummary = document.getElementById('dialog-seat-summary');
const btnCancelCheckout = document.getElementById('btn-cancel-checkout');
const bookingConfirmedEl = document.getElementById('booking-confirmed');
const confirmedDetailsEl = document.getElementById('confirmed-details');
const ticketPassEl = document.getElementById('ticket-pass');

const hallRefDialog = document.getElementById('hall-ref-dialog');
const btnHallRef = document.getElementById('btn-hall-ref');

// Progressive enhancement light-dismiss fallback for <dialog closedby="any">
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

// --- 3D Scene Setup ---
const theater = createTheaterScene(canvas, {
  onHoverSeat(seat) {
    hoveredSeat = seat;
    updateInspector(seat);
    theater.syncSeatStates({ selectedIds, hoveredId: seat?.id ?? null });
    if (seat) {
      elevSlider.value = String(Math.round((seat.rowIndex / 10) * 100));
    }
  },
  onClickSeat(seat) {
    if (!seat || seat.occupied) return;
    if (selectedIds.has(seat.id)) {
      selectedIds.delete(seat.id);
    } else {
      selectedIds.add(seat.id);
    }
    syncAllUI();
  },
  onEnterPOV(seat) {
    setActivePreset('seat-pov');
    updateInspector(seat);
  },
  onExitPOV() {
    setActivePreset(null);
  },
});

theater.loadSeats(seats);
syncAllUI();

// --- UI Sync Helpers ---
function getSelectedSeatObjects() {
  return seats.filter((s) => selectedIds.has(s.id));
}

function syncAllUI() {
  theater.syncSeatStates({ selectedIds, hoveredId: hoveredSeat?.id ?? null });
  renderBookingPanel();
  updateAvailabilityCounter();
}

function updateAvailabilityCounter() {
  const free = seats.filter((s) => !s.occupied).length;
  availCountEl.textContent = `${free} / ${seats.length} free`;
}

function updateInspector(seat) {
  if (!seat) {
    inspBadge.textContent = 'Hover any seat in 3D';
    inspBadge.style.background = 'rgba(255, 255, 255, 0.1)';
    inspBadge.style.color = '#f8fafc';
    inspTitle.textContent = 'Explore Top to Bottom';
    inspComfort.textContent =
      'Hover seats to preview camera angles, legroom, and screen sightlines. Click any seat to turn it golden.';
    inspPrice.textContent = '—';
    inspSightline.textContent = '';
    inspMetrics.hidden = true;
    return;
  }

  const tier = seat.tier;
  const isSelected = selectedIds.has(seat.id);

  inspBadge.textContent = seat.occupied
    ? `${tier.shortName} · Already Booked`
    : isSelected
      ? `${tier.shortName} · Selected (Golden)`
      : tier.name;

  inspBadge.style.background = seat.occupied
    ? 'rgba(100, 116, 139, 0.2)'
    : isSelected
      ? 'rgba(251, 191, 36, 0.22)'
      : 'rgba(255, 255, 255, 0.12)';

  inspBadge.style.color = seat.occupied
    ? '#94a3b8'
    : isSelected
      ? '#fbbf24'
      : '#f8fafc';

  inspTitle.textContent = `Row ${seat.row} · Seat ${seat.number}`;
  inspComfort.textContent = tier.comfort;
  inspPrice.textContent = seat.occupied ? 'Booked' : `$${tier.price}`;
  inspSightline.textContent = `${seat.sightlineScore}% Sightline`;

  inspMetrics.hidden = false;
  inspDist.textContent = `${seat.distFeet} ft to screen`;
  const angleLabel =
    seat.pitchDeg > 8 ? `↑ ${seat.pitchDeg}° Upward` : seat.pitchDeg < 0 ? `↓ ${Math.abs(seat.pitchDeg)}° Elevated` : `${seat.pitchDeg}° Eye-Level`;
  inspAngle.textContent = angleLabel;
  inspType.textContent = tier.features;
}

function renderBookingPanel() {
  const chosen = getSelectedSeatObjects();
  const hasChosen = chosen.length > 0;

  selectedEmptyEl.hidden = hasChosen;
  btnClearSeats.hidden = !hasChosen;
  btnCheckout.disabled = !hasChosen;
  btnSeatPov.disabled = !hasChosen && !hoveredSeat;

  selectedListEl.replaceChildren();
  let subtotal = 0;

  for (const s of chosen) {
    subtotal += s.tier.price;
    const li = document.createElement('li');
    li.className = 'selected-item';

    const meta = document.createElement('div');
    meta.className = 'selected-item-meta';
    const title = document.createElement('strong');
    title.textContent = `Row ${s.row} · Seat ${s.number}`;
    const sub = document.createElement('small');
    sub.textContent = `${s.tier.shortName} · $${s.tier.price}`;
    meta.append(title, sub);

    const actions = document.createElement('div');
    actions.className = 'selected-item-actions';

    const povBtn = document.createElement('button');
    povBtn.type = 'button';
    povBtn.className = 'btn-mini';
    povBtn.textContent = 'POV';
    povBtn.setAttribute('aria-label', `Preview 3D view from Row ${s.row} Seat ${s.number}`);
    povBtn.addEventListener('click', () => {
      theater.enterSeatPOV(s);
      setActivePreset('seat-pov');
      updateInspector(s);
    });

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-mini';
    removeBtn.textContent = '✕';
    removeBtn.setAttribute('aria-label', `Remove Row ${s.row} Seat ${s.number}`);
    removeBtn.addEventListener('click', () => {
      selectedIds.delete(s.id);
      syncAllUI();
    });

    actions.append(povBtn, removeBtn);
    li.append(meta, actions);
    selectedListEl.append(li);
  }

  const fee = chosen.length * 1.5;
  const total = subtotal + fee;
  ticketCountEl.textContent = String(chosen.length);
  subtotalEl.textContent = `$${subtotal.toFixed(2)}`;
  feeEl.textContent = `$${fee.toFixed(2)}`;
  totalEl.textContent = `$${total.toFixed(2)}`;
}

function setActivePreset(presetName) {
  for (const btn of presetButtons) {
    btn.classList.toggle('is-active', btn.dataset.preset === presetName);
  }
}

// --- Event Wiring ---
movieChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    const nextMovie = chip.dataset.movie;
    if (!nextMovie || nextMovie === currentMovieId) return;
    currentMovieId = nextMovie;
    for (const c of movieChips) {
      c.classList.toggle('is-active', c.dataset.movie === nextMovie);
    }
    selectedIds.clear();
    hoveredSeat = null;
    seats = generateSeats(currentMovieId);
    theater.loadSeats(seats);
    theater.setMovieVisual(currentMovieId);
    updateInspector(null);
    syncAllUI();
  });
});

presetButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = btn.dataset.preset;
    if (preset === 'seat-pov') {
      const targetSeat = hoveredSeat || getSelectedSeatObjects().at(-1);
      if (targetSeat) {
        theater.enterSeatPOV(targetSeat);
        setActivePreset('seat-pov');
      }
      return;
    }
    setActivePreset(preset);
    theater.applyPreset(preset, getSelectedSeatObjects());
  });
});

elevSlider.addEventListener('input', () => {
  const ratio = Number(elevSlider.value) / 100;
  setActivePreset(null);
  theater.setElevationRatio(ratio);
});

autoHoverToggle.addEventListener('change', () => {
  theater.setAutoHoverCam(autoHoverToggle.checked);
});

tierCards.forEach((card) => {
  card.addEventListener('click', () => {
    const tierId = card.dataset.tier;
    setActivePreset(null);
    theater.focusTier(tierId);
  });
});

btnClearSeats.addEventListener('click', () => {
  selectedIds.clear();
  syncAllUI();
});

// Keyboard shortcut: V for Seat POV, Escape to exit Seat POV
window.addEventListener('keydown', (ev) => {
  if (bookingDialog.open || hallRefDialog.open) return;
  if (ev.key === 'v' || ev.key === 'V') {
    const target = hoveredSeat || getSelectedSeatObjects().at(-1);
    if (target) {
      theater.enterSeatPOV(target);
      setActivePreset('seat-pov');
    }
  } else if (ev.key === 'Escape') {
    setActivePreset('overview');
    theater.applyPreset('overview');
  }
});

// Checkout Modal Flow
btnCheckout.addEventListener('click', () => {
  const chosen = getSelectedSeatObjects();
  if (chosen.length === 0) return;
  const movie = MOVIES[currentMovieId];
  const subtotal = chosen.reduce((acc, s) => acc + s.tier.price, 0);
  const total = subtotal + chosen.length * 1.5;

  checkoutForm.hidden = false;
  bookingConfirmedEl.hidden = true;

  dialogSeatSummary.innerHTML = '';
  const line1 = document.createElement('strong');
  line1.textContent = `${movie.title} (${movie.time} · ${movie.format})`;
  const line2 = document.createElement('div');
  line2.textContent = `Seats: ${chosen.map((s) => `${s.id} (${s.tier.shortName})`).join(', ')}`;
  const line3 = document.createElement('div');
  line3.textContent = `Total due: $${total.toFixed(2)} (incl. 3D booking fee)`;
  dialogSeatSummary.append(line1, line2, line3);

  bookingDialog.showModal();
});

btnCancelCheckout.addEventListener('click', () => {
  bookingDialog.close();
});

checkoutForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const chosen = getSelectedSeatObjects();
  if (chosen.length === 0) return;

  const guestName = document.getElementById('guest-name').value.trim();
  const guestEmail = document.getElementById('guest-email').value.trim();
  const movie = MOVIES[currentMovieId];
  const code = `AUR-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

  // Lock seats in the 3D hall
  for (const s of chosen) {
    s.occupied = true;
  }
  selectedIds.clear();
  syncAllUI();

  checkoutForm.hidden = true;
  bookingConfirmedEl.hidden = false;

  confirmedDetailsEl.textContent = `E-ticket pass sent to ${guestEmail} for ${guestName}. Your seats are now reserved in the 3D hall.`;
  ticketPassEl.innerHTML = '';
  const p1 = document.createElement('div');
  p1.innerHTML = `<strong>Pass Code:</strong> ${code}`;
  const p2 = document.createElement('div');
  p2.textContent = `${movie.title} · ${movie.time} · ${movie.format}`;
  const p3 = document.createElement('div');
  p3.textContent = `Hall 01 Seats: ${chosen.map((s) => s.id).join(', ')}`;
  ticketPassEl.append(p1, p2, p3);
});

btnHallRef.addEventListener('click', () => {
  hallRefDialog.showModal();
});
