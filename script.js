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

// ---------- Music: happy Christmas song, real band performance ----------
// assets/christmas-song.mp3 is "We Wish You a Merry Christmas" performed by
// the United States Air Force Band (public domain): silence trimmed from
// the head and tail, loudness matched, fades baked in so looping is smooth.
//
// Default is playing: on page load we try audible autoplay first, then
// a muted start with an immediate unmute attempt (some browsers allow
// sound that way with no click at all). Where the browser still blocks
// sound before any interaction, the song starts on the first click/tap/
// keypress anywhere on the page instead. The music button pauses and
// resumes at any time.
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

// Start on the first interaction anywhere (except on the music button
// itself, whose click handler above owns that toggle).
function startMusicOnFirstGesture(e) {
  if (e.target && e.target.closest && e.target.closest("#musicBtn")) return;
  if (musicWanted) startMusic(true);
}
window.addEventListener("pointerdown", startMusicOnFirstGesture);
window.addEventListener("click", startMusicOnFirstGesture);
window.addEventListener("touchend", startMusicOnFirstGesture, { passive: true });
window.addEventListener("keydown", startMusicOnFirstGesture);

// Try autoplay right away; where the browser allows it, the song simply
// starts with the page.
startMusic(false);
setMusicUI();

// ---------- Volume reminder popup ----------
// Shown on load so she turns the phone volume up before opening the
// letter. Its button doubles as the tap that starts the music.
var volumePopup = document.getElementById("volumePopup");
var volumePopupBtn = document.getElementById("volumePopupBtn");

function dismissVolumePopup() {
  if (!volumePopup) return;
  volumePopup.classList.add("hidden");
  volumePopup.setAttribute("aria-hidden", "true");
}

if (volumePopupBtn) {
  volumePopupBtn.addEventListener("click", function () {
    musicWanted = true;
    startMusic(true);
    dismissVolumePopup();
  });
  volumePopupBtn.focus({ preventScroll: true });
}
if (volumePopup) {
  volumePopup.addEventListener("click", function (e) {
    if (e.target === volumePopup) dismissVolumePopup();
  });
}
