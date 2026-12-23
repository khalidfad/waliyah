"use strict";

const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const birthday = new Date(2026, 11, 29, 0, 0, 0);
let surprisesUnlocked = false;

function unlockBirthdaySurprises() {
  if (surprisesUnlocked || Date.now() < birthday.getTime()) return;
  surprisesUnlocked = true;

  document.querySelectorAll("[data-birthday-lock]").forEach(panel => {
    panel.hidden = true;
  });
  document.querySelectorAll("[data-birthday-unlock]").forEach(surprise => {
    surprise.hidden = false;
  });
  $("letter-cta").textContent = "Open your birthday letter";
  $("hero-cta").href = "#letter";
  $("unlock-announcement").hidden = false;
}

function updateCountdown() {
  updateDailyChapter();
  updateNextChapterClock();
  const remaining = Math.max(0, birthday.getTime() - Date.now());
  const seconds = Math.ceil(remaining / 1000);
  const values = {
    days: Math.floor(seconds / 86400),
    hours: Math.floor(seconds / 3600) % 24,
    minutes: Math.floor(seconds / 60) % 60,
    seconds: seconds % 60
  };
  for (const [id, value] of Object.entries(values)) {
    const digit = $(id);
    const text = String(value).padStart(2, "0");
    if (digit.textContent !== text) {
      digit.textContent = text;
      if (!reducedMotion.matches && digit.animate) {
        digit.animate([{ opacity: .4, transform: "translateY(5px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 300, easing: "ease-out" });
      }
    }
  }
  if (remaining === 0) {
    $("countdown-caption").textContent = "Chapter 34 is here! Happy birthday, Wally.";
    $("countdown").hidden = true;
    unlockBirthdaySurprises();
    return false;
  }
  return true;
}

const canvas = $("confetti");
const ctx = canvas.getContext("2d");
let particles = [];
let frame = 0;
const colors = ["#a83f54", "#c3a16b", "#e9b1bb", "#50775a", "#f7e7ce"];

function confetti(count = 95, origin = { x: innerWidth / 2, y: innerHeight * .4 }) {
  if (reducedMotion.matches || !ctx) return;
  const width = innerWidth;
  const height = innerHeight;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 4 + Math.random() * 10;
    particles.push({
      x: origin.x, y: origin.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 4,
      size: 4 + Math.random() * 6, rotation: Math.random() * 6,
      spin: (Math.random() - .5) * .25,
      color: colors[i % colors.length], life: 170
    });
  }
  if (!frame) frame = requestAnimationFrame(drawConfetti);
}

function drawConfetti() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  for (const p of particles) {
    p.x += p.vx; p.y += p.vy;
    p.vy += .13; p.vx *= .992; p.rotation += p.spin; p.life--;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.globalAlpha = Math.min(1, p.life / 40);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * .55);
    ctx.restore();
  }
  particles = particles.filter(p => p.life > 0 && p.y < innerHeight + 30);
  frame = particles.length ? requestAnimationFrame(drawConfetti) : 0;
}

let soundEnabled = false;
let audioContext;
function playChime() {
  if (!soundEnabled || !audioContext) return;
  const start = audioContext.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((frequency, i) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const time = start + i * .12;
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.001, time);
    gain.gain.exponentialRampToValueAtTime(.075, time + .035);
    gain.gain.exponentialRampToValueAtTime(.001, time + .55);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(time);
    oscillator.stop(time + .6);
  });
}

$("sound-button").addEventListener("click", async () => {
  if (soundEnabled) {
    soundEnabled = false;
  } else {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) {
      $("sound-label").textContent = "Chimes unavailable";
      return;
    }
    try {
      audioContext ||= new Audio();
      await audioContext.resume();
      soundEnabled = true;
      playChime();
    } catch {
      $("sound-label").textContent = "Chimes unavailable";
      return;
    }
  }
  $("sound-button").setAttribute("aria-pressed", String(soundEnabled));
  $("sound-label").textContent = soundEnabled ? "Chimes on" : "Chimes off";
});

$("celebrate").addEventListener("click", () => {
  confetti(150);
  playChime();
});

const envelope = $("envelope");
const letter = $("birthday-letter");
envelope.addEventListener("click", () => {
  if (!surprisesUnlocked || envelope.classList.contains("opening")) return;
  envelope.setAttribute("aria-expanded", "true");
  envelope.classList.add("opening");
  playChime();
  const revealLetter = () => {
    envelope.hidden = true;
    envelope.classList.remove("opening");
    letter.hidden = false;
    letter.focus({ preventScroll: true });
    confetti(40);
  };
  if (reducedMotion.matches) revealLetter();
  else setTimeout(revealLetter, 650);
});
$("close-letter").addEventListener("click", () => {
  if (!surprisesUnlocked) return;
  letter.hidden = true;
  envelope.hidden = false;
  envelope.setAttribute("aria-expanded", "false");
  envelope.focus({ preventScroll: true });
});

const memories = [
  { image: "birthday-2022.webp", title: "A day in the sunshine", date: "29 DEC 2022", alt: "Waliyah outdoors in a bright pink headscarf and black dress" },
  { image: "birthday-2023.webp", title: "Pretty in pink", date: "30 DEC 2023", alt: "Waliyah smiling in a pink outfit and red headscarf" },
  { image: "dec-2024.jpg", title: "Timeless elegance", date: "8 DEC 2024", alt: "Black and white portrait of Waliyah in a patterned dress" },
  { image: "birthday-2024.jpg", title: "A little blue serenity", date: "29 DEC 2024", alt: "Waliyah smiling in a blue dress and headscarf" },
  { image: "birthday-2025.jpg", title: "A beautiful chapter", date: "29 DEC 2025", alt: "Waliyah in a copper dress and green headscarf" },
  { image: "oct-2026.jpg", title: "That lovely smile", date: "24 OCT 2026", alt: "Close-up portrait of Waliyah in a coral headscarf" },
  { image: "nov-2026.jpg", title: "In full bloom", date: "30 NOV 2026", alt: "Waliyah wearing an elegant pink and purple outfit" }
];
const grid = $("memory-grid");
const dialog = $("photo-dialog");
let activePhoto = 0;
let lastPhotoButton;
const galleryMemories = memories.slice(0, 6);

galleryMemories.forEach((memory, index) => {
  const button = document.createElement("button");
  button.className = "memory-card";
  button.type = "button";
  button.innerHTML = `<div class="memory-image"><img src="assets/${memory.image}" alt="${memory.alt}" loading="lazy" decoding="async"></div><div class="memory-caption"><strong>${memory.title}</strong><span>${memory.date}</span></div>`;
  button.addEventListener("click", () => openPhoto(index, button));
  grid.append(button);
});
let heroPhoto = 6;
document.querySelector(".portrait").addEventListener("click", () => openPhoto(heroPhoto, document.querySelector(".portrait")));
const portrait = document.querySelector(".portrait");
portrait.setAttribute("tabindex", "0");
portrait.setAttribute("role", "button");
portrait.setAttribute("aria-label", "View Waliyah's portrait");
portrait.style.cursor = "pointer";
portrait.addEventListener("keydown", event => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    openPhoto(heroPhoto, portrait);
  }
});

function showPhoto(index) {
  activePhoto = (index + memories.length) % memories.length;
  const memory = memories[activePhoto];
  $("dialog-image").src = "assets/" + memory.image;
  $("dialog-image").alt = memory.alt;
  if (!reducedMotion.matches && $("dialog-image").animate) {
    $("dialog-image").animate([{ opacity: .35, transform: "scale(.97)" }, { opacity: 1, transform: "scale(1)" }], { duration: 350, easing: "ease-out" });
  }
  $("dialog-caption").textContent = `${memory.title} · ${memory.date} · ${activePhoto + 1} / ${memories.length}`;
}
function openPhoto(index, trigger) {
  lastPhotoButton = trigger;
  showPhoto(index);
  dialog.showModal();
  $("dialog-close").focus();
}
$("dialog-close").addEventListener("click", () => dialog.close());
$("photo-prev").addEventListener("click", () => showPhoto(activePhoto - 1));
$("photo-next").addEventListener("click", () => showPhoto(activePhoto + 1));
dialog.addEventListener("close", () => lastPhotoButton?.focus({ preventScroll: true }));
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") showPhoto(activePhoto - 1);
  if (event.key === "ArrowRight") showPhoto(activePhoto + 1);
});
let touchStart = 0;
dialog.addEventListener("touchstart", event => { touchStart = event.changedTouches[0].clientX; }, { passive: true });
dialog.addEventListener("touchend", event => {
  const distance = event.changedTouches[0].clientX - touchStart;
  if (Math.abs(distance) > 50) showPhoto(activePhoto + (distance > 0 ? -1 : 1));
}, { passive: true });

const wishes = [
  "May your heart always find peace.", "May Allah grant you barakah in every day.",
  "May your quiet prayers be answered beautifully.", "May good health walk beside you.",
  "May your laughter fill more rooms.", "May your writing find the hearts that need it.",
  "May you find time for the things you love.", "May you be surrounded by sincere friendship.",
  "May every difficulty lead to ease.", "May you always have reasons to be grateful.",
  "May your mornings feel gentle.", "May you discover beauty in ordinary things.",
  "May your courage be rewarded.", "May new doors open at the right time.",
  "May your dreams feel closer each year.", "May your kindness return to you tenfold.",
  "May you feel loved in a thousand little ways.", "May your home be filled with serenity.",
  "May your faith deepen and comfort you.", "May unexpected goodness find you.",
  "May your boundaries protect your peace.", "May you travel to places that inspire you.",
  "May you give yourself permission to rest.", "May your mind stay curious and free.",
  "May your words bring light to someone’s day.", "May your friendships deepen beautifully.",
  "May your creativity flourish.", "May you celebrate every small victory.",
  "May you find joy in the journey of becoming.", "May Allah guide and protect you always.",
  "May your future hold beautiful surprises.", "May you be proud of how far you’ve come.",
  "May you keep finding reasons to smile again.", "May chapter 34 be your most beautiful yet."
];
let remainingWishes = [...wishes.keys()];
const wishCard = document.querySelector(".wish-card");

function drawWish() {
  if (!surprisesUnlocked || remainingWishes.length === 0) return;
  const position = Math.floor(Math.random() * remainingWishes.length);
  const [index] = remainingWishes.splice(position, 1);
  const discovered = wishes.length - remainingWishes.length;
  $("wish-number").textContent = `WISH ${String(discovered).padStart(2, "0")} OF 34`;
  $("wish-text").textContent = wishes[index];
  $("wish-progress").textContent = `${discovered} of 34 wishes discovered`;
  wishCard.classList.remove("pop");
  void wishCard.offsetWidth;
  wishCard.classList.add("pop");
  playChime();

  if (remainingWishes.length === 0) {
    $("draw-wish").disabled = true;
    $("draw-wish").textContent = "All 34 wishes found!";
    $("jar-button").disabled = true;
    $("reset-wishes").hidden = false;
    confetti(120);
  }
}
$("draw-wish").addEventListener("click", drawWish);
$("jar-button").addEventListener("click", drawWish);
$("reset-wishes").addEventListener("click", () => {
  if (!surprisesUnlocked) return;
  remainingWishes = [...wishes.keys()];
  $("wish-number").textContent = "A LITTLE JOY, JUST FOR YOU";
  $("wish-text").textContent = "Good things are waiting to be found.";
  $("wish-progress").textContent = "0 of 34 wishes discovered";
  $("draw-wish").disabled = false;
  $("draw-wish").innerHTML = 'Pick a wish <span aria-hidden="true">✳</span>';
  $("jar-button").disabled = false;
  $("reset-wishes").hidden = true;
  $("draw-wish").focus();
});

$("blow-candles").addEventListener("click", () => {
  if (!surprisesUnlocked) return;
  $("cake-art").classList.add("out");
  $("cake-message").textContent = "Ameen! May your beautiful wish find its way to you.";
  $("blow-candles").hidden = true;
  $("relight-candles").hidden = false;
  $("relight-candles").focus({ preventScroll: true });
  confetti(180);
  playChime();
});
$("relight-candles").addEventListener("click", () => {
  if (!surprisesUnlocked) return;
  $("cake-art").classList.remove("out");
  $("cake-message").textContent = "Close your eyes, make a quiet dua, then blow out your candles.";
  $("blow-candles").hidden = false;
  $("relight-candles").hidden = true;
  $("blow-candles").focus({ preventScroll: true });
});

// A suspended phone tab can refresh the countdown immediately when revisited.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !surprisesUnlocked) updateCountdown();
});

// The official lyric video stays in a small on-page player while visitors scroll.
const musicButton = $("music-button");
const musicPanel = $("music-panel");
const musicVideo = $("music-video");

function closeMusic() {
  musicVideo.replaceChildren();
  musicPanel.hidden = true;
  musicButton.setAttribute("aria-expanded", "false");
  $("music-label").textContent = "Play Labyrinth";
}

musicButton.addEventListener("click", () => {
  if (!musicPanel.hidden) {
    closeMusic();
    return;
  }
  const player = document.createElement("iframe");
  player.title = "Taylor Swift – Labyrinth (official lyric video)";
  player.src = "https://www.youtube-nocookie.com/embed/xTXsKMXUi7w?autoplay=1&playsinline=1&rel=0";
  player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  player.allowFullscreen = true;
  player.referrerPolicy = "strict-origin-when-cross-origin";
  musicVideo.append(player);
  musicPanel.hidden = false;
  musicButton.setAttribute("aria-expanded", "true");
  $("music-label").textContent = "Stop music";
});
$("music-close").addEventListener("click", () => {
  closeMusic();
  musicButton.focus({ preventScroll: true });
});

// Scroll reveals start only when supported, keeping all content available without animation.
function initScrollReveals() {
  if (reducedMotion.matches || !("IntersectionObserver" in window)) return;
  const elements = document.querySelectorAll(".daily-intro, .experience-stage, .daily-gift, .section-intro, .letter-wrap, .section-heading, .memory-card, .gallery-footer, .wish-intro, .wish-lock, .wish-visual, .writing-section > .eyebrow, .writing-section > h2, .writing-section > p, .reading-card, .finale > h2, .finale-lock, .finale > [data-birthday-unlock]");
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("revealed");
      observer.unobserve(entry.target);
    }
  }, { threshold: .12 });
  elements.forEach((element, index) => {
    element.classList.add("scroll-reveal");
    element.style.setProperty("--reveal-delay", `${(index % 3) * 90}ms`);
    observer.observe(element);
  });
}
initScrollReveals();

function updateScrollProgress() {
  const root = document.documentElement;
  const total = root.scrollHeight - root.clientHeight;
  $("scroll-progress").style.transform = `scaleX(${total > 0 ? root.scrollTop / total : 0})`;
}
window.addEventListener("scroll", updateScrollProgress, { passive: true });
window.addEventListener("resize", updateScrollProgress);
updateScrollProgress();


const dailyChapters = [
  {
    theme: "rose", name: "The first turn", symbol: "✦", photo: 6,
    heading: "Something lovely", emphasis: "is coming.",
    description: "Seven days, seven little surprises, and a celebration waiting at the end. Follow a new turn of the labyrinth every day, Wally.",
    title: "A little mystery.", prompt: "Every great story begins somewhere. There’s a tiny surprise waiting behind this door.",
    card: "A riddle, just for you.", answer: "What can be collected without taking up space, and becomes more precious with time? Little moments of joy. Keep collecting yours, Wally.",
    next: "Tomorrow brings a different colour and a little reminder."
  },
  {
    theme: "lavender", name: "The gentle pause", symbol: "☾", photo: 3,
    heading: "Take a breath,", emphasis: "beautiful soul.",
    description: "Six days to go. Today is an invitation to slow down, let your shoulders fall, and notice how far you have come.",
    title: "A quiet moment.", prompt: "Take one slow breath in and one out. When you’re ready, open today’s gentle reminder.",
    card: "A reminder for your heart.", answer: "You are allowed to rest. May the things that have felt heavy grow lighter, and may your heart always find its way back to peace.",
    next: "Tomorrow, we look for a little sunshine."
  },
  {
    theme: "sunshine", name: "The little joys", symbol: "☀", photo: 0,
    heading: "There is joy", emphasis: "in the little things.",
    description: "Five days to go. The ordinary moments have a way of becoming the extraordinary memories.",
    title: "A pocket of sunshine.", prompt: "Think of one small thing that made you smile today, even if you almost missed it.",
    card: "Here’s a little sunshine.", answer: "May your jar of little things never run empty. A good cup of tea, an unexpected laugh, a peaceful morning, and a thousand tiny reasons to be grateful.",
    next: "Tomorrow holds a page you haven’t written yet."
  },
  {
    theme: "sage", name: "The unwritten page", symbol: "✎", photo: 2,
    heading: "Your story", emphasis: "is still unfolding.",
    description: "Four days to go. Dear Wally, the pages ahead belong to you. What a beautiful thing that is.",
    title: "An unwritten page.", prompt: "If the next chapter of your life had a title, what would you call it? Open a little inspiration.",
    card: "A title for the next page.", answer: "Perhaps ‘Becoming, with ease.’ May chapter 34 give you room to write, create, grow and rediscover everything that makes you feel like yourself.",
    next: "Tomorrow, there’s a little sparkle waiting."
  },
  {
    theme: "berry", name: "The little spark", symbol: "♡", photo: 1,
    heading: "You deserve", emphasis: "a little magic.",
    description: "Three days to go. Here is a celebration of the warmth, grace and individuality that make you Wally.",
    title: "A spark of celebration.", prompt: "Press the heart to send a tiny celebration into the world.",
    card: "A little heart for you.", answer: "Here’s to being wonderfully, unapologetically yourself. May you always feel cherished for exactly who you are, and may the people around you remind you of it.",
    next: "Tomorrow brings a wish whispered softly."
  },
  {
    theme: "ocean", name: "A whispered dua", symbol: "✧", photo: 5,
    heading: "May your days", emphasis: "be full of ease.",
    description: "Two days to go. Let this little piece of the labyrinth be a moment of gratitude and hope.",
    title: "A whispered prayer.", prompt: "A birthday blessing is tucked away for you today.",
    card: "A small dua.", answer: "May Allah protect you, grant you barakah in your health and time, give you peace in your heart, and guide your footsteps towards all that is good. Ameen.",
    next: "Tomorrow is the final door before your birthday."
  },
  {
    theme: "copper", name: "The birthday eve", symbol: "☽", photo: 4,
    heading: "The night", emphasis: "before 34.",
    description: "One more sleep, Wally. The final door is almost ready to open, and the best little things are still waiting.",
    title: "The final secret.", prompt: "This is the last clue before the celebration. Are you ready for what comes next?",
    card: "Three things await you.", answer: "A sealed letter, a jar filled with 34 wishes, and two little candles. Come back when the clock reaches midnight. The next chapter will be yours.",
    next: "Tomorrow, all three birthday surprises unlock."
  },
  {
    theme: "birthday", name: "Chapter 34", symbol: "✳", photo: 6,
    heading: "Happy birthday,", emphasis: "Waliyah.",
    description: "Here’s to 34 years of becoming, discovering the beautiful little things, and finding joy in every turn of the labyrinth.",
    title: "You’ve reached chapter 34!", prompt: "All the little turns have led you here. Today is yours, and your birthday surprises are ready.",
    card: "One more birthday surprise.", answer: "Happy 34th birthday, Wally. The letter is unsealed, the jar is full, and the candles are lit. May this new chapter be filled with the most beautiful little things.",
    next: "Happy birthday. All of your surprises are now open."
  }
];

let activeChapter = -1;
let dailyRevealed = false;

function currentChapterIndex() {
  const today = Date.now();
  for (let index = dailyChapters.length - 1; index >= 0; index--) {
    if (today >= new Date(2026, 11, 22 + index).getTime()) return index;
  }
  return 0;
}

function updateNextChapterClock() {
  if (activeChapter === dailyChapters.length - 1) {
    $("next-chapter-timer").hidden = true;
    return;
  }
  const nextMidnight = new Date(2026, 11, 23 + activeChapter).getTime();
  const totalSeconds = Math.max(0, Math.ceil((nextMidnight - Date.now()) / 1000));
  const clock = [
    Math.floor(totalSeconds / 3600),
    Math.floor(totalSeconds / 60) % 60,
    totalSeconds % 60
  ].map(value => String(value).padStart(2, "0")).join(":");
  if ($("next-chapter-clock").textContent !== clock) $("next-chapter-clock").textContent = clock;
}

function updateDailyChapter() {
  const index = currentChapterIndex();
  if (index === activeChapter) return;

  activeChapter = index;
  dailyRevealed = false;
  const chapter = dailyChapters[index];
  const date = 22 + index;
  const dateText = `${date} DECEMBER`;
  const memory = memories[chapter.photo];
  heroPhoto = chapter.photo;

  document.documentElement.dataset.theme = chapter.theme;
  $("hero-date").textContent = `${dateText} 2026`;
  $("hero-theme").textContent = chapter.name.toUpperCase();
  $("hero-heading").textContent = chapter.heading;
  $("hero-emphasis").textContent = chapter.emphasis;
  $("hero-description").textContent = chapter.description;
  $("hero-image").src = "assets/" + memory.image;
  $("hero-image").alt = memory.alt;
  $("portrait-note").textContent = memory.title + ".";
  $("portrait-caption").textContent = memory.date;
  $("chapter-caption").textContent = `${String(index + 1).padStart(2, "0")} / 08`;

  $("daily-kicker").textContent = `${dateText} · ${chapter.name.toUpperCase()}`;
  $("daily-title").textContent = chapter.title;
  $("daily-prompt").textContent = chapter.prompt;
  $("daily-symbol").textContent = chapter.symbol;
  $("daily-label").textContent = "TODAY’S LITTLE SURPRISE";
  $("daily-card-title").textContent = chapter.card;
  $("daily-answer").hidden = true;
  $("daily-answer").textContent = "";
  $("daily-reveal").hidden = false;
  $("daily-reveal").setAttribute("aria-expanded", "false");
  $("daily-gift").classList.remove("gift-open");
  resetExperience(index);
  $("next-chapter").textContent = chapter.next;
  $("hero-cta").href = index === 7 ? "#letter" : "#today";
  $("letter-cta").textContent = index === 7 ? "Open your birthday letter" : "Enter today’s world";

  const trail = $("day-trail");
  trail.replaceChildren();
  dailyChapters.forEach((_, dayIndex) => {
    const day = document.createElement("li");
    day.textContent = String(dayIndex + 22);
    const status = dayIndex === index ? "today" : dayIndex < index ? "past" : "future";
    day.className = status;
    day.setAttribute("aria-label", `${dayIndex + 22} December, ${status === "today" ? "current chapter" : status === "past" ? "chapter passed" : "chapter locked"}`);
    if (status === "today") day.setAttribute("aria-current", "date");
    trail.append(day);
  });

  if (!reducedMotion.matches && $("hero-image").animate) {
    $("hero-image").animate([{opacity:.3, transform:"scale(1.035)"}, {opacity:1, transform:"scale(1)"}], {duration:800, easing:"ease-out"});
  }
}

function revealDailyGift() {
  updateDailyChapter();
  if (dailyRevealed) return;
  dailyRevealed = true;
  const chapter = dailyChapters[activeChapter];
  $("daily-answer").textContent = chapter.answer;
  $("daily-answer").hidden = false;
  $("daily-card-title").textContent = chapter.card;
  $("daily-label").textContent = "A LITTLE GIFT FOR YOU";
  $("daily-reveal").setAttribute("aria-expanded", "true");
  $("daily-reveal").hidden = true;
  $("daily-gift").classList.add("gift-open");
  $("daily-answer").focus({ preventScroll: true });
  confetti(55);
  playChime();
}
$("daily-reveal").addEventListener("click", revealDailyGift);

const experienceDays = [
  { title: "Into the Labyrinth", item: "light", instruction: "Find three glowing lights around the mysterious gateway." },
  { title: "The Moon Garden", item: "star", instruction: "Collect three little stars orbiting the moon." },
  { title: "A Pocket of Sunshine", item: "sunbeam", instruction: "Gather three glowing sunbeams from the garden." },
  { title: "The Unwritten Page", item: "page", instruction: "Catch three floating pages of your unwritten story." },
  { title: "A Heart Full of Magic", item: "heart", instruction: "Find three little hearts in the rose-gold universe." },
  { title: "Ocean of Duas", item: "pearl", instruction: "Gather three luminous pearls in the sea of wishes." },
  { title: "The Final Door", item: "seal", instruction: "Collect the three glowing seals around the gift." },
  { title: "Chapter 34", item: "spark", instruction: "Catch three birthday sparks to light up the celebration." }
];

let experienceController;
let experienceProgress = 0;

function resetExperience(index) {
  experienceProgress = 0;
  const day = experienceDays[index];
  $("experience-name").textContent = day.title;
  $("experience-kicker").textContent = `${22 + index} DECEMBER · INTERACTIVE WORLD`;
  $("experience-instructions").textContent = day.instruction;
  $("experience-count").textContent = "0 / 3";
  $("experience-collect").disabled = false;
  $("experience-collect").textContent = `Collect a ${day.item} ✧`;
  $("experience-status").textContent = "";
  experienceController?.setDay(index);
}

function recordCollect() {
  if (experienceProgress >= 3) return;
  experienceProgress++;
  const item = experienceDays[activeChapter].item;
  $("experience-count").textContent = `${experienceProgress} / 3`;
  $("experience-status").textContent = experienceProgress === 3 ? "You found them all! Your daily surprise is ready." : `A ${item} found! Keep exploring.`;
  playChime();
  if (experienceProgress === 3) {
    $("experience-collect").textContent = "World complete ✦";
    $("experience-collect").disabled = true;
    revealDailyGift();
    $("daily-gift").scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "nearest" });
  }
}

$("experience-collect").addEventListener("click", () => {
  updateDailyChapter();
  if (experienceController) experienceController.collectNext();
  else recordCollect();
});

if (updateCountdown()) {
  const timer = setInterval(() => {
    if (!updateCountdown()) clearInterval(timer);
  }, 1000);
}

// Keep the daily activity available even when a device cannot initialize WebGL.
import("./experience.js").then(({ mountExperience }) => {
  experienceController = mountExperience($("experience-view"), recordCollect);
  if (!experienceController) return;
  $("experience-placeholder").hidden = true;
  experienceController.setDay(activeChapter, experienceProgress);
}).catch(() => {
  $("experience-status").textContent = "Tap the collect button to explore today’s world.";
});
