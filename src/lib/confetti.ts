import confetti from "canvas-confetti";

const COLORS = ["#C09A70", "#E3CBA8", "#8A6740", "#D9B98F", "#1E1C1A", "#B08658"];
const Z = 9999;

/** Multi-stage celebratory confetti: a centre burst, side cannons, then a soft shower. */
export function celebrate(): void {
  confetti({
    particleCount: 180,
    spread: 100,
    startVelocity: 58,
    origin: { y: 0.55 },
    colors: COLORS,
    scalar: 1.15,
    zIndex: Z,
  });

  const end = Date.now() + 2600;
  (function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 58, origin: { x: 0, y: 0.75 }, colors: COLORS, zIndex: Z });
    confetti({ particleCount: 6, angle: 120, spread: 58, origin: { x: 1, y: 0.75 }, colors: COLORS, zIndex: Z });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();

  window.setTimeout(() => {
    confetti({
      particleCount: 140,
      spread: 170,
      startVelocity: 30,
      decay: 0.93,
      gravity: 0.8,
      origin: { y: 0.3 },
      colors: COLORS,
      shapes: ["circle", "square"],
      scalar: 0.9,
      zIndex: Z,
    });
  }, 500);
}
