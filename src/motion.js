// Card motion, with the Web Animations API. Every card goes back into the
// deck whatever the answer, since every card comes back; "Got it" also
// sparkles. Nothing here uses colour, so a noun's gender tint stays the only
// colour on a card. All of it is off when the system asks for reduced motion.

const EASE = "cubic-bezier(.4, 0, .2, 1)";
const LIFTED = "translateY(-14px) scale(1.01)";
const SPARKS = 22;

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const play = (el, keyframes, duration, easing = EASE) =>
  el.animate(keyframes, { duration, easing, fill: "forwards" }).finished;

/**
 * A burst of confetti from a button, in ink and grey: mixed sizes, some
 * square and spinning, flying out and falling a little while the button pops.
 */
export function sparkle(button) {
  if (reduced()) return;
  const r = button.getBoundingClientRect();
  for (let i = 0; i < SPARKS; i++) {
    const size = 5 + Math.random() * 6;
    const square = Math.random() < 1 / 3;
    const dot = document.createElement("div");
    dot.className = `spark${i % 2 ? " alt" : ""}${square ? " square" : ""}`;
    Object.assign(dot.style, {
      left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px`,
      width: `${size}px`, height: `${size}px`, margin: `${-size / 2}px 0 0 ${-size / 2}px`,
    });
    document.body.append(dot);
    const angle = (i / SPARKS) * 2 * Math.PI + Math.random() * 0.4;
    const distance = 45 + Math.random() * 70;
    const dx = Math.cos(angle) * distance, dy = Math.sin(angle) * distance;
    const spin = square ? (Math.random() - 0.5) * 540 : 0;
    play(dot, [
      { transform: "translate(0, 0) rotate(0) scale(.7)", opacity: 1 },
      { transform: `translate(${dx * 0.8}px, ${dy * 0.8}px) rotate(${spin * 0.6}deg) scale(1.05)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy + 28}px) rotate(${spin}deg) scale(.25)`, opacity: 0 },
    ], 800 * (0.85 + Math.random() * 0.3), "cubic-bezier(.15, .7, .35, 1)").then(() => dot.remove());
  }
  button.animate([{ transform: "scale(1)" }, { transform: "scale(1.1)", offset: 0.35 }, { transform: "scale(1)" }], 300);
}

/** Lift the top card while its text fades, so what goes under the pile is blank. */
export async function lift(card) {
  if (reduced()) return;
  await Promise.all([
    play(card, [{ transform: "none" }, { transform: LIFTED }], 150, "ease-out"),
    play(card.querySelector(".face"), [{ opacity: 1 }, { opacity: 0 }], 150, "ease-out"),
  ]);
}

/**
 * Slide a lifted card under the pile of `deck` while the deck's new top card
 * rises from the pile and its text fades in, as one motion.
 */
export function tuck(old, deck) {
  if (reduced() || !deck) return;
  old.className = "card leaving"; // under the pile, blank, no gender tint
  deck.append(old);
  play(old, [
    { transform: LIFTED, opacity: 1 },
    { opacity: 0, offset: 0.6 },
    { transform: "translateY(30px) scale(.9)", opacity: 0 },
  ], 340).then(() => old.remove());
  const next = deck.querySelector(".card:not(.leaving)");
  if (!next) return;
  play(next, [{ transform: "translateY(10px) scale(.95)" }, { transform: "none" }], 340);
  play(next.querySelector(".face"), [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], 340, "ease-out");
}
