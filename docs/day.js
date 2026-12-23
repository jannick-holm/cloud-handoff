const hero = document.querySelector(".window");
const dial = hero.querySelector('input[type="range"]');
const status = hero.querySelector(".status");
const still = matchMedia("(prefers-reduced-motion: reduce)");

const parts = {
  evening: {
    value: "Evening, at your desk",
    say: ["Press ", "/cloud:handoff", ", or drag the sun."],
  },
  night: {
    value: "Night, computer off",
    say: ["Each new leaf is a commit. Your computer can be off."],
  },
  morning: {
    value: "Morning, back at your desk",
    say: ["Back in the same thread, with the new commits and a report."],
  },
};

const turns = [[21, 26], [72, 78]];

let time = Number(dial.value);
let settled = time;
let frame = 0;

function partOf(value) {
  if (value < 23.5) return "evening";
  return value < 75 ? "night" : "morning";
}

function say([before, command, after]) {
  if (!command) {
    status.replaceChildren(before);
    return;
  }
  const code = document.createElement("code");
  code.textContent = command;
  status.replaceChildren(before, code, after);
}

function show(value) {
  time = value;
  hero.style.setProperty("--t", (value / 100).toFixed(4));
  dial.value = value;
  const part = partOf(value);
  if (part === hero.dataset.part) return;
  hero.dataset.part = part;
  dial.setAttribute("aria-valuetext", parts[part].value);
  say(parts[part].say);
}

function travel(to) {
  cancelAnimationFrame(frame);
  const from = time >= to ? 0 : time;
  if (still.matches) {
    show(to);
    settled = to;
    return;
  }
  const began = performance.now();
  const length = 900 + (to - from) * 44;
  const step = (now) => {
    const t = Math.min(1, Math.max(0, (now - began) / length));
    const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    show(from + (to - from) * eased);
    if (t < 1) frame = requestAnimationFrame(step);
    else settled = to;
  };
  frame = requestAnimationFrame(step);
}

dial.addEventListener("input", () => {
  cancelAnimationFrame(frame);
  show(Number(dial.value));
});

dial.addEventListener("change", () => {
  const turn = turns.find(([from, to]) => time > from && time < to);
  if (turn) show(time >= settled ? turn[1] : turn[0]);
  settled = time;
});

for (const button of hero.querySelectorAll("[data-to]")) {
  button.addEventListener("click", () => travel(Number(button.dataset.to)));
}

for (const button of document.querySelectorAll("[data-copy]")) {
  const label = button.textContent;
  let timer;
  button.addEventListener("click", async () => {
    const source = document.getElementById(button.dataset.copy);
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(source.textContent.trim());
      button.textContent = "Copied. Paste in a terminal";
    } catch {
      getSelection().selectAllChildren(source);
      button.textContent = "Selected. Now copy it";
    }
    timer = setTimeout(() => { button.textContent = label; }, 3200);
  });
}

show(time);
