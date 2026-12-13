// Card motion, with the Web Animations API. Every card goes back into the
// deck whatever the answer, since every card comes back; "Got it" also
// sparkles. Nothing here uses colour, so a noun's gender tint stays the only
// colour on a card. All of it is off when the system asks for reduced motion.

const EASE = "cubic-bezier(.4, 0, .2, 1)";
const LIFTED = "translateY(-14px) scale(1.01)";
const SPARKS = 12;

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const play = (el, keyframes, duration, easing = EASE) =>
  el.animate(keyframes, { duration, easing, fill: "forwards" }).finished;

/** A small burst of dots from a button. */
export function sparkle(button) {
  if (reduced()) return;
  const r = button.getBoundingClientRect();
  for (let i = 0; i < SPARKS; i++) {
    const dot = document.createElement("div");
    dot.className = i % 2 ? "spark alt" : "spark";
    dot.style.left = `${r.left + r.width / 2}px`;
    dot.style.top = `${r.top + r.height / 2}px`;
    document.body.append(dot);
    const angle = (i / SPARKS) * 2 * Math.PI + Math.random() * 0.3;
    const distance = 46 + Math.random() * 34;
    play(dot, [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${Math.cos(angle) * distance}px, ${Math.sin(angle) * distance}px) scale(.2)`, opacity: 0 },
    ], 560, "cubic-bezier(.1, .7, .3, 1)").then(() => dot.remove());
  }
  button.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)", offset: 0.4 }, { transform: "scale(1)" }], 260);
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
