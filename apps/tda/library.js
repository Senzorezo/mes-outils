let slot = "",
  library = [];
function valid(v) {
  const int = (x, max, min = 0) => Number.isInteger(x) && x >= min && x <= max;
  const obj = (x) => x && Object.getPrototypeOf(x) === Object.prototype;
  if (
    !obj(v) ||
    !int(v.id, 13) ||
    !int(v.step, 5) ||
    !obj(v.rolls) ||
    !obj(v.bag)
  )
    return false;
  if (
    typeof v.name !== "string" ||
    typeof v.notes !== "string" ||
    typeof (v.groups ?? "") !== "string"
  )
    return false;
  for (const [k, list] of Object.entries({
    bow: ["Arc D6", "Arbalète D8"],
    mount: ["Cheval", "Suivants"],
    mace: [weapons[8], "Fléau D6"],
    spear: [weapons[10], "Lance D8"],
    kind: ["Bénédiction", "Malédiction"],
  }))
    if (k in v && !list.includes(v[k])) return false;
  if (
    !Object.entries(v.bag).every(
      ([i, q]) => int(+i, goods.length - 1) && int(q, 100000),
    )
  )
    return false;
  if (
    v.prices !== undefined &&
    (!obj(v.prices) ||
      !Object.entries(v.prices).every(
        ([i, x]) => int(+i, 46, 43) && int(x, goods[i][2], goods[i][1]),
      ))
  )
    return false;
  if (v.portrait !== undefined && !validPortrait(v.portrait)) return false;
  if (
    v.death !== undefined &&
    (!v.game ||
      v.step !== 5 ||
      typeof v.death?.cause !== "string" ||
      typeof v.death.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(v.death.date))
  )
    return false;
  if (v.game !== undefined && !validGame(v.game)) return false;
  const r = v.rolls,
    [, , , h, w, a, [n, d], port] = classes[v.id];
  const limits = {
    hp: h,
    armor: a,
    weapon: w,
    gold: d,
    omen: port,
    origin: 6,
    power: 6,
    count: 3,
    spec: 3,
  };
  for (const [k, x] of Object.entries(r)) {
    if (
      !/^(stat[0-3]|hp|armor|weapon|gold|omen|origin|power|count|spec|extra|vase|zombies|size[0-2]|type[0-2]|prayer[01])$/.test(
        k,
      ) ||
      !Array.isArray(x) ||
      (!x.length && !k.startsWith("prayer")) ||
      x.length > 100
    )
      return false;
    if (
      !x.every((t) =>
        k.startsWith("prayer")
          ? t === null || int(t, 10)
          : int(t, limits[k] ?? (/^(stat|type)/.test(k) ? 6 : 100), 1),
      )
    )
      return false;
  }
  if (
    (v.step >= 2 || r.hp) &&
    (!r.hp || ![0, 1, 2, 3].every((i) => r["stat" + i]?.length === 3))
  )
    return false;
  if (
    (v.step >= 3 || r.weapon) &&
    (!r.weapon || !r.armor || (n && r.gold?.length !== n))
  )
    return false;
  if (
    ((v.step >= 4 && v.id) || r.origin || r.power) &&
    (!v.id || !r.origin || !r.power)
  )
    return false;
  return v.step !== 5 || !port || !!r.omen;
}
function save() {
  if (!slot) return;
  try {
    localStorage.setItem(slot, JSON.stringify({ ...s, updated: Date.now() }));
    $("#status").textContent = "Enregistré";
    return true;
  } catch {
    $("#status").textContent = "Sauvegarde impossible · téléchargez la fiche";
  }
}
function openHero(data, id) {
  category = 0;
  slot =
    id ||
    "tda.hero." + (crypto.randomUUID?.() || Date.now() + "-" + Math.random());
  reconcilePrayers(data);
  delete data.updated;
  s = data;
  if (data.death) {
    if (save()) {
      home();
      $("#memorial")?.scrollIntoView();
    } else alert("Impossible de sauvegarder cette fiche.");
    return;
  }
  document.body.className = "";
  go(s.step);
}
function home() {
  resetTable();
  $("#quickRoll").reset();
  $("#quick").open = false;
  $("#quickResult").textContent = "";
  library = [];
  try {
    for (const k of Object.keys(localStorage)) {
      if (k !== key && !k.startsWith("tda.hero.")) continue;
      try {
        const data = JSON.parse(localStorage.getItem(k));
        if (
          valid(data) &&
          (k !== key ||
            data.name ||
            data.notes ||
            data.step ||
            data.rolls.hp ||
            data.id !== 1)
        )
          library.push({ data, k });
      } catch {}
    }
  } catch {}
  library.sort((a, b) => (b.data.updated || 0) - (a.data.updated || 0));
  fallen = library
    .filter((x) => x.data.death)
    .sort((a, b) => b.data.death.date.localeCompare(a.data.death.date));
  library = library.filter((x) => !x.data.death);
  slot = "";
  document.body.className = "home";
  $("#status").textContent = "";
  $("#art").src = "5.webp";
  $("#art").alt = "";
  $("#recap").textContent = "";
  $("nav").innerHTML = $("footer").innerHTML = "";
  $("#view").innerHTML =
    '<div class="tag">Livre des survivants</div><h2>The Darkest Age</h2><p>La peste vide les villages. Les morts reprennent la route. Qui serez-vous à la tombée du jour ?</p><div class="menu"><button class="primary" onclick="openHero(fresh())">Créer un personnage <span>→</span></button><button onclick="resume(0)" ' +
    (!library.length ? "disabled" : "") +
    ">Reprendre " +
    (library.length
      ? esc(library[0].data.name || classes[library[0].data.id][0])
      : "un personnage") +
    ' <span>↗</span></button><button onclick="document.querySelector(\'#file\').click()">Charger un fichier <span>↑</span></button></div><p id="error" role="alert"></p>' +
    (library.length
      ? "<h3>Mes personnages</h3>" +
        library
          .map(
            ({ data: v }, i) =>
              '<div class="saved"><button class="entry" onclick="resume(' +
              i +
              ')"><img alt="" src="' +
              portraitSrc(v) +
              '"><span>' +
              esc(v.name || classes[v.id][0]) +
              "<br><em>" +
              (v.name ? classes[v.id][0] + " · " : "") +
              (v.step === 5 ? "Fiche" : titles[v.step]) +
              '</em></span>›</button><button class="remove" onclick="askDelete(' +
              i +
              ')" aria-label="Supprimer ' +
              esc(v.name || classes[v.id][0]) +
              '">Supprimer</button></div>',
          )
          .join("")
      : "");
  $("#view").insertAdjacentHTML("beforeend", memorial());
  scrollTo(0, 0);
}
function resume(i) {
  openHero(library[i].data, library[i].k);
}
function download(hero = s) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify({ format: "tda-1", hero })], {
      type: "application/json",
    }),
  );
  link.download =
    (hero.name || classes[hero.id][0]).replace(/[^\p{L}0-9_-]/gu, "_") +
    ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
document.querySelector("#file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    if (file.size > 2000000) throw Error();
    const data = JSON.parse(await file.text());
    if (data.format !== "tda-1" || !valid(data.hero)) throw Error();
    openHero(data.hero);
  } catch {
    $("#error").textContent =
      "Fichier incompatible. Choisissez un fichier .json téléchargé depuis cette application.";
  }
};

function askDelete(i, dead = false) {
  const { data, k } = (dead ? fallen : library)[i],
    dialog = $("#discard");
  $("#who").textContent = data.name || classes[data.id][0];
  dialog.onclose = () => {
    if (dialog.returnValue !== "remove") return;
    try {
      localStorage.removeItem(k);
    } catch {
      $("#error").textContent = "Impossible de supprimer cette sauvegarde.";
      return;
    }
    home();
  };
  dialog.returnValue = "";
  dialog.showModal();
}
