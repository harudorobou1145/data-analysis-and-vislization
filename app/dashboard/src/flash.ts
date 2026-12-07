const KEY = 'cognivis:flash-heading';

export function requestFlash() {
  try {
    sessionStorage.setItem(KEY, '1');
  } catch {
    /* ignore storage failures */
  }
}

export function consumeFlash(): boolean {
  try {
    const value = sessionStorage.getItem(KEY) === '1';
    if (value) sessionStorage.removeItem(KEY);
    return value;
  } catch {
    return false;
  }
}

export function flashElement(target: HTMLElement) {
  target.classList.remove('footnote-target-flash');
  void target.offsetWidth;
  target.classList.add('footnote-target-flash');
  window.setTimeout(() => target.classList.remove('footnote-target-flash'), 1700);
}

export function afterScrollSettled(callback: () => void) {
  let last = window.scrollY;
  let stable = 0;
  let frames = 0;
  const tick = () => {
    const current = window.scrollY;
    if (Math.abs(current - last) < 1) stable += 1;
    else { stable = 0; last = current; }
    frames += 1;
    if (stable >= 6 || frames > 300) callback();
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
