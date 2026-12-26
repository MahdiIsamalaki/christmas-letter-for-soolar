// ---------- Snow: real video is primary; canvas is only a fallback ----------
var snowVideo = document.getElementById("snowVideo");
var snowStarted = false;

function startFallbackSnow() {
  if (snowStarted) return;
  snowStarted = true;
  var canvas = document.getElementById("snow");
  canvas.classList.add("active");
  initSnow(canvas);
}

function initSnow(canvas) {
  var ctx = canvas.getContext("2d");
  var flakes = [];
  var width = 0;
  var height = 0;

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }

  function makeFlake(startAtTop) {
    return {
      x: Math.random() * width,
      y: startAtTop ? -10 : Math.random() * height,
      radius: 0.8 + Math.random() * 2.6,
      speedY: 0.4 + Math.random() * 1.3,
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 0.008 + Math.random() * 0.02,
      opacity: 0.35 + Math.random() * 0.65
    };
  }

  function init() {
    resize();
    flakes = [];
    var count = Math.min(190, Math.floor(width / 8));
    for (var i = 0; i < count; i++) flakes.push(makeFlake(false));
  }

  function tick() {
    ctx.clearRect(0, 0, width, height);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.sway += f.swaySpeed;
      f.y += f.speedY;
      f.x += Math.sin(f.sway) * 0.6;
      if (f.y > height + 12) {
        flakes[i] = makeFlake(true);
        continue;
      }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, " + f.opacity + ")";
      ctx.fill();
    }
    requestAnimationFrame(tick);
  }

  window.addEventListener("resize", init);
  init();
  tick();
}

if (snowVideo) {
  var snowSource = snowVideo.querySelector("source");
  if (snowSource) snowSource.addEventListener("error", startFallbackSnow);
  snowVideo.addEventListener("error", startFallbackSnow);
  // If the video never gets going (blocked file, no codec), fall back after a few seconds.
  setTimeout(function () {
    if (snowVideo.readyState < 2) startFallbackSnow();
  }, 6000);
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    snowVideo.pause();
  }
}

// ---------- Virtual envelope + letter modal ----------
// Clicking the envelope plays the built-in opening animation (seal pops,
// flap rotates open in 3D, the letter slides out from behind the pocket),
// then the full letter opens once the sheet has come out.
var envelope = document.getElementById("envelope");
var overlay = document.getElementById("letterOverlay");
var closeBtn = document.getElementById("closeBtn");
var heartsLayer = document.getElementById("heartsLayer");
var opening = false;
var modalTimer = null;

function dropHearts() {
  for (var i = 0; i < 22; i++) {
    var heart = document.createElement("span");
    heart.className = "falling-heart";
    heart.textContent = "♥";
    heart.style.left = Math.random() * 96 + "vw";
    heart.style.fontSize = 14 + Math.random() * 22 + "px";
    heart.style.animationDuration = 2.4 + Math.random() * 2.2 + "s";
    heart.style.animationDelay = Math.random() * 0.9 + "s";
    heartsLayer.appendChild(heart);
    (function (el) {
      setTimeout(function () { el.remove(); }, 5600);
    })(heart);
  }
}

function showLetterModal() {
  overlay.classList.add("show");
  overlay.setAttribute("aria-hidden", "false");
  dropHearts();
  startSlideshow();
  opening = false;
}

function openLetter() {
  if (opening) return;
  opening = true;
  envelope.classList.add("open");
  // Clicking the envelope is the strongest user-gesture context: if the
  // song is not audible yet, (re)start it right here so music begins
  // together with the opening animation.
  if (typeof musicWanted !== "undefined" && musicWanted && !musicPlaying) {
    startMusic(true);
  }
  // Flap finishes opening around 0.8s and the letter slides out until
  // about 1.6s; show the full letter right as the sheet comes out.
  modalTimer = setTimeout(showLetterModal, 1750);
}

function closeLetter() {
  if (modalTimer) clearTimeout(modalTimer);
  modalTimer = null;
  overlay.classList.remove("show");
  overlay.setAttribute("aria-hidden", "true");
  envelope.classList.remove("open");
  stopSlideshow();
  opening = false;
}

envelope.addEventListener("click", openLetter);
envelope.addEventListener("keydown", function (e) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    openLetter();
  }
});
closeBtn.addEventListener("click", closeLetter);
overlay.addEventListener("click", function (e) {
  if (e.target === overlay) closeLetter();
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") { closeLetter(); dismissVolumePopup(); }
});

// ---------- Photo slideshow inside the letter ----------
// Crossfading polaroid slideshow: auto-advances while the letter is open,
// pauses on hover, and supports arrows, dots and touch swipes.
var slideshow = document.getElementById("photoSlideshow");
var slides = slideshow ? slideshow.querySelectorAll(".slide") : [];
var slideDotsWrap = document.getElementById("slideDots");
var currentSlide = 0;
var slideTimer = null;
var slideReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function showSlide(index) {
  if (!slides.length) return;
  currentSlide = (index + slides.length) % slides.length;
  Array.prototype.forEach.call(slides, function (slide, i) {
    slide.classList.toggle("active", i === currentSlide);
  });
  if (slideDotsWrap) {
    Array.prototype.forEach.call(slideDotsWrap.children, function (dot, i) {
      dot.classList.toggle("active", i === currentSlide);
    });
  }
}

function startSlideshow() {
  if (slideReducedMotion || slideTimer || slides.length < 2) return;
  slideTimer = setInterval(function () { showSlide(currentSlide + 1); }, 4000);
}

function stopSlideshow() {
  if (slideTimer) {
    clearInterval(slideTimer);
    slideTimer = null;
  }
}

function goToSlide(index) {
  showSlide(index);
  stopSlideshow();
  startSlideshow();
}

if (slideshow && slides.length) {
  if (slideDotsWrap) {
    Array.prototype.forEach.call(slides, function (slide, i) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.className = "slide-dot";
      dot.setAttribute("aria-label", "عکس " + (i + 1));
      dot.addEventListener("click", function () { goToSlide(i); });
      slideDotsWrap.appendChild(dot);
    });
  }
  var prevBtn = slideshow.querySelector(".slide-prev");
  var nextBtn = slideshow.querySelector(".slide-next");
  if (prevBtn) prevBtn.addEventListener("click", function () { goToSlide(currentSlide - 1); });
  if (nextBtn) nextBtn.addEventListener("click", function () { goToSlide(currentSlide + 1); });
  slideshow.addEventListener("mouseenter", stopSlideshow);
  slideshow.addEventListener("mouseleave", startSlideshow);
  var touchStartX = null;
  slideshow.addEventListener("touchstart", function (e) {
    touchStartX = e.changedTouches[0].clientX;
  }, { passive: true });
  slideshow.addEventListener("touchend", function (e) {
    if (touchStartX === null) return;
    var dx = e.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if (dx > 40) goToSlide(currentSlide - 1);
    else if (dx < -40) goToSlide(currentSlide + 1);
  }, { passive: true });
  showSlide(0);
}

// ---------- Music: happy Christmas song, real band performance ----------
// assets/christmas-song.mp3 is "We Wish You a Merry Christmas" performed by
// the United States Air Force Band (public domain): silence trimmed from
// the head and tail, loudness matched, fades baked in so looping is smooth.
//
// The song starts when the letter opens (see openLetter) or when the
// music button is tapped. It deliberately does not start on page load:
// the opening moment is the cue, and browsers require a user gesture
// for audible playback anyway.
var musicAudio = document.getElementById("christmasMusic");
var musicBtn = document.getElementById("musicBtn");
var musicPlaying = false;
var musicWanted = true;

function setMusicUI() {
  musicBtn.classList.toggle("playing", musicPlaying);
  musicBtn.setAttribute("aria-pressed", musicPlaying ? "true" : "false");
}

// Keep the icon honest if the browser itself pauses playback (for
// example when it rejects an unmute without a user gesture).
if (musicAudio) {
  musicAudio.addEventListener("pause", function () {
    if (musicPlaying) {
      musicPlaying = false;
      setMusicUI();
    }
  });
  musicAudio.addEventListener("playing", function () {
    if (!musicPlaying && !musicAudio.muted) {
      musicPlaying = true;
      setMusicUI();
    }
  });
}

// Generation counter: a newer start/pause request invalidates every
// pending muted-unmute attempt from an older one, so a background autoplay
// retry can never mute or pause music the user just started by clicking.
var musicGeneration = 0;

function startMusic(fromGesture) {
  if (!musicAudio || musicPlaying) return;
  musicGeneration++;
  var generation = musicGeneration;
  musicPlaying = true;
  setMusicUI();
  // If the muted autoplay is already running silently, restart from the
  // top so a click-started song always begins at the very beginning.
  if (fromGesture && musicAudio.muted && !musicAudio.paused) {
    musicAudio.currentTime = 0;
  }
  musicAudio.muted = false;
  musicAudio.volume = 0.9;
  var promise = musicAudio.play();
  if (promise && promise["catch"]) {
    promise["catch"](function () {
      if (generation === musicGeneration) startMutedThenUnmute(generation);
    });
  }
}

function startMutedThenUnmute(generation) {
  if (generation !== musicGeneration) return;
  musicAudio.muted = true;
  musicAudio.volume = 0;
  var mutedPromise = musicAudio.play();
  if (mutedPromise && mutedPromise.then) {
    mutedPromise.then(function () {
      if (generation !== musicGeneration) return;
      var attempts = 0;
      function tryUnmute() {
        if (generation !== musicGeneration) return;
        attempts++;
        musicAudio.muted = false;
        musicAudio.volume = 0.9;
        setTimeout(function () {
          if (generation !== musicGeneration) return;
          if (!musicAudio.paused && !musicAudio.muted) {
            musicPlaying = true;
            setMusicUI();
          } else if (attempts < 3) {
            musicAudio.muted = true;
            musicAudio.volume = 0;
            var retryPromise = musicAudio.play();
            if (retryPromise && retryPromise["catch"]) {
              retryPromise["catch"](function () { /* ignored, next attempt follows */ });
            }
            setTimeout(tryUnmute, 450);
          } else {
            musicAudio.pause();
            musicPlaying = false;
            setMusicUI();
          }
        }, 320);
      }
      tryUnmute();
    }).catch(function () {
      if (generation !== musicGeneration) return;
      musicPlaying = false;
      setMusicUI();
    });
  } else if (generation === musicGeneration) {
    musicPlaying = false;
    setMusicUI();
  }
}

function pauseMusic() {
  musicGeneration++;
  musicWanted = false;
  musicPlaying = false;
  if (musicAudio) musicAudio.pause();
  setMusicUI();
}

musicBtn.addEventListener("click", function () {
  if (musicPlaying) {
    pauseMusic();
  } else {
    musicWanted = true;
    startMusic(true);
  }
});

// No page-wide gesture listeners: tapping anywhere else must not start
// the song. It starts from openLetter() (envelope click) or the button.

setMusicUI();

// ---------- Volume reminder popup ----------
// Shown on load so she turns the phone volume up before opening the
// letter. Its button doubles as the tap that starts the music.
var volumePopup = document.getElementById("volumePopup");

function dismissVolumePopup() {
  if (!volumePopup) return;
  volumePopup.classList.add("hidden");
  volumePopup.setAttribute("aria-hidden", "true");
}

// Reminder only, no button: it fades away on its own after a few seconds,
// or as soon as she taps anywhere on it. It never starts the music;
// the song starts with the envelope opening animation instead.
if (volumePopup) {
  volumePopup.addEventListener("click", dismissVolumePopup);
  setTimeout(dismissVolumePopup, 5000);
}
