const STORAGE_KEY = "royalFlushCasinoState";
const PLAYER_NAME_KEY = "royalFlushCasinoPlayerName";
const DEFAULT_STATE = {
  balance: 1000,
  highestBalance: 1000,
  gamesPlayed: 0,
  wins: 0,
  losses: 0,
  draws: 0,
  biggestWin: 0,
  streak: 0,
  history: ["Casino floor is ready. Place your first bet."]
};

const symbols = [
  "\u{1FA99}",
  "\u{1F45B}",
  "\u{1F4B8}",
  "\u{1F4B0}",
  "\u{1F4B5}",
  "\u{1F4B2}"
];
let toastTimer = null;
let state = loadState();
let playerName = loadPlayerName();
let audioEnabled = Boolean(playerName);

const elements = {
  balanceValue: document.getElementById("balanceValue"),
  summaryBalance: document.getElementById("summaryBalance"),
  summaryWins: document.getElementById("summaryWins"),
  summaryStreak: document.getElementById("summaryStreak"),
  summaryBiggest: document.getElementById("summaryBiggest"),
  gamesPlayedHero: document.getElementById("gamesPlayedHero"),
  winRateHero: document.getElementById("winRateHero"),
  bestWinHero: document.getElementById("bestWinHero"),
  playerMood: document.getElementById("playerMood"),
  playerNameDisplay: document.getElementById("playerNameDisplay"),
  playerDie: document.getElementById("playerDie"),
  dealerDie: document.getElementById("dealerDie"),
  diceBet: document.getElementById("diceBet"),
  diceResult: document.getElementById("diceResult"),
  slotBet: document.getElementById("slotBet"),
  slotResult: document.getElementById("slotResult"),
  reels: [
    document.getElementById("reel1"),
    document.getElementById("reel2"),
    document.getElementById("reel3")
  ],
  gamesPlayedStat: document.getElementById("gamesPlayedStat"),
  winsStat: document.getElementById("winsStat"),
  lossesStat: document.getElementById("lossesStat"),
  drawsStat: document.getElementById("drawsStat"),
  winRateStat: document.getElementById("winRateStat"),
  balanceStat: document.getElementById("balanceStat"),
  highestBalanceStat: document.getElementById("highestBalanceStat"),
  biggestWinStat: document.getElementById("biggestWinStat"),
  streakStat: document.getElementById("streakStat"),
  historyList: document.getElementById("historyList"),
  toast: document.getElementById("toast"),
  rollDiceBtn: document.getElementById("rollDiceBtn"),
  spinSlotsBtn: document.getElementById("spinSlotsBtn"),
  addFundsBtn: document.getElementById("addFundsBtn"),
  resetAccountBtn: document.getElementById("resetAccountBtn"),
  loginOverlay: document.getElementById("loginOverlay"),
  playerNameInput: document.getElementById("playerNameInput"),
  enterCasinoBtn: document.getElementById("enterCasinoBtn")
};

document.querySelectorAll(".chip-button").forEach((button) => {
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.target);
    input.value = button.dataset.amount;
  });
});

elements.rollDiceBtn.addEventListener("click", playDiceGame);
elements.spinSlotsBtn.addEventListener("click", playSlotGame);
elements.addFundsBtn.addEventListener("click", () => {
  state.balance += 500;
  state.highestBalance = Math.max(state.highestBalance, state.balance);
  addHistory("Added $500 backup funds to stay in the game.");
  persistAndRender();
  playSound("funds");
  showToast("Backup funds added: +$500");
});
elements.resetAccountBtn.addEventListener("click", resetState);
elements.enterCasinoBtn.addEventListener("click", handleLogin);
elements.playerNameInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    handleLogin();
  }
});

render();
initLogin();

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved ? { ...DEFAULT_STATE, ...saved } : { ...DEFAULT_STATE };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function loadPlayerName() {
  return localStorage.getItem(PLAYER_NAME_KEY) || "";
}

function initLogin() {
  if (playerName) {
    dismissLogin();
    return;
  }

  document.body.classList.add("login-active");
  elements.playerNameInput.focus();
}

function handleLogin() {
  const submittedName = elements.playerNameInput.value.trim();
  if (!submittedName) {
    showToast("Enter a player name to continue.");
    elements.playerNameInput.focus();
    return;
  }

  playerName = submittedName;
  localStorage.setItem(PLAYER_NAME_KEY, playerName);
  audioEnabled = true;
  dismissLogin();
  render();
  playSound("login");
  showToast(`Welcome, ${playerName}.`);
}

function dismissLogin() {
  document.body.classList.remove("login-active");
  elements.loginOverlay.classList.add("hidden");
}

function resetState() {
  state = { ...DEFAULT_STATE, history: [...DEFAULT_STATE.history] };
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(PLAYER_NAME_KEY);
  playerName = "";
  audioEnabled = false;
  elements.playerNameInput.value = "";
  elements.loginOverlay.classList.remove("hidden");
  document.body.classList.add("login-active");
  elements.playerNameInput.focus();
  render();
  showToast("Account reset to fresh table credits.");
}

function playDiceGame() {
  const bet = parseBet(elements.diceBet.value);
  if (!bet) {
    return invalidBet("Enter a valid dice bet.");
  }

  lockButtons(true);
  animateDie(elements.playerDie);
  animateDie(elements.dealerDie);
  elements.diceResult.textContent = "Rolling the dice table...";
  setResultTone(elements.diceResult, "");
  playSound("dice");

  setTimeout(() => {
    const player = randomInt(1, 6);
    const dealer = randomInt(1, 6);
    elements.playerDie.textContent = player;
    elements.dealerDie.textContent = dealer;

    let message = `You rolled ${player} and the dealer rolled ${dealer}. `;
    let payout = 0;
    let outcome = "draw";

    if (player > dealer) {
      payout = bet;
      state.balance += payout;
      state.wins += 1;
      state.streak = state.streak >= 0 ? state.streak + 1 : 1;
      outcome = "win";
      message += `You win $${payout}.`;
    } else if (player < dealer) {
      payout = -bet;
      state.balance += payout;
      state.losses += 1;
      state.streak = state.streak <= 0 ? state.streak - 1 : -1;
      outcome = "loss";
      message += `You lose $${bet}.`;
    } else {
      state.draws += 1;
      state.streak = 0;
      message += "It's a draw.";
    }

    finishRound({
      game: "Dice Game",
      message,
      payout,
      outcome,
      resultElement: elements.diceResult
    });
    lockButtons(false);
  }, 950);
}

function playSlotGame() {
  const bet = parseBet(elements.slotBet.value);
  if (!bet) {
    return invalidBet("Enter a valid slot bet.");
  }

  lockButtons(true);
  setResultTone(elements.slotResult, "");
  elements.slotResult.textContent = "Spinning neon reels...";
  elements.reels.forEach((reel) => reel.classList.add("spinning"));
  playSound("spin");

  const spinIntervals = elements.reels.map((reel, index) =>
    setInterval(() => {
      reel.textContent = symbols[randomInt(0, symbols.length - 1)];
    }, 100 + index * 35)
  );

  setTimeout(() => {
    spinIntervals.forEach((interval) => clearInterval(interval));
    const results = elements.reels.map((reel) => {
      const symbol = symbols[randomInt(0, symbols.length - 1)];
      reel.textContent = symbol;
      reel.classList.remove("spinning");
      return symbol;
    });

    let payout = -bet;
    let message = `Reels landed on ${results.join(" | ")}. `;
    let outcome = "loss";

    const uniqueCount = new Set(results).size;
    if (uniqueCount === 1) {
      payout = bet * 5;
      message += `Jackpot hit. You win $${payout}.`;
      outcome = "win";
    } else if (uniqueCount === 2) {
      payout = bet * 2;
      message += `Two symbols matched. You win $${payout}.`;
      outcome = "win";
    } else {
      message += `No match this round. You lose $${bet}.`;
    }

    if (outcome === "win") {
      elements.reels.forEach(flashWinningReel);
      playSound(uniqueCount === 1 ? "jackpot" : "win");
    } else {
      playSound("lose");
    }

    if (outcome === "win") {
      state.balance += payout;
      state.wins += 1;
      state.streak = state.streak >= 0 ? state.streak + 1 : 1;
    } else {
      state.balance += payout;
      state.losses += 1;
      state.streak = state.streak <= 0 ? state.streak - 1 : -1;
    }

    finishRound({
      game: "Slot Machine",
      message,
      payout,
      outcome,
      resultElement: elements.slotResult,
      suppressOutcomeSound: true
    });
    lockButtons(false);
  }, 1450);
}

function finishRound({ game, message, payout, outcome, resultElement, suppressOutcomeSound = false }) {
  state.gamesPlayed += 1;
  state.highestBalance = Math.max(state.highestBalance, state.balance);
  state.biggestWin = Math.max(state.biggestWin, payout > 0 ? payout : state.biggestWin);

  if (state.balance <= 0) {
    state.balance = 0;
    addHistory(`${game}: bankroll depleted. Add funds to continue.`);
    if (!suppressOutcomeSound) {
      playSound("lose");
    }
    showToast("You are out of funds.");
  } else {
    addHistory(`${game}: ${message}`);
    if (!suppressOutcomeSound && outcome === "win") {
      playSound("win");
    } else if (!suppressOutcomeSound && outcome === "draw") {
      playSound("draw");
    }
    showToast(outcome === "win" ? "Winning round." : outcome === "loss" ? "House takes this one." : "Round drawn.");
  }

  resultElement.textContent = message;
  setResultTone(resultElement, outcome);
  persistAndRender();
}

function parseBet(value) {
  const bet = Number(value);
  if (!Number.isFinite(bet) || bet <= 0 || bet > state.balance) {
    return 0;
  }
  return Math.floor(bet);
}

function invalidBet(message) {
  showToast(message);
}

function animateDie(element) {
  element.classList.remove("rolling");
  void element.offsetWidth;
  element.classList.add("rolling");
}

function flashWinningReel(reel) {
  reel.classList.remove("win-flash");
  void reel.offsetWidth;
  reel.classList.add("win-flash");
}

function addHistory(message) {
  state.history.unshift(message);
  state.history = state.history.slice(0, 8);
}

function persistAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function render() {
  const totalRounds = state.wins + state.losses + state.draws;
  const winRate = totalRounds ? Math.round((state.wins / totalRounds) * 100) : 0;
  const mood = state.streak >= 3
    ? "On Fire"
    : state.streak <= -3
      ? "Cold Table"
      : state.balance >= 1500
        ? "High Roller"
        : "Steady Play";

  elements.balanceValue.textContent = formatCurrency(state.balance);
  elements.summaryBalance.textContent = formatCurrency(state.balance);
  elements.summaryWins.textContent = String(state.wins);
  elements.summaryStreak.textContent = String(state.streak);
  elements.summaryBiggest.textContent = formatCurrency(state.biggestWin);
  elements.gamesPlayedHero.textContent = String(state.gamesPlayed);
  elements.winRateHero.textContent = `${winRate}%`;
  elements.bestWinHero.textContent = formatCurrency(state.biggestWin);
  elements.playerMood.textContent = mood;
  elements.playerNameDisplay.textContent = playerName || "Guest";

  elements.gamesPlayedStat.textContent = String(state.gamesPlayed);
  elements.winsStat.textContent = String(state.wins);
  elements.lossesStat.textContent = String(state.losses);
  elements.drawsStat.textContent = String(state.draws);
  elements.winRateStat.textContent = `${winRate}%`;
  elements.balanceStat.textContent = formatCurrency(state.balance);
  elements.highestBalanceStat.textContent = formatCurrency(state.highestBalance);
  elements.biggestWinStat.textContent = formatCurrency(state.biggestWin);
  elements.streakStat.textContent = String(state.streak);

  elements.historyList.innerHTML = "";
  state.history.forEach((entry) => {
    const item = document.createElement("li");
    item.textContent = entry;
    elements.historyList.appendChild(item);
  });
}

function setResultTone(element, tone) {
  element.classList.remove("win", "loss", "draw");
  if (tone) {
    element.classList.add(tone);
  }
}

function lockButtons(disabled) {
  elements.rollDiceBtn.disabled = disabled;
  elements.spinSlotsBtn.disabled = disabled;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function playSound(type) {
  if (!audioEnabled && type !== "login") {
    return;
  }

  const audioContext = getAudioContext();
  if (!audioContext) {
    return;
  }

  const now = audioContext.currentTime;
  const gain = audioContext.createGain();
  gain.connect(audioContext.destination);

  const tones = {
    login: [[523.25, 0.08], [659.25, 0.08], [783.99, 0.12]],
    dice: [[210, 0.07], [320, 0.07], [420, 0.1]],
    spin: [[280, 0.08], [340, 0.08], [400, 0.08], [470, 0.1]],
    win: [[523.25, 0.08], [659.25, 0.1], [783.99, 0.16]],
    jackpot: [[392, 0.08], [523.25, 0.09], [659.25, 0.09], [783.99, 0.12], [1046.5, 0.18]],
    lose: [[220, 0.12], [180, 0.16]],
    draw: [[330, 0.08], [350, 0.08]],
    funds: [[440, 0.07], [587.33, 0.12]]
  };

  let cursor = now;
  (tones[type] || []).forEach(([frequency, duration]) => {
    const oscillator = audioContext.createOscillator();
    const toneGain = audioContext.createGain();
    oscillator.type = type === "lose" ? "sawtooth" : "sine";
    oscillator.frequency.setValueAtTime(frequency, cursor);
    toneGain.gain.setValueAtTime(0.0001, cursor);
    toneGain.gain.exponentialRampToValueAtTime(0.06, cursor + 0.01);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, cursor + duration);
    oscillator.connect(toneGain);
    toneGain.connect(gain);
    oscillator.start(cursor);
    oscillator.stop(cursor + duration);
    cursor += duration * 0.9;
  });
}

function getAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }

  if (!window.__royalFlushAudioContext) {
    window.__royalFlushAudioContext = new AudioCtx();
  }

  if (window.__royalFlushAudioContext.state === "suspended") {
    window.__royalFlushAudioContext.resume();
  }

  return window.__royalFlushAudioContext;
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    elements.toast.classList.remove("show");
  }, 2200);
}
