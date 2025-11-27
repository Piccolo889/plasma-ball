const canvas = document.getElementById("plasma");
const ctx = canvas.getContext("2d");

const buzz = document.getElementById("buzz");
const zap = document.getElementById("zap");
const voltageSlider = document.getElementById("voltage");
const voltageLabel = document.getElementById("voltage-value");

let width = window.innerWidth;
let height = window.innerHeight;
let dpr = window.devicePixelRatio || 1;

let centerX = width / 2;
let centerY = height / 2;

let pointerId = null;
let mouseX = null;
let mouseY = null;
let isPointerDown = false;
let buzzVolume = 0;
let zapVolume = 0;
let audioPrimed = false;
let interactionSeed = 0;

// Normalized 0.0-1.0 voltage
let voltage = Number(voltageSlider.value) / Number(voltageSlider.max);


// Resize handling
function handleResize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = window.devicePixelRatio || 1;

  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  centerX = width / 2;
  centerY = height / 2;
}
window.addEventListener("resize", handleResize);
handleResize();

// Voltage UI
voltageLabel.textContent = voltageSlider.value;

voltageSlider.addEventListener("input", () => {
  voltage = Number(voltageSlider.value) / Number(voltageSlider.max);
  voltageLabel.textContent = voltageSlider.value;
  updateAudio();
});

// Helpers
function lerp(a, b, t) {
  return a + (b - a) * t;
}

function primeAudio() {
  if (audioPrimed) return;
  audioPrimed = true;
  if (buzz) buzz.currentTime = 0;
  if (zap) zap.currentTime = 0;
}

// Background hum + zap logic
function updateAudio() {
  const buzzTarget =
    voltage === 0
      ? 0
      : 0.08 + 0.6 * voltage + (isPointerDown ? 0.12 : 0);
  buzzVolume = lerp(buzzVolume, buzzTarget, 0.08);

  if (buzz) {
    buzz.volume = Math.min(1, buzzVolume);
    buzz.loop = true;
    if (buzz.volume > 0.001) {
      if (buzz.paused) buzz.play().catch(() => {});
    } else if (!buzz.paused) {
      buzz.pause();
      buzz.currentTime = 0;
    }
  }

  const zapTarget =
    isPointerDown && voltage > 0 ? 0.35 + 0.65 * voltage : 0;
  zapVolume = lerp(zapVolume, zapTarget, 0.12);

  if (zap) {
    zap.volume = Math.min(1, zapVolume);
    zap.loop = true;
    if (zapVolume > 0.01) {
      if (zap.paused) zap.play().catch(() => {});
    } else if (!zap.paused) {
      zap.pause();
      zap.currentTime = 0;
    }
  }
}

// Drawing
function clearCanvas() {
  ctx.clearRect(0, 0, width, height);
}

function drawBackground() {
  const maxR = Math.max(width, height) * 0.7;
  const grad = ctx.createRadialGradient(
    centerX,
    centerY,
    0,
    centerX,
    centerY,
    maxR
  );

  grad.addColorStop(0, "rgba(10, 10, 40, 1)");
  grad.addColorStop(0.7, "rgba(2, 2, 15, 1)");
  grad.addColorStop(1, "rgba(0, 0, 0, 1)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

function drawCore(timeSec) {
  const baseRadius = Math.min(width, height) * 0.18;

  const pulseAmp = 0.02 + voltage * 0.08;
  const pulse = 1 + pulseAmp * Math.sin(timeSec * 2.5);

  const radius = baseRadius * pulse;

  const grad = ctx.createRadialGradient(
    centerX,
    centerY,
    radius * 0.1,
    centerX,
    centerY,
    radius
  );

  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.3, "rgba(160, 210, 255, 0.95)");
  grad.addColorStop(0.7, "rgba(100, 60, 200, 0.7)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawGlass() {
  const r = Math.min(width, height) * 0.35;
  ctx.save();
  ctx.lineWidth = Math.max(2, r * 0.012);

  const ring = ctx.createRadialGradient(
    centerX,
    centerY,
    r * 0.6,
    centerX,
    centerY,
    r
  );
  ring.addColorStop(0, "rgba(180, 200, 255, 0.08)");
  ring.addColorStop(0.5, "rgba(120, 150, 220, 0.18)");
  ring.addColorStop(1, "rgba(200, 220, 255, 0.35)");

  ctx.strokeStyle = ring;
  ctx.beginPath();
  ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
  ctx.stroke();

  const hlR = r * 0.35;
  const hlGrad = ctx.createRadialGradient(
    centerX - r * 0.25,
    centerY - r * 0.25,
    0,
    centerX - r * 0.25,
    centerY - r * 0.25,
    hlR
  );
  hlGrad.addColorStop(0, "rgba(255, 255, 255, 0.22)");
  hlGrad.addColorStop(1, "rgba(255, 255, 255, 0)");

  ctx.fillStyle = hlGrad;
  ctx.beginPath();
  ctx.arc(centerX - r * 0.25, centerY - r * 0.25, hlR, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBolt(sx, sy, ex, ey, options = {}) {
  const segments = options.segments ?? 22;
  const jitter = options.jitter ?? 18;
  const lineWidth = options.lineWidth ?? 2;
  const alpha = options.alpha ?? 0.85;
  const seed = options.seed ?? 0;
  const flicker = options.flicker ?? 0;

  const baseSeed = seed + flicker * 31;
  const noise = (offset) => {
    const x = Math.sin(baseSeed + offset * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };

  ctx.beginPath();
  ctx.moveTo(sx, sy);

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const xBase = sx + (ex - sx) * t;
    const yBase = sy + (ey - sy) * t;
    const x = xBase + (noise(i * 2) - 0.5) * jitter;
    const y = yBase + (noise(i * 2 + 1) - 0.5) * jitter;
    ctx.lineTo(x, y);
  }

  ctx.lineTo(ex, ey);

  ctx.strokeStyle = `rgba(160, 210, 255, ${alpha})`;
  ctx.lineWidth = lineWidth;
  ctx.shadowBlur = 25 + jitter * 0.6;
  ctx.shadowColor = "rgba(170, 220, 255, 1)";
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
}

function drawIdleArcs(flicker) {
  if (voltage <= 0) return;

  const count = Math.floor(1 + voltage * 4);
  const coreRadius = Math.min(width, height) * 0.18;

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;

    const minR = coreRadius * 0.6;
    const maxR = coreRadius * (1.2 + voltage * 0.4);
    const r = minR + Math.random() * (maxR - minR);

    const ex = centerX + Math.cos(angle) * r;
    const ey = centerY + Math.sin(angle) * r;

    const jitter = 8 + voltage * 14;
    const alpha = 0.3 + voltage * 0.4;

    drawBolt(centerX, centerY, ex, ey, {
      segments: 16,
      jitter,
      lineWidth: 1.5,
      alpha,
      seed: i * 97,
      flicker,
    });
  }
}

function drawClickArcs(flicker) {
  if (!isPointerDown || mouseX === null || mouseY === null) return;

  const baseCount = 3;
  const extra = Math.floor(voltage * 7);
  const count = baseCount + extra;

  const baseJitter = 14;
  const jitterBoost = 24 * voltage;
  const seedBase = Math.floor(interactionSeed * 997);

  for (let i = 0; i < count; i++) {
    const jitter = baseJitter + jitterBoost + (i % 2) * 4;
    const alpha = 0.7 + voltage * 0.3;

    drawBolt(centerX, centerY, mouseX, mouseY, {
      segments: 24,
      jitter,
      lineWidth: 2.2,
      alpha,
      seed: seedBase + i * 53,
      flicker,
    });
  }

  const glowR = 40 + 30 * voltage;
  const grad = ctx.createRadialGradient(
    mouseX,
    mouseY,
    0,
    mouseX,
    mouseY,
    glowR
  );
  grad.addColorStop(0, "rgba(200, 230, 255, 0.9)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(mouseX, mouseY, glowR, 0, Math.PI * 2);
  ctx.fill();
}

// Pointer events
function handlePointerDown(e) {
  isPointerDown = true;
  pointerId = e.pointerId;
  interactionSeed = Math.random() * 1000;
  mouseX = e.clientX;
  mouseY = e.clientY;

  if (canvas.setPointerCapture) {
    canvas.setPointerCapture(pointerId);
  }

  primeAudio();
  updateAudio();
}

function handlePointerMove(e) {
  if (!isPointerDown || (pointerId !== null && e.pointerId !== pointerId))
    return;
  mouseX = e.clientX;
  mouseY = e.clientY;
}

function handlePointerUp(e) {
  if (pointerId !== null && e.pointerId !== pointerId) return;
  isPointerDown = false;
  pointerId = null;

  if (canvas.releasePointerCapture) {
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch (_) {}
  }

  updateAudio();
}

function handlePointerCancel(e) {
  handlePointerUp(e);
}

// Attach pointer events
canvas.addEventListener("pointerdown", handlePointerDown);
canvas.addEventListener("pointermove", handlePointerMove);
canvas.addEventListener("pointerup", handlePointerUp);
canvas.addEventListener("pointercancel", handlePointerCancel);
canvas.addEventListener("pointerleave", handlePointerUp);

// Main loop
function animate(timestamp) {
  const timeSec = timestamp * 0.001;
  const flicker = Math.floor(timeSec * 20);

  clearCanvas();
  drawBackground();
  drawCore(timeSec);
  ctx.globalCompositeOperation = "lighter";
  drawIdleArcs(flicker);
  drawClickArcs(flicker);
  ctx.globalCompositeOperation = "source-over";
  drawGlass();
  updateAudio();

  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
