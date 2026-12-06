const limit = value => Math.max(-1, Math.min(1, value));
const shortestAngle = (angle, reference) => ((angle - reference + 540) % 360) - 180;

export function createMotion(canvas, tiltButton, invalidate) {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const sensor = window.DeviceOrientationEvent;
  const needsPermission = typeof sensor?.requestPermission === 'function';
  const canAsk = needsPermission && window.isSecureContext && navigator.maxTouchPoints > 0;
  let permissionPending = canAsk;
  let baseline;
  let finished = false;
  let cameraEnabled = true;
  let targetX = 0;
  let targetY = 0;
  const current = { x: 0, y: 0 };

  function setTarget(x, y) {
    targetX = limit(x);
    targetY = limit(y);
    if (finished && !preference.matches) invalidate();
  }

  function updateButton() {
    tiltButton.hidden = !(finished && cameraEnabled && permissionPending && !preference.matches);
  }

  function trackOrientation(event) {
    if (!finished || preference.matches || !Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
    const rotation = window.screen.orientation?.angle ?? window.orientation ?? 0;
    if (baseline?.rotation !== rotation) {
      baseline = { beta: event.beta, gamma: event.gamma, rotation };
      setTarget(0, 0);
      return;
    }
    const x = shortestAngle(event.gamma, baseline.gamma);
    const y = shortestAngle(event.beta, baseline.beta);
    const angle = rotation * Math.PI / 180;
    setTarget((x * Math.cos(angle) + y * Math.sin(angle)) / 18,
      (y * Math.cos(angle) - x * Math.sin(angle)) / 20);
  }

  if (sensor && !needsPermission) window.addEventListener('deviceorientation', trackOrientation);
  tiltButton.addEventListener('click', async () => {
    tiltButton.disabled = true;
    try {
      if (await sensor.requestPermission() === 'granted') {
        baseline = undefined;
        window.addEventListener('deviceorientation', trackOrientation);
      }
    } catch {
      // The pointer stays available if the system cannot enable motion sensing.
    } finally {
      permissionPending = false;
      updateButton();
    }
  });

  canvas.addEventListener('pointermove', event => {
    if (!finished || preference.matches || event.pointerType === 'touch') return;
    const rect = canvas.getBoundingClientRect();
    setTarget(2 * (event.clientX - rect.left) / rect.width - 1,
      2 * (event.clientY - rect.top) / rect.height - 1);
  });
  canvas.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'touch') setTarget(0, 0);
  });

  preference.addEventListener('change', () => {
    baseline = undefined;
    setTarget(0, 0);
    updateButton();
    if (finished) invalidate();
  });

  return {
    current,
    setCameraEnabled(value) {
      if(cameraEnabled===value) return;
      cameraEnabled=value;
      updateButton();
    },
    begin() {
      finished = false;
      cameraEnabled = true;
      baseline = undefined;
      targetX = current.x = 0;
      targetY = current.y = 0;
      updateButton();
    },
    finish() {
      finished = true;
      updateButton();
    },
    step(delta) {
      if (preference.matches) {
        current.x = current.y = 0;
        return false;
      }
      const follow = 1 - Math.exp(-Math.min(delta, 50) / 170);
      current.x += (targetX - current.x) * follow;
      current.y += (targetY - current.y) * follow;
      if (Math.abs(targetX - current.x) + Math.abs(targetY - current.y) > .001) return true;
      current.x = targetX;
      current.y = targetY;
      return false;
    },
  };
}
