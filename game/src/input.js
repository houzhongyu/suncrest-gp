// Unified keyboard and mouse input handler for driving, hopping/drifting, items, look-back, and menus.

export function createInputController(canvas, callbacks = {}) {
  const keys = new Set();
  const mouse = {
    leftDown: false,
    rightDown: false,
    itemQueued: false,
  };

  let itemEdgeQueued = false;

  const preventKeys = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Space', 'ShiftLeft', 'ShiftRight',
  ]);

  function onKeyDown(e) {
    if (e.code === 'Enter' && e.target instanceof HTMLButtonElement) return;
    if (preventKeys.has(e.code)) {
      e.preventDefault();
    }
    const wasDown = keys.has(e.code);
    keys.add(e.code);

    if (!wasDown) {
      if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'KeyX') {
        itemEdgeQueued = true;
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        callbacks.onPauseToggle?.();
      }
      if (e.code === 'KeyR') {
        callbacks.onRestart?.();
      }
      if (e.code === 'KeyM') {
        callbacks.onMuteToggle?.();
      }
      if (e.code === 'Enter') {
        callbacks.onConfirm?.();
      }
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onBlur() {
    keys.clear();
    itemEdgeQueued = mouse.itemQueued = false;
    mouse.leftDown = false;
    mouse.rightDown = false;
  }

  function onMouseDown(e) {
    if (e.target !== canvas) return;
    callbacks.onUserGesture?.();
    if (e.button === 0) {
      mouse.leftDown = true;
      mouse.itemQueued = true;
    } else if (e.button === 2) {
      mouse.rightDown = true;
    }
  }

  function onMouseUp(e) {
    if (e.button === 0) mouse.leftDown = false;
    if (e.button === 2) mouse.rightDown = false;
  }

  function onContextMenu(e) {
    if (e.target === canvas) e.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    sample() {
      const accel = (keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0;
      const brake = (keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0;
      const left = (keys.has('KeyA') || keys.has('ArrowLeft')) ? 1 : 0;
      const right = (keys.has('KeyD') || keys.has('ArrowRight')) ? 1 : 0;
      const drift = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyZ') || keys.has('KeyK') || mouse.rightDown;
      const lookBack = keys.has('KeyC') || keys.has('KeyB');
      const useItem = itemEdgeQueued || mouse.itemQueued;
      itemEdgeQueued = false;
      mouse.itemQueued = false;

      return {
        throttle: accel,
        brake,
        steer: right - left,
        drift,
        useItem,
        lookBack,
      };
    },
    isAccelerating() {
      return keys.has('KeyW') || keys.has('ArrowUp');
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
    },
  };
}
