const defaultSettings = {
  albumsWeighted: true,
  songsWeighted: false,
  giveMusical: true,
  names: ["Hamilton"],
  lengths: [3],
};

let albums = {};
let albumOptions;

// Settings
let albumsInRotation;
let songStartLengths;
let albumsWeighted;
let songsWeighted;
let giveMusical;

// Global vars
let musicalIndex;
let songIndex;
let wordIndex;
let uniqueLists;
let currentLine;
let currentLength;
let stats;
let bannerThemeUpdateId = 0;
const exposedThemeVariables = new Set();

// Returns a random int on the interval [0, max)
function getRandomInt(max) {
  return Math.floor(Math.random() * max);
}

// Returns a random in weighted by the max [0, max)
function getRandomWeightedInt(max, weights) {
  weights = weights.map(
    (
      (sum) => (value) =>
        (sum += value)
    )(0),
  );

  let target = Math.random() * weights[weights.length - 1];
  for (let i = 0; i < weights.length; i++) {
    if (weights[i] > target) {
      return i;
    }
  }

  return max - 1;
}

// Set the global arrays of unique n-grams
// n-grams and text are from the other global variables
function generateUniques() {
  uniqueLists = [];
  const uniques = new Map();
  for (let i = 0; i < albumsInRotation.length; i++) {
    const currentAlbum = albumsInRotation[i];
    const n = songStartLengths[i];
    for (let j = 0; j < currentAlbum.texts.length; j++) {
      const currentSong = currentAlbum.texts[j];
      for (let k = 0; k < currentSong.filtered.length - n + 1; k++) {
        let nGram = currentSong.filtered.slice(k, k + n);
        let nStr = nGram.join(" ");
        uniques.set(nStr, [k, j, !uniques.has(nStr), i]);
      }
    }

    if (giveMusical) {
      addSingleAlbum(currentAlbum, uniques);
      uniques.clear();
    }
  }

  if (!giveMusical) {
    const textList = Array.apply(null, Array(albumsInRotation.length)).map(
      (_, i) => {
        return Array.apply(null, Array(albumsInRotation[i].texts.length)).map(
          () => {
            return new Set();
          },
        );
      },
    );

    for (const nVal of uniques.values()) {
      if (nVal[2]) {
        textList[nVal[3]][nVal[1]].add(nVal[0]);
      }
    }

    uniqueLists = textList.map((a) => {
      return a.map((x) => {
        return Array.from(x);
      });
    });
  }
}

function addSingleAlbum(currentAlbum, uniques) {
  const textList = Array.apply(null, Array(currentAlbum.texts.length)).map(
    () => {
      return new Set();
    },
  );

  for (const nVal of uniques.values()) {
    if (nVal[2]) {
      textList[nVal[1]].add(nVal[0]);
    }
  }

  uniqueLists.push(
    textList.map((x) => {
      return Array.from(x);
    }),
  );
}

// Replaces the HTML of the musical holder with either:
// The current musical, or
// The musicals with the same starting length as the current quote
// Depending on settings
function getVisibleAlbums() {
  if (giveMusical) {
    return [albumsInRotation[musicalIndex]];
  }

  const startingLength = songStartLengths[musicalIndex];
  return albumsInRotation.filter(
    (_, index) => songStartLengths[index] === startingLength,
  );
}

function setMusicalHolder() {
  document.getElementById("musical-holder").innerHTML = "";
  for (const album of getVisibleAlbums()) {
    addAlbumToHolder(album);
  }
}

// Appends an album's song bank to the holder
function addAlbumToHolder(album) {
  const holder = document.getElementById("musical-holder");

  const musical = document.createElement("div");
  musical.classList.add("song-bank");

  if (!giveMusical) {
    const title = document.createElement("h1");
    title.innerHTML = album.name;
    holder.appendChild(title);
    musical.classList.add("flat-top");
  }

  for (const song of album.texts) {
    const button = document.createElement("button");
    button.setAttribute("type", "button");
    button.innerHTML = song.name;
    button.addEventListener("click", (e) => {
      makeGuess(e.target.innerHTML);
      e.target.remove();
    });
    musical.appendChild(button);
  }
  holder.appendChild(musical);
}

function setHeaderImage() {
  const header = document.getElementById("musical-banner");
  const visibleAlbums = getVisibleAlbums();
  const updateId = ++bannerThemeUpdateId;
  for (const name of exposedThemeVariables) {
    document.documentElement.style.removeProperty(name);
  }
  exposedThemeVariables.clear();
  header.replaceChildren();
  header.style.setProperty("--banner-count", visibleAlbums.length);
  header.setAttribute(
    "aria-label",
    visibleAlbums.map((album) => album.name).join(", "),
  );

  const banners = [];
  for (const album of visibleAlbums) {
    const banner = document.createElement("img");
    banner.setAttribute("alt", album.name);
    banner.setAttribute(
      "src",
      `assets/${album.name.replace(/\W/g, "")}_header.jpg`,
    );
    header.appendChild(banner);
    banners.push(banner);
  }

  loadBannerThemes(visibleAlbums, banners, updateId);
}

async function loadBannerThemes(visibleAlbums, banners, updateId) {
  try {
    const [styleResponse, ...themeResponses] = await Promise.all([
      fetch("css/style.css"),
      ...visibleAlbums.map((album) =>
        fetch(`css/${album.name.replace(/\W/g, "")}.css`),
      ),
    ]);
    if (!styleResponse.ok) {
      throw new Error(`Could not load style.css: ${styleResponse.status}`);
    }
    const failedTheme = themeResponses.find((response) => !response.ok);
    if (failedTheme) {
      throw new Error(`Could not load an album theme: ${failedTheme.status}`);
    }

    const [style, ...themes] = await Promise.all([
      styleResponse.text(),
      ...themeResponses.map((response) => response.text()),
    ]);
    if (updateId !== bannerThemeUpdateId) return;

    const themeMaps = themes.map((theme) => {
      const variables = new Map();
      for (const match of theme.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
        variables.set(match[1], match[2].trim());
      }
      return variables;
    });
    const usedVariables = new Set(
      [...style.matchAll(/var\(\s*--([\w-]+)/g)].map((match) =>
        match[1].replace(/^solid-/, ""),
      ),
    );

    // CSS gradients work as images, not as `color` or `border-color`; retain
    // a solid companion value for those properties while exposing gradients
    // under the material variable names.
    const solidOnlyVariables = new Set([
      "on_background-light",
      "on_primary-light",
      "on_surface-light",
      "on_secondary-light",
      "on_tertiary-light",
      "outline-light",
    ]);
    for (const name of usedVariables) {
      const values = themeMaps
        .map((variables) => variables.get(name))
        .filter(Boolean);
      if (!values.length) continue;
      const gradient = makeThemeGradient(values);
      document.documentElement.style.setProperty(`--${name}`, gradient);
      exposedThemeVariables.add(`--${name}`);

      if (solidOnlyVariables.has(name)) {
        document.documentElement.style.setProperty(`--solid-${name}`, values[0]);
        exposedThemeVariables.add(`--solid-${name}`);
      }
    }

    visibleAlbums.forEach((album, index) => {
      const banner = banners[index];
      if (!banner) return;
      const variables = themeMaps[index];
      const slug = album.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      for (const [name, value] of variables) {
        const scopedName = `--${slug}-${name}`;
        document.documentElement.style.setProperty(scopedName, value);
        exposedThemeVariables.add(scopedName);
        banner.style.setProperty(`--${name}`, value);
      }
    });
  } catch (error) {
    console.error("Unable to load selected album themes", error);
  }
}

function makeThemeGradient(colors) {
  if (colors.length === 1) {
    return `linear-gradient(90deg, ${colors[0]}, ${colors[0]})`;
  }

  const seamHalfWidth = 2;
  const stops = [`${colors[0]} 0%`];
  for (let index = 1; index < colors.length; index++) {
    const boundary = (index / colors.length) * 100;
    stops.push(
      `${colors[index - 1]} ${boundary - seamHalfWidth}%`,
      `${colors[index]} ${boundary + seamHalfWidth}%`,
    );
  }
  stops.push(`${colors[colors.length - 1]} 100%`);
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

// Pick a new valid line starter
// Sets all associated variables
// Also sets the HTML of the musical holder/stats panel
function pickNewLine() {
  if (albumsWeighted) {
    musicalIndex = getRandomWeightedInt(
      albumsInRotation.length,
      albumsInRotation.map((musical) => musical.texts.length),
    );
    kk = getRandomInt(albumsInRotation.length);
  } else {
    musicalIndex = getRandomInt(albumsInRotation.length);
  }

  if (songsWeighted) {
    songIndex = getRandomWeightedInt(
      albumsInRotation[musicalIndex].texts.length,
      albumsInRotation[musicalIndex].texts.map((text) => text.raw.length),
    );
  } else {
    songIndex = getRandomInt(albumsInRotation[musicalIndex].texts.length);
  }

  currentLength = songStartLengths[musicalIndex];
  wordIndex =
    uniqueLists[musicalIndex][songIndex][
      getRandomInt(uniqueLists[musicalIndex][songIndex].length)
    ];
  const line = albumsInRotation[musicalIndex].texts[songIndex].raw
    .slice(wordIndex, wordIndex + currentLength)
    .join(" ")
    .replaceAll("\n", "<br>");

  document.getElementById("musical-text").innerHTML = line;
  setHeaderImage();
  setMusicalHolder();
  showStats();
}

// Change the current line to be a continuation of the same line
// Changes the musical text HTML
function continueLine() {
  currentLength++;
  if (
    currentLength >= albumsInRotation[musicalIndex].texts[songIndex].raw.length
  ) {
    // If they somehow guess all things and haven't gotten it,
    // give them a warning and something new
    alert("Bruh");
    pickNewLine();
  }

  const line = albumsInRotation[musicalIndex].texts[songIndex].raw
    .slice(wordIndex, wordIndex + currentLength)
    .join(" ")
    .replaceAll("\n", "<br>");

  document.getElementById("musical-text").innerHTML = line;
}

// Replaces the stats HTML with the current stats
function showStats() {
  const panel = document.getElementById("stats-panel");
  panel.innerHTML = "";

  const header = document.createElement("h1");
  header.innerHTML = "Stats";
  panel.appendChild(header);

  const [totalCorrect, totalLength] = stats.reduce(
    (acc, curr) => [acc[0] + curr[0], acc[1] + curr[1]],
    [0, 0],
  );

  const title = document.createElement("h2");
  title.innerHTML = "Total";
  panel.appendChild(title);

  const correct = document.createElement("p");
  correct.innerHTML = `Total correct: ${totalCorrect}`;
  panel.appendChild(correct);

  const average = document.createElement("p");
  const words =
    totalCorrect === 0 ? 0 : (totalLength / totalCorrect).toFixed(3);
  average.innerHTML = `Words per guess: ${words}`;
  panel.appendChild(average);

  for (let index = 0; index < albumsInRotation.length; index++) {
    panel.appendChild(document.createElement("hr"));
    const title = document.createElement("h2");
    title.innerHTML = albumsInRotation[index].name;
    panel.appendChild(title);

    const correct = document.createElement("p");
    correct.innerHTML = `Total correct: ${stats[index][0]}`;
    panel.appendChild(correct);

    const average = document.createElement("p");
    const words =
      stats[index][0] === 0
        ? 0
        : (stats[index][1] / stats[index][0]).toFixed(3);
    average.innerHTML = `Words per guess: ${words}`;
    panel.appendChild(average);
  }
}

// Queries the server for the given albums
// Also sets up settings, stats, and picks a new line
function setAlbums(names, lengths) {
  let values = names.map((name) => {
    return albums[name];
  });
  songStartLengths = lengths;
  albumsInRotation = values;
  stats = Array(values.length)
    .fill()
    .map(() => Array(2).fill(0));
  generateUniques();
  pickNewLine();
  printSettings();
}

// Reads a shared game configuration from the URL, if one is present
function readUrlSettings() {
  const params = new URLSearchParams(window.location.search);
  const namesValue = params.get("albums");
  const lengthsValue = params.get("lengths");

  if (!namesValue || !lengthsValue) {
    return null;
  }

  const names = namesValue.split(",");
  const lengths = lengthsValue.split(",").map((value) => Number(value));
  if (
    names.length === 0 ||
    names.length !== lengths.length ||
    names.some((name) => !(name in albums)) ||
    lengths.some((length) => !Number.isInteger(length) || length <= 0)
  ) {
    return null;
  }

  const readBoolean = (name, fallback) => {
    const value = params.get(name);
    return value === null ? fallback : value === "1";
  };

  return {
    names,
    lengths,
    albumsWeighted: readBoolean("albumWeight", true),
    songsWeighted: readBoolean("songWeight", false),
    giveMusical: readBoolean("giveMusical", true),
  };
}

// Keeps the current game configuration in a link that can be shared
// CONS maybe make it so that if a parameter matches the default, it simply doesn't show up
function writeUrlSettings(names, lengths) {
  const url = new URL(window.location.href);
  url.search = "";
  url.searchParams.set("albums", names.join(","));
  url.searchParams.set("lengths", lengths.join(","));
  url.searchParams.set("albumWeight", albumsWeighted ? "1" : "0");
  url.searchParams.set("songWeight", songsWeighted ? "1" : "0");
  url.searchParams.set("giveMusical", giveMusical ? "1" : "0");
  window.history.replaceState({}, "", url);
}

// Set the global variables based on the settings HTML
function updateSettings() {
  const albums = [];
  const lengths = [];
  for (const child of document.getElementById("album-settings").children) {
    const wordCount = child.querySelector('input[type="number"]');
    if (wordCount.value.trim() === "") continue;

    albums.push(child.dataset.album);
    lengths.push(Number(wordCount.value));
  }

  // TODO add visual indicator here instead of undoing
  if (albums.length <= 0) {
    printSettings();
    return;
  }

  if (!lengths.every((value) => Number.isInteger(value) && value > 0)) {
    printSettings();
    return;
  }

  albumsWeighted = document.getElementById("album-weight").checked;
  songsWeighted = document.getElementById("song-weight").checked;
  giveMusical = document.getElementById("give-musical").checked;
  setAlbums(albums, lengths);
  writeUrlSettings(albums, lengths);
}

// Set the settings HTML based on the global variables
function printSettings() {
  const container = document.getElementById("album-settings");
  container.innerHTML = "";

  const namesToNumbers = {};
  for (let i = 0; i < albumsInRotation.length; i++) {
    namesToNumbers[albumsInRotation[i].name] = songStartLengths[i];
  }

  for (const album of albumOptions) {
    const holder = document.createElement("div");
    holder.classList.add("musical-setting");
    holder.dataset.album = album;

    const title = document.createElement("span");
    title.innerHTML = album;

    const wordCount = document.createElement("input");
    wordCount.setAttribute("type", "number");
    wordCount.setAttribute("min", "1");
    wordCount.setAttribute("step", "1");
    wordCount.setAttribute("aria-label", `${album} starting word count`);

    const updateFilledStyle = () => {
      holder.classList.toggle("filled", wordCount.value.trim() !== "");
    };
    wordCount.addEventListener("input", updateFilledStyle);

    const upButton = document.createElement("button");
    upButton.setAttribute("type", "button");
    upButton.setAttribute("aria-label", `Increase ${album} starting words`);
    upButton.setAttribute("title", "Increase starting words");
    upButton.classList.add("changeCount");

    const downButton = document.createElement("button");
    downButton.setAttribute("type", "button");
    downButton.setAttribute("aria-label", `Decrease ${album} starting words`);
    downButton.setAttribute("title", "Decrease starting words");
    downButton.classList.add("changeCount");
    downButton.classList.add("flipped");

    upButton.addEventListener("click", () => {
      wordCount.value = Math.max(1, Number(wordCount.value || 0) + 1);
      updateFilledStyle();
    });

    downButton.addEventListener("click", () => {
      wordCount.value = Math.max(0, Number(wordCount.value || 1) - 1);
      if (wordCount.value <= 0) {
        wordCount.value = "";
      }
      updateFilledStyle();
    });

    if (album in namesToNumbers) {
      wordCount.value = namesToNumbers[album];
    }
    updateFilledStyle();

    holder.appendChild(downButton);
    holder.appendChild(wordCount);
    holder.appendChild(upButton);
    holder.appendChild(title);

    container.appendChild(holder);
  }

  document.getElementById("album-weight").checked = albumsWeighted;
  document.getElementById("song-weight").checked = songsWeighted;
  document.getElementById("give-musical").checked = giveMusical;
}

// Handles guessing, updating stats and picking a new line/continuing as needed
function makeGuess(guess) {
  if (guess === albumsInRotation[musicalIndex].texts[songIndex].name) {
    stats[musicalIndex][0] += 1;
    stats[musicalIndex][1] += currentLength;
    pickNewLine();
  } else {
    continueLine();
  }
}

// Set up the site with the defaults
// Changes globals and HTML
// TODO use most recently used settings
function setDefaults() {
  const urlSettings = readUrlSettings();
  if (urlSettings) {
    albumsWeighted = urlSettings.albumsWeighted;
    songsWeighted = urlSettings.songsWeighted;
    giveMusical = urlSettings.giveMusical;
    setAlbums(urlSettings.names, urlSettings.lengths);
    return;
  }

  setAlbums(defaultSettings.names, defaultSettings.lengths);
  // No need to set up URL here; it should be blank anyways
}

// Add event listeners to buttons which need it
function setUpButtons() {
  const sidebarToggle = document.getElementById("toggle-sidebars");
  sidebarToggle.addEventListener("click", () => {
    const hidden = document
      .querySelector(".page-content")
      .classList.toggle("sidebars-hidden");
    sidebarToggle.setAttribute("aria-pressed", String(hidden));
    sidebarToggle.textContent = hidden ? "Show panels" : "Hide panels";
  });

  document.getElementById("reset-settings").addEventListener("click", () => {
    printSettings();
  });

  document.getElementById("apply-settings").addEventListener("click", () => {
    updateSettings();
  });
}

// Add event listeners to keys which need it
function setUpKeys() {
  document.addEventListener("keydown", (e) => {
    if (e.code == "Return" || e.code == "Enter") {
      updateSettings();
    }
  });
}

async function startGame() {
  try {
    albums = await loadAlbums();
    albumOptions = Object.keys(albums);
    setDefaults();
    setUpButtons();
    setUpKeys();
  } catch (error) {
    console.error(error);
    document.getElementById("musical-text").textContent =
      "Unable to load the song files. Please refresh and try again.";
  }
}

startGame();
