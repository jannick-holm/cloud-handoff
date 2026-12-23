const stadium = document.querySelector(".stadium");
const track = stadium.querySelector(".track");
const baton = stadium.querySelector(".baton");
const commits = [...stadium.querySelectorAll(".commit")];
const status = stadium.querySelector(".status");
const buttons = {
  out: stadium.querySelector('[data-run="out"]'),
  in: stadium.querySelector('[data-run="in"]'),
};

const still = matchMedia("(prefers-reduced-motion: reduce)");
const HOME = 0.5;
const AWAY = 2.72;
const COMMITS = [2.12, 2.3, 2.48];

let position = HOME;
let frame = 0;
let shape;

function measure() {
  const style = getComputedStyle(track);
  const lane = stadium.querySelector(".line-1").offsetLeft;
  const lanes = Number(style.getPropertyValue("--lanes"));
  shape = {
    width: track.clientWidth,
    height: track.clientHeight,
    bend: parseFloat(style.borderTopLeftRadius),
    lane,
    home: lanes - 1,
    cloud: Math.max(1, lanes - 2),
  };
}

function laneAt(at) {
  const lap = ((at % 4) + 4) % 4;
  const ease = (from, to) => {
    const t = Math.min(1, Math.max(0, (lap - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  return shape.home + (shape.cloud - shape.home) * (ease(1.3, 1.7) - ease(3.3, 3.7));
}

function pointAt(at, lane = laneAt(at)) {
  const lap = ((at % 4) + 4) % 4;
  const leg = Math.floor(lap);
  const along = lap - leg;
  const offset = (lane + 0.5) * shape.lane;
  const radius = Math.max(shape.bend - offset, 1);
  const { width, height, bend } = shape;
  const across = width - bend * 2;
  const side = height - bend * 2;

  if (leg === 0) return { x: bend + across * along, y: height - offset, angle: 0 };
  if (leg === 2) return { x: width - bend - across * along, y: offset, angle: -180 };

  const arc = (Math.PI / 2) * radius;
  const distance = along * (arc * 2 + side);
  const right = leg === 1;
  let x;
  let y;
  let turn;

  if (distance < arc) {
    const t = distance / radius;
    x = Math.sin(t) * radius;
    y = Math.cos(t) * radius;
    turn = t;
    return right
      ? { x: width - bend + x, y: height - bend + y, angle: -(turn * 180) / Math.PI }
      : { x: bend - x, y: bend - y, angle: -180 - (turn * 180) / Math.PI };
  }

  if (distance < arc + side) {
    const run = distance - arc;
    return right
      ? { x: width - offset, y: height - bend - run, angle: -90 }
      : { x: offset, y: bend + run, angle: -270 };
  }

  const t = (distance - arc - side) / radius;
  x = Math.cos(t) * radius;
  y = Math.sin(t) * radius;
  turn = t;
  return right
    ? { x: width - bend + x, y: bend - y, angle: -90 - (turn * 180) / Math.PI }
    : { x: bend - x, y: height - bend + y, angle: -270 - (turn * 180) / Math.PI };
}

function place() {
  const { x, y, angle } = pointAt(position);
  baton.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${angle}deg)`;
  baton.classList.toggle("flip", angle < -95 && angle > -265);
  commits.forEach((mark, index) => {
    const spot = pointAt(COMMITS[index], shape.cloud);
    mark.style.transform = `translate(${spot.x}px, ${spot.y}px) translate(-50%, -50%)`;
    mark.classList.toggle("made", position > COMMITS[index] + 0.16 && position < 3.2);
  });
  stadium.dataset.leg = position > 1.5 && position < 3.5 ? "cloud" : "home";
}

function run(to, duration, done) {
  cancelAnimationFrame(frame);
  if (still.matches) {
    position = to;
    place();
    done();
    return;
  }
  const from = position;
  const began = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - began) / duration);
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    position = from + (to - from) * eased;
    place();
    if (t < 1) frame = requestAnimationFrame(step);
    else done();
  };
  frame = requestAnimationFrame(step);
}

function allow(next) {
  stadium.dataset.next = next ?? "";
  buttons.out.setAttribute("aria-disabled", String(next !== "out"));
  buttons.in.setAttribute("aria-disabled", String(next !== "in"));
}

function say(before, command = "", after = "") {
  const code = document.createElement("code");
  code.textContent = command;
  status.replaceChildren(before, ...(command ? [code, after] : []));
}

buttons.out.addEventListener("click", () => {
  if (buttons.out.getAttribute("aria-disabled") === "true") return;
  position = HOME;
  allow(null);
  say("Your branch and the handover are on their way.");
  run(AWAY, 3600, () => {
    allow("in");
    say("Claude is working and your computer can be off. Next: ", "/cloud:back", ".");
  });
});

buttons.in.addEventListener("click", () => {
  if (buttons.in.getAttribute("aria-disabled") === "true") return;
  allow(null);
  say("Bringing the commits home.");
  run(4 + HOME, 2800, () => {
    position = HOME;
    place();
    allow("out");
    say("Back in the same thread, with the new commits and a report.");
  });
});

for (const button of document.querySelectorAll("[data-copy]")) {
  const label = button.textContent;
  let timer;
  button.addEventListener("click", async () => {
    const source = document.getElementById(button.dataset.copy);
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(source.textContent.trim());
      button.textContent = "Copied. Paste it in a terminal";
    } catch {
      getSelection().selectAllChildren(source);
      button.textContent = "Selected. Copy with your keyboard";
    }
    timer = setTimeout(() => { button.textContent = label; }, 3200);
  });
}

baton.classList.add("placed");
measure();
place();
allow("out");
new ResizeObserver(() => { measure(); place(); }).observe(track);
