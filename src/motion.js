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
 * A burst from a button: a ring spreads out and confetti flies off and falls
 * a little, in the text and accent colours, while the button pops.
 */
export function sparkle(button) {
  if (reduced()) return;
  const r = button.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const add = (className, size) => {
    const el = document.createElement("div");
    el.className = className;
    Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px`, margin: `${-size / 2}px 0 0 ${-size / 2}px` });
    document.body.append(el);
    return el;
  };

  const ring = add("spark-ring", 56);
  play(ring, [{ transform: "scale(.4)", opacity: 0.9 }, { transform: "scale(3.2)", opacity: 0 }], 520, "cubic-bezier(.1, .7, .3, 1)")
    .then(() => ring.remove());

  for (let i = 0; i < SPARKS; i++) {
    const size = 5 + Math.random() * 6;
    const dot = add(`spark${i % 2 ? " alt" : ""}${i % 3 ? "" : " square"}`, size);
    const angle = (i / SPARKS) * 2 * Math.PI + Math.random() * 0.4;
    const distance = (i % 2 ? 70 : 45) + Math.random() * 45;
    const dx = Math.cos(angle) * distance, dy = Math.sin(angle) * distance;
    const spin = (Math.random() - 0.5) * 540;
    play(dot, [
      { transform: "translate(0, 0) rotate(0) scale(.6)", opacity: 1 },
      { transform: `translate(${dx * 0.8}px, ${dy * 0.8}px) rotate(${spin * 0.6}deg) scale(1.1)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy + 28}px) rotate(${spin}deg) scale(.3)`, opacity: 0 },
    ], 700 + Math.random() * 200, "cubic-bezier(.15, .7, .35, 1)").then(() => dot.remove());
  }
  button.animate([{ transform: "scale(1)" }, { transform: "scale(1.1)", offset: 0.35 }, { transform: "scale(1)" }], 320);
}

/**
 * Lift the top card while its text fades, so what goes under the pile is blank.
 * `delay` lets a sparkle be seen first.
 */
export async function lift(card, delay = 0) {
  if (reduced()) return;
  await new Promise((resolve) => setTimeout(resolve, delay));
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
