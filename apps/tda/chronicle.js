let tableRows = [],
  fallen = [];
function dateLabel(value) {
  const d = new Date(value);
  return isNaN(d)
    ? "Date inconnue"
    : d.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}
function historyPortrait(row) {
  const src = room ? row.portrait : s.portrait;
  if (!src) return "";
  return (
    '<img class="historyPortrait" alt="" hidden onload="this.hidden=false" onerror="this.remove()" src="' +
    esc(src) +
    '">'
  );
}
function rollPage() {
  const rows = room ? tableRows : s.game.solo || [];
  return (
    '<div class="row"><h3>Historique des jets</h3>' +
    (room
      ? "<button onclick=\"tablePort.postMessage({type:'refresh'})\">Actualiser</button>"
      : "") +
    "</div><small>" +
    esc(room ? room.room : "Mode solo") +
    " · " +
    rows.length +
    " / 50</small>" +
    (room
      ? "<p>Les jets visibles à votre table apparaissent ici en direct.</p>"
      : "<p>Rejoignez une table dans Universal Dice Roller pour consulter ses jets. Vos jets en solo restent sur cette fiche.</p>") +
    (rows
      .map(
        (r) =>
          '<article class="rollEntry">' +
          historyPortrait(r) +
          "<div><small>" +
          esc(String(r.who)) +
          "</small><h3>" +
          esc(String(r.label)) +
          "</h3><span>" +
          esc(String(r.config)) +
          "</span><p>" +
          esc(String(r.faces)) +
          "</p><time>" +
          esc(dateLabel(r.date)) +
          "</time></div><b>" +
          esc(String(r.total)) +
          "</b></article>",
      )
      .join("") || "<p>Aucun jet pour le moment.</p>")
  );
}
function refreshRollPage() {
  if (
    sheetTab === 4 &&
    room !== undefined &&
    document.body.classList.contains("playing") &&
    $("#page")
  )
    $("#page").innerHTML = rollPage();
}
function undoProgress(index) {
  const g = s.game,
    x = g.log[index];
  if (!x) return;
  const hp = x.hpBefore ?? Math.min(g.hp, x.before);
  const n = index + 1;
  if (
    !confirm(
      (n === 1
        ? "Annuler la dernière amélioration ?"
        : "Annuler les " + n + " dernières améliorations ?") +
        "\n\n" +
        names
          .map(
            (name, i) =>
              name + " : " + sign(g.values[i]) + " → " + sign(x.old[i]),
          )
          .join("\n") +
        "\nPV : " +
        g.hp +
        " / " +
        g.max +
        " → " +
        hp +
        " / " +
        x.before +
        "\n\nVotre inventaire, vos notes et les jets de la table seront conservés.",
    )
  )
    return;
  g.max = x.before;
  g.hp = Math.min(hp, g.max);
  g.values = [...x.old];
  g.log.splice(0, n);
  transient = "";
  drawSheet();
}
function declareDeath() {
  const d = $("#deathDialog"),
    today = new Date();
  $("#deathDate").value = new Date(
    today.getTime() - today.getTimezoneOffset() * 60000,
  )
    .toISOString()
    .slice(0, 10);
  $("#deathName").textContent = (s.name || "Sans nom") + " · " + base.title;
  $("#cause").value = "";
  $("#cause").setCustomValidity("");
  d.returnValue = "";
  d.onclose = () => {
    if (d.returnValue !== "confirm" || !$("#cause").value.trim()) return;
    s.death = { date: $("#deathDate").value, cause: $("#cause").value.trim() };
    if (!save()) {
      delete s.death;
      alert("Enregistrement impossible. La fiche reste active.");
      return;
    }
    home();
    $("#memorial")?.scrollIntoView();
  };
  d.showModal();
}
function memorialStats(hero, compact = false) {
  const game = hero.game;
  const equipped = game.items.filter((item) => item.on);
  const arms = equipped.filter((item) => item.type === "Arme");
  const protection = equipped.filter((item) => item.type === "Armure");
  const shields = equipped.filter((item) => item.type === "Bouclier");
  const gear = (list, empty) =>
    list.map((item) => esc(item.name)).join(compact ? " + " : "<br>") || empty;
  const [blessings, curses] = prayerCounts(hero).map((count, i) => {
    const ids = new Set(
      (hero.rolls["prayer" + i] || []).slice(0, count).filter(Boolean),
    );
    for (const item of game.items) {
      if (!item.qty) continue;
      if (hero.id === 5 || (hero.id === 8 && item.type === "Parchemin"))
        continue;
      for (const k of item.powers || [])
        if (Math.floor(k / 10) === i) ids.add((k % 10) + 1);
    }
    return ids.size;
  });

  if (compact) {
    const scores = [...names, "PV"]
      .map(
        (label, i) =>
          '<span title="' +
          label +
          '"><span class="long">' +
          label +
          '</span><span class="short">' +
          ["AGI", "PRÉ", "FOR", "END", "PV"][i] +
          "</span> <b>" +
          (i === 4 ? game.max : sign(game.values[i])) +
          "</b></span>",
      )
      .join("");
    const weapon = gear(arms, "À mains nues"),
      protectionText =
        gear(protection, "Sans armure") +
        (shields.length ? " + " + gear(shields, "") : "");
    return (
      '<span class="scores">' +
      scores +
      '</span><span class="kitLine"><span title="' +
      weapon +
      '">' +
      weapon +
      '</span><span title="' +
      protectionText +
      '">' +
      protectionText +
      '</span></span><span class="faithLine"><span>Bénédictions <b>' +
      blessings +
      "</b></span><span>Malédictions <b>" +
      curses +
      "</b></span></span>"
    );
  }
  const traits = names
    .map(
      (name, i) =>
        "<div><dt>" + name + "</dt><dd>" + sign(game.values[i]) + "</dd></div>",
    )
    .join("");
  return (
    '<dl class="lastStats" aria-label="Derniers scores enregistrés">' +
    traits +
    '<div class="lastHp"><dt title="Points de vie maximum">PV</dt><dd>' +
    game.max +
    "</dd></div></dl>" +
    '<dl class="lastGear"><div><dt>' +
    (arms.length > 1 ? "Armes" : "Arme") +
    "</dt><dd>" +
    gear(arms, "À mains nues") +
    "</dd></div><div><dt>Armure</dt><dd>" +
    gear(protection, "Sans armure") +
    (shields.length ? "<br>" + gear(shields, "") : "") +
    "</dd></div></dl>" +
    '<dl class="lastFaith"><div><dt>Bénédictions</dt><dd>' +
    blessings +
    "</dd></div><div><dt>Malédictions</dt><dd>" +
    curses +
    "</dd></div></dl>"
  );
}
function memorial() {
  return (
    '<section id="memorial"><h3>À la mémoire des disparus</h3>' +
    (fallen.length
      ? fallen
          .map(({ data: v }, i) => {
            const death = v.death;
            const stamp = new Date(death.date + "T12:00:00").toLocaleDateString(
              "fr-FR",
              { day: "numeric", month: "long", year: "numeric" },
            );
            return (
              '<details class="tomb"><summary><img alt="" src="' +
              portraitSrc(v) +
              '"><span class="stone">' +
              '<span class="stoneName"><strong>' +
              esc(v.name || "Sans nom") +
              "</strong><span>" +
              esc(classes[v.id][0]) +
              '</span><time title="Date du décès" datetime="' +
              esc(death.date) +
              '">† ' +
              esc(stamp) +
              "</time></span>" +
              memorialStats(v, true) +
              '<em class="lastWords">« ' +
              esc(death.cause) +
              " »</em>" +
              '</span></summary><div class="remembrance"><small>† ' +
              esc(death.date.split("-").reverse().join("/")) +
              " · Circonstances du décès</small><p>" +
              esc(death.cause) +
              "</p><h3>" +
              esc(v.name || "Sans nom") +
              " · " +
              esc(classes[v.id][0]) +
              "</h3>" +
              memorialStats(v) +
              "<small>Souvenirs</small><p>" +
              esc(v.notes || "Aucune note.") +
              "</p><p>" +
              v.game.log.length +
              (v.game.log.length > 1 ? " améliorations" : " amélioration") +
              '</p><div class="row"><button onclick="download(fallen[' +
              i +
              '].data)">Sauvegarder</button><button onclick="restoreHero(' +
              i +
              ')">Restaurer</button><button class="remove" onclick="askDelete(' +
              i +
              ',true)">Supprimer</button></div></div></details>'
            );
          })
          .join("")
      : "<p>Les personnages dont vous déclarez le décès seront conservés ici.</p>") +
    "</section>"
  );
}
function restoreHero(i) {
  const { data, k } = fallen[i];
  if (
    !confirm(
      "Restaurer " +
        (data.name || classes[data.id][0]) +
        " dans les personnages actifs et annuler la déclaration de décès ?",
    )
  )
    return;
  const restored = { ...data, updated: Date.now() };
  delete restored.death;
  try {
    localStorage.setItem(k, JSON.stringify(restored));
    home();
  } catch {
    alert("Impossible de restaurer la fiche.");
  }
}
