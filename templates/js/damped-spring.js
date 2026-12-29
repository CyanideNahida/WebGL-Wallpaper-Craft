'use strict';
/**
 * WebGL-Wallpaper-Craft :: Analytical Damped Harmonic Spring & Quintic Smoother (MIT)
 *
 * Solves x'' + 2 * zeta * omega * x' + omega^2 * x = 0 analytically so interactive
 * drag-and-release physics remain 100% stable and frame-rate independent even in
 * 15-30 FPS power-saving modes or after OS wake spikes.
 */

function createDampedSpring(options = {}) {
  const omega = options.omega ?? 10.5;   // Natural angular frequency (rad/s)
  const zeta = options.zeta ?? 0.84;     // Damping ratio (<1 subtle overshoot, 1 critical)
  const snapPos = options.snapPos ?? 0.001;
  const snapVel = options.snapVel ?? 0.01;

  let x = 0;
  let v = 0;

  function step(dt, target = 0) {
    if (dt <= 0) return x;
    const dx = x - target;
    if (Math.abs(dx) < snapPos && Math.abs(v) < snapVel) {
      x = target;
      v = 0;
      return x;
    }

    const decay = zeta * omega;
    const fall = Math.exp(-decay * dt);

    if (zeta < 0.9999) {
      // Underdamped closed-form solution
      const freq = Math.sqrt(omega * omega - decay * decay);
      const c = Math.cos(freq * dt);
      const s = Math.sin(freq * dt) / freq;
      x = target + fall * (dx * c + (v + decay * dx) * s);
      v = fall * (v * c - (decay * v + omega * omega * dx) * s);
    } else if (zeta <= 1.0001) {
      // Critically damped closed-form solution
      const c2 = v + omega * dx;
      x = target + fall * (dx + c2 * dt);
      v = fall * (v - omega * c2 * dt);
    } else {
      // Overdamped closed-form solution
      const root = Math.sqrt(decay * decay - omega * omega);
      const r1 = -decay + root;
      const r2 = -decay - root;
      const c1 = (v - r2 * dx) / (r1 - r2);
      const c2 = dx - c1;
      const e1 = Math.exp(r1 * dt);
      const e2 = Math.exp(r2 * dt);
      x = target + c1 * e1 + c2 * e2;
      v = c1 * r1 * e1 + c2 * r2 * e2;
    }

    if (Math.abs(x - target) < snapPos && Math.abs(v) < snapVel) {
      x = target;
      v = 0;
    }
    return x;
  }

  return {
    step,
    get value() { return x; },
    get velocity() { return v; },
    set(nextX, nextV = 0) { x = nextX; v = nextV; },
    followExponential(target, dt, rate = 30) {
      x += (target - x) * (1 - Math.exp(-dt * rate));
      v = 0;
      return x;
    }
  };
}

/**
 * Velocity-continuous quintic layout smoother (ideal for shifting a wallpaper
 * subject smoothly when toggling a side HUD panel mid-transition).
 */
function createLayoutTransition(durationSec = 0.78) {
  let current = null;
  let from = 0;
  let to = 0;
  let vel = 0;
  let prevVel = 0;
  let u = 1;

  return {
    step(target, dt) {
      if (current === null) {
        current = from = to = target;
        return current;
      }
      if (target !== to) {
        from = current;
        to = target;
        prevVel = vel;
        u = 0;
      }
      u = Math.min(1, u + dt / Math.max(0.05, durationSec));
      const k = u * u * u * (10 + u * (-15 + 6 * u));
      const dk = 30 * u * u * (1 - u) * (1 - u);
      const coast = u * (1 - u) * (1 - u) * (1 - u);
      const dc = (1 - u) * (1 - u) * (1 - 4 * u);
      current = from + (to - from) * k + prevVel * coast;
      vel = (to - from) * dk + prevVel * dc;
      return current;
    }
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createDampedSpring, createLayoutTransition };
}
