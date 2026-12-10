export function bindConfirmationAction(button, action, performance) {
  if (!button) return;
  let press = null;
  let lastTouchActivation = -Infinity;
  button.addEventListener('pointerdown', (event) => {
    if ((event.pointerType === 'touch' || event.pointerType === 'pen') && !button.disabled) {
      press = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  });
  button.addEventListener('pointercancel', () => { press = null; });
  button.addEventListener('pointerup', (event) => {
    const start = press;
    press = null;
    if (!start || start.id !== event.pointerId || button.disabled) return;
    const rect = button.getBoundingClientRect();
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12 ||
        event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) return;
    // Some installed iOS sessions omit the synthesized click after a modal tap.
    // Handle the completed tap directly and ignore its follow-up click if one arrives.
    event.preventDefault();
    event.stopPropagation();
    lastTouchActivation = performance.now();
    action();
  });
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (button.disabled || performance.now() - lastTouchActivation < 700) return;
    action();
  });
}
