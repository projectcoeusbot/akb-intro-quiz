import songs from "./data/songs.json";
import setlist from "./data/setlist-1830m.json";

const t = {
  badge: "Intro only · 1830m 東京ドーム 2012",
  title: "AKB 1830m Intro Quiz",
  blurb: "只收錄「AKB48 in TOKYO DOME ～1830mの夢～」（2012年8月24–26日）三日 setlist 嘅歌。聽開頭三十秒，猜係邊首歌。音訊用 Apple Music 官方預覽。",
  rounds: "題數",
  mode: "答題方式",
  modeSearch: "打字搜尋",
  modeChoice: "四選一",
  start: "開始！",
  poolNote: (n, total) => `曲庫 ${n} 首有預覽（1830m 三日 setlist 共 ${total} 首）`,
  round: (i, n) => `第 ${i} / ${n} 題`,
  score: (s, n) => `得分 ${s} / ${n}`,
  loading: "載入預覽中…",
  play: "播放 Intro",
  replay: "再播一次",
  playing: "播放緊…",
  noAudio: "搵唔到呢首歌嘅預覽，跳過呢題。",
  guessPlaceholder: "輸入歌名／羅馬字／暱稱…",
  submit: "提交",
  skip: "跳過",
  next: "下一題",
  finish: "睇成績",
  correct: "答啱！",
  wrong: "唔啱喎",
  skipped: "已跳過",
  answerWas: "正確答案",
  year: (y) => `${y} 年`,
  days: (d) => `1830m 第${d.join("・")}日`,
  endTitle: "完啦！",
  playAgain: "再嚟一鋪",
  home: "返主頁",
  apple: "Apple Music",
  youtube: "YouTube",
  foot: "同好製作嘅聽歌 Quiz，同 AKB48／DH 無關。音訊經 Apple Music 預覽串流，本站唔存放完整歌曲檔。",
};

function normalize(value) {
  return String(value)
    .normalize("NFKC")
    .normalize("NFD")
    .replace(/([a-zA-Z])[\u0300-\u036f]+/g, "$1")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/[^\p{L}\p{N}ー]/gu, "");
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function matches(term, list, limit = 8) {
  const q = normalize(term);
  if (!q) return [];
  return list
    .map((song) => {
      const names = [song.title, ...(song.aliases || [])].map(normalize);
      const rank = names.includes(q)
        ? 0
        : names.some((n) => n.startsWith(q))
          ? 1
          : names.some((n) => n.includes(q))
            ? 2
            : 9;
      return { song, rank };
    })
    .filter((m) => m.rank < 9)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((m) => m.song);
}

function isCorrect(term, song) {
  const q = normalize(term);
  if (!q) return false;
  const names = [song.title, ...(song.aliases || [])].map(normalize);
  return names.includes(q);
}

const itunesCache = new Map();

function jsonpItunes(url) {
  return new Promise((resolve, reject) => {
    const cb = "__akb_it_" + Math.random().toString(36).slice(2);
    const script = document.createElement("script");
    const timer = setTimeout(() => cleanup(() => reject(new Error("itunes timeout"))), 6500);
    function cleanup(done) {
      clearTimeout(timer);
      try { delete window[cb]; } catch {}
      script.remove();
      done();
    }
    window[cb] = (data) => cleanup(() => resolve(data));
    script.onerror = () => cleanup(() => reject(new Error("itunes jsonp")));
    script.src = url + (url.includes("?") ? "&" : "?") + "callback=" + cb;
    document.head.appendChild(script);
  });
}

const NON_VOCAL = /(?:off\s*vocal|カラオケ|instrumental)/i;

function pickPreview(results) {
  return (results || []).find((r) => r.previewUrl && !NON_VOCAL.test(r.trackName || "")) || null;
}

function shapeMeta(picked) {
  if (!picked) return { previewUrl: "", artworkUrl: "", trackName: "", trackViewUrl: "" };
  return {
    previewUrl: picked.previewUrl || "",
    artworkUrl: String(picked.artworkUrl100 || "").replace(/\/\d+x\d+(?:bb)?\./, "/300x300bb."),
    trackName: picked.trackName || "",
    trackViewUrl: picked.trackViewUrl || "",
  };
}

function appleIds(song) {
  return [...new Set([...(song.apples || []), song.apple].filter(Boolean).map(String))].slice(0, 6);
}

function searchTerm(song) {
  const artist = song.artist && !/^AKB48/.test(song.artist) ? song.artist : "AKB48";
  return `${artist} ${song.title}`;
}

async function fetchItunesMetaDirect(song) {
  let picked = null;
  const ids = appleIds(song);
  if (ids.length) {
    const data = await jsonpItunes(
      "https://itunes.apple.com/lookup?id=" + encodeURIComponent(ids.join(",")) + "&country=jp",
    );
    const results = data?.results || [];
    // keep the stored preference order
    for (const id of ids) {
      const hit = results.find(
        (r) => String(r.trackId) === id && r.previewUrl && !NON_VOCAL.test(r.trackName || ""),
      );
      if (hit) { picked = hit; break; }
    }
  }
  if (!picked?.previewUrl && song.title) {
    const data = await jsonpItunes(
      "https://itunes.apple.com/search?term=" +
        encodeURIComponent(searchTerm(song)) +
        "&country=jp&media=music&entity=song&limit=8",
    );
    picked = pickPreview(data?.results);
  }
  return shapeMeta(picked);
}

async function fetchItunesMeta(song) {
  const key = song.apple || song.id;
  if (itunesCache.has(key)) return itunesCache.get(key);
  const task = (async () => {
    try {
      const params = new URLSearchParams();
      const ids = appleIds(song);
      if (ids.length) params.set("id", ids.join(","));
      params.set("term", searchTerm(song));
      const res = await fetch(`/api/itunes?${params}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.previewUrl) return data;
      }
    } catch {}
    return fetchItunesMetaDirect(song);
  })();
  itunesCache.set(key, task);
  try {
    return await task;
  } catch (err) {
    itunesCache.delete(key);
    throw err;
  }
}

const app = document.getElementById("app");
const audio = new Audio();
audio.preload = "auto";
audio.playsInline = true;

const state = {
  view: "home",
  rounds: 10,
  mode: "search", // search | choice
  deck: [],
  index: 0,
  score: 0,
  status: "",
  meta: null,
  answered: false,
  result: null, // correct | wrong | skipped
  guess: "",
  choices: [],
  pickedChoiceId: null,
};

function stopAudio() {
  try {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  } catch {}
}

function currentSong() {
  return state.deck[state.index];
}

function startGame() {
  stopAudio();
  state.deck = shuffle(songs).slice(0, state.rounds);
  state.index = 0;
  state.score = 0;
  state.view = "play";
  state.answered = false;
  state.result = null;
  state.guess = "";
  state.meta = null;
  state.status = t.loading;
  state.choices = [];
  state.pickedChoiceId = null;
  render();
  prepareRound();
}

async function prepareRound() {
  const song = currentSong();
  if (!song) return;
  state.answered = false;
  state.result = null;
  state.guess = "";
  state.pickedChoiceId = null;
  state.meta = null;
  state.status = t.loading;
  if (state.mode === "choice") {
    const distractors = shuffle(songs.filter((s) => s.id !== song.id)).slice(0, 3);
    state.choices = shuffle([song, ...distractors]);
  } else {
    state.choices = [];
  }
  render();
  try {
    const meta = await fetchItunesMeta(song);
    if (currentSong()?.id !== song.id) return;
    state.meta = meta;
    if (!meta?.previewUrl) {
      state.status = t.noAudio;
      render();
      return;
    }
    audio.src = meta.previewUrl;
    audio.currentTime = 0;
    state.status = "";
    render();
    await audio.play().catch(() => {
      state.status = "撳下面按鈕開始播放";
      render();
    });
    if (!audio.paused) {
      state.status = t.playing;
      render();
    }
  } catch (err) {
    if (currentSong()?.id !== song.id) return;
    state.status = t.noAudio + `（${String(err.message || err)}）`;
    render();
  }
}

async function playPreview() {
  const song = currentSong();
  if (!song) return;
  if (!state.meta?.previewUrl) {
    state.status = t.loading;
    render();
    try {
      const meta = await fetchItunesMeta(song);
      state.meta = meta;
    } catch {
      state.status = t.noAudio;
      render();
      return;
    }
  }
  if (!state.meta?.previewUrl) {
    state.status = t.noAudio;
    render();
    return;
  }
  audio.src = state.meta.previewUrl;
  audio.currentTime = 0;
  try {
    await audio.play();
    state.status = t.playing;
  } catch {
    state.status = "瀏覽器擋住自動播放，請再撳一次";
  }
  render();
}

audio.addEventListener("ended", () => {
  if (state.view === "play" && !state.answered) {
    state.status = "播完喇，可以再播或者答題";
    render();
  }
});

function submitGuess(raw) {
  if (state.answered) return;
  const song = currentSong();
  const ok = isCorrect(raw, song);
  state.answered = true;
  state.result = ok ? "correct" : "wrong";
  if (ok) state.score += 1;
  stopAudio();
  state.view = "reveal";
  render();
}

function submitChoice(id) {
  if (state.answered) return;
  const song = currentSong();
  state.pickedChoiceId = id;
  const ok = id === song.id;
  state.answered = true;
  state.result = ok ? "correct" : "wrong";
  if (ok) state.score += 1;
  stopAudio();
  state.view = "reveal";
  render();
}

function skipRound() {
  if (state.answered) return;
  state.answered = true;
  state.result = "skipped";
  stopAudio();
  state.view = "reveal";
  render();
}

function nextRound() {
  if (state.index + 1 >= state.deck.length) {
    state.view = "end";
    stopAudio();
    render();
    return;
  }
  state.index += 1;
  state.view = "play";
  prepareRound();
}

function el(html) {
  const d = document.createElement("div");
  d.innerHTML = html.trim();
  return d.firstElementChild;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderHome() {
  app.innerHTML = "";
  const root = el(`<div class="shell"></div>`);
  root.appendChild(
    el(`<header class="hero">
      <div class="badge">${escapeHtml(t.badge)}</div>
      <h1>${escapeHtml(t.title)}</h1>
      <p>${escapeHtml(t.blurb)}</p>
    </header>`),
  );
  const card = el(`<section class="card"></section>`);
  card.appendChild(el(`<h2>${escapeHtml(t.rounds)}</h2>`));
  const segRounds = el(`<div class="seg" role="group"></div>`);
  for (const n of [5, 10, 15]) {
    const b = el(`<button type="button">${n}</button>`);
    if (state.rounds === n) b.classList.add("active");
    b.addEventListener("click", () => {
      state.rounds = n;
      render();
    });
    segRounds.appendChild(b);
  }
  card.appendChild(segRounds);

  card.appendChild(el(`<h2 style="margin-top:1.1rem">${escapeHtml(t.mode)}</h2>`));
  const segMode = el(`<div class="seg" role="group"></div>`);
  for (const [id, label] of [
    ["search", t.modeSearch],
    ["choice", t.modeChoice],
  ]) {
    const b = el(`<button type="button">${escapeHtml(label)}</button>`);
    if (state.mode === id) b.classList.add("active");
    b.addEventListener("click", () => {
      state.mode = id;
      render();
    });
    segMode.appendChild(b);
  }
  card.appendChild(segMode);

  const start = el(`<div class="row" style="margin-top:1.2rem"><button type="button">${escapeHtml(t.start)}</button></div>`);
  start.querySelector("button").addEventListener("click", startGame);
  card.appendChild(start);
  card.appendChild(
    el(`<p class="status" style="margin-top:0.9rem">${escapeHtml(t.poolNote(songs.length, setlist.songs.length))}</p>`),
  );
  root.appendChild(card);
  root.appendChild(el(`<p class="foot">${escapeHtml(t.foot)}</p>`));
  app.appendChild(root);
}

function renderPlay() {
  const song = currentSong();
  const i = state.index + 1;
  const n = state.deck.length;
  app.innerHTML = "";
  const root = el(`<div class="shell"></div>`);
  root.appendChild(
    el(`<div class="meta">
      <span>${escapeHtml(t.round(i, n))}</span>
      <span>${escapeHtml(t.score(state.score, n))}</span>
    </div>`),
  );
  const card = el(`<section class="card"></section>`);
  const playing = !audio.paused && !audio.ended;
  card.appendChild(
    el(`<div class="player">
      <div class="disc${playing ? " spin" : ""}" aria-hidden="true"></div>
      <div class="status">${escapeHtml(state.status || " ")}</div>
      <div class="row">
        <button type="button" class="play-btn">${escapeHtml(playing ? t.replay : t.play)}</button>
      </div>
    </div>`),
  );
  card.querySelector(".play-btn").addEventListener("click", playPreview);

  if (state.mode === "choice") {
    const box = el(`<div class="choices"></div>`);
    for (const c of state.choices) {
      const b = el(`<button type="button" class="choice">${escapeHtml(c.title)}</button>`);
      b.addEventListener("click", () => submitChoice(c.id));
      box.appendChild(b);
    }
    card.appendChild(box);
  } else {
    const field = el(`<div class="field">
      <label for="guess">${escapeHtml(t.guessPlaceholder)}</label>
      <input id="guess" type="text" autocomplete="off" spellcheck="false" placeholder="${escapeHtml(t.guessPlaceholder)}" />
      <ul class="suggest" hidden></ul>
    </div>`);
    const input = field.querySelector("input");
    const suggest = field.querySelector(".suggest");
    input.value = state.guess;
    const refreshSuggest = () => {
      state.guess = input.value;
      const hits = matches(input.value, songs, 8);
      suggest.innerHTML = "";
      if (!hits.length || !input.value.trim()) {
        suggest.hidden = true;
        return;
      }
      suggest.hidden = false;
      for (const h of hits) {
        const li = document.createElement("li");
        const b = document.createElement("button");
        b.type = "button";
        b.innerHTML = `${escapeHtml(h.title)}<span class="year">${h.year || ""}</span>`;
        b.addEventListener("click", () => {
          input.value = h.title;
          state.guess = h.title;
          suggest.hidden = true;
          submitGuess(h.title);
        });
        li.appendChild(b);
        suggest.appendChild(li);
      }
    };
    input.addEventListener("input", refreshSuggest);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitGuess(input.value);
      }
    });
    card.appendChild(field);
    const actions = el(`<div class="row" style="margin-top:0.85rem"></div>`);
    const submitBtn = el(`<button type="button">${escapeHtml(t.submit)}</button>`);
    submitBtn.addEventListener("click", () => submitGuess(input.value));
    const skipBtn = el(`<button type="button" class="ghost">${escapeHtml(t.skip)}</button>`);
    skipBtn.addEventListener("click", skipRound);
    actions.appendChild(submitBtn);
    actions.appendChild(skipBtn);
    card.appendChild(actions);
    queueMicrotask(() => input.focus());
  }

  if (state.mode === "choice") {
    const skipBtn = el(`<div class="row" style="margin-top:0.85rem"><button type="button" class="ghost">${escapeHtml(t.skip)}</button></div>`);
    skipBtn.querySelector("button").addEventListener("click", skipRound);
    card.appendChild(skipBtn);
  }

  root.appendChild(card);
  root.appendChild(el(`<p class="foot">${escapeHtml(t.foot)}</p>`));
  app.appendChild(root);
}

function renderReveal() {
  const song = currentSong();
  const last = state.index + 1 >= state.deck.length;
  const banner =
    state.result === "correct"
      ? t.correct
      : state.result === "skipped"
        ? t.skipped
        : t.wrong;
  const color =
    state.result === "correct"
      ? "var(--good)"
      : state.result === "skipped"
        ? "var(--warn)"
        : "var(--bad)";
  app.innerHTML = "";
  const root = el(`<div class="shell"></div>`);
  root.appendChild(
    el(`<div class="meta">
      <span>${escapeHtml(t.round(state.index + 1, state.deck.length))}</span>
      <span>${escapeHtml(t.score(state.score, state.deck.length))}</span>
    </div>`),
  );
  const card = el(`<section class="card"><div class="reveal"></div></section>`);
  const box = card.querySelector(".reveal");
  box.appendChild(
    el(`<p class="status" style="color:${color};font-weight:700">${escapeHtml(banner)}</p>`),
  );
  if (state.meta?.artworkUrl) {
    box.appendChild(
      el(`<img src="${escapeHtml(state.meta.artworkUrl)}" alt="" width="120" height="120" />`),
    );
  }
  box.appendChild(el(`<p class="title">${escapeHtml(song.title)}</p>`));
  box.appendChild(
    el(
      `<p class="sub">${escapeHtml(t.answerWas)} · ${escapeHtml(t.year(song.year || "?"))}${song.days?.length ? " · " + escapeHtml(t.days(song.days)) : ""}${song.artist && !/^AKB48$/.test(song.artist) ? " · " + escapeHtml(song.artist) : ""}</p>`,
    ),
  );
  const links = el(`<div class="links"></div>`);
  if (song.apple) {
    links.appendChild(
      el(
        `<a href="https://music.apple.com/jp/song/${encodeURIComponent(song.apple)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.apple)}</a>`,
      ),
    );
  }
  if (song.video) {
    links.appendChild(
      el(
        `<a href="https://www.youtube.com/watch?v=${encodeURIComponent(song.video)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.youtube)}</a>`,
      ),
    );
  }
  box.appendChild(links);
  const actions = el(`<div class="row" style="justify-content:center;margin-top:0.4rem"></div>`);
  const next = el(
    `<button type="button">${escapeHtml(last ? t.finish : t.next)}</button>`,
  );
  next.addEventListener("click", nextRound);
  actions.appendChild(next);
  box.appendChild(actions);
  root.appendChild(card);
  root.appendChild(el(`<p class="foot">${escapeHtml(t.foot)}</p>`));
  app.appendChild(root);
}

function renderEnd() {
  app.innerHTML = "";
  const root = el(`<div class="shell"></div>`);
  root.appendChild(
    el(`<header class="hero">
      <div class="badge">${escapeHtml(t.badge)}</div>
      <h1>${escapeHtml(t.endTitle)}</h1>
      <p class="score-big">${state.score} / ${state.deck.length}</p>
      <p>${escapeHtml(t.score(state.score, state.deck.length))}</p>
    </header>`),
  );
  const card = el(`<section class="card"><div class="row" style="justify-content:center"></div></section>`);
  const again = el(`<button type="button">${escapeHtml(t.playAgain)}</button>`);
  again.addEventListener("click", startGame);
  const home = el(`<button type="button" class="ghost">${escapeHtml(t.home)}</button>`);
  home.addEventListener("click", () => {
    state.view = "home";
    stopAudio();
    render();
  });
  card.querySelector(".row").appendChild(again);
  card.querySelector(".row").appendChild(home);
  root.appendChild(card);
  root.appendChild(el(`<p class="foot">${escapeHtml(t.foot)}</p>`));
  app.appendChild(root);
}

function render() {
  if (state.view === "home") return renderHome();
  if (state.view === "play") return renderPlay();
  if (state.view === "reveal") return renderReveal();
  if (state.view === "end") return renderEnd();
}

render();
