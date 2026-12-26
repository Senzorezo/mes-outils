// L’état en jeu est indépendant des jets et des achats de départ.
let sheetTab = 0,
  base,
  transient = "";
const sheetTabs = [
  "Personnage",
  "Équipement",
  "Journal",
  "Progression",
  "Jets",
];
const itemTypes = [
  "Consommable",
  "Objet",
  "Arme",
  "Armure",
  "Bouclier",
  "Parchemin",
  "Grimoire",
  "Relique",
];
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
function validGame(g) {
  const number = (n) => Number.isSafeInteger(n);
  const stats = (a) => Array.isArray(a) && a.length === 4 && a.every(number);
  return (
    g &&
    number(g.max) &&
    g.max >= 1 &&
    number(g.hp) &&
    g.hp <= g.max &&
    (!g.solo ||
      (Array.isArray(g.solo) &&
        g.solo.length <= 50 &&
        g.solo.every(
          (x) =>
            x &&
            ["who", "label", "faces", "total", "config", "date"].every(
              (k) => typeof x[k] === "string",
            ),
        ))) &&
    number(g.cash) &&
    number(g.omens) &&
    number(g.uses) &&
    stats(g.values) &&
    (g.party === undefined ||
      (Array.isArray(g.party) && g.party.every(validCompanion))) &&
    Array.isArray(g.items) &&
    g.items.every(
      (x) =>
        x &&
        typeof x.name === "string" &&
        (x.gearDie == null || gearSides.includes(x.gearDie)) &&
        (x.healDie == null ||
          (x.type === "Consommable" && [2, 3, 6].includes(x.healDie))) &&
        typeof x.effect === "string" &&
        validPowers(x) &&
        (x.customPower === undefined || typeof x.customPower === "string") &&
        itemTypes.includes(x.type) &&
        number(x.qty) &&
        (x.qty > 0 || (x.qty === 0 && x.type === "Consommable")) &&
        typeof x.on === "boolean",
    ) &&
    Array.isArray(g.log) &&
    g.log.every(
      (x) =>
        x &&
        typeof x.date === "string" &&
        number(x.before) &&
        x.before >= 1 &&
        (x.hpBefore === undefined || number(x.hpBefore)) &&
        (x.at === undefined || typeof x.at === "string") &&
        number(x.gain) &&
        Array.isArray(x.test) &&
        x.test.length === 6 &&
        x.test.every(number) &&
        stats(x.old) &&
        stats(x.roll) &&
        stats(x.after),
    )
  );
}
function newGame(b) {
  const items = [];
  function add(name, type = "Objet", effect = "", on = false, qty = 1) {
    items.push({ name, type, effect, on, qty });
  }
  add(b.weapon, "Arme", "", true);
  const rank = s.rolls.armor[0];
  if (rank > 1)
    add(armor[rank].split(" · ")[0], "Armure", info[rank + 41], true);
  add(
    "Vêtements de voyage",
    "Objet",
    "Ceinture, braies, chemise et chaussures.",
  );
  if (s.id === 8) add("Menottes");
  goods.forEach(([name], i) => {
    if (s.bag[i])
      add(
        name,
        i < 30 ? "Objet" : i < 43 ? "Arme" : i < 46 ? "Armure" : "Bouclier",
        info[i],
        false,
        s.bag[i],
      );
  });
  const originItems = {
    "1-3": ["Cimeterre D6 + 1", "Arme"],
    "2-5": ["Épée longue D8", "Arme"],
    "4-3": [s.bow || "Arc D6", "Arme"],
    "5-4": ["Cheval et matériel de survie"],
    "8-2": ["Chariot, mule et vierge de fer"],
    "10-5": ["Main de gloire", "Relique", "Ouvre toutes les serrures."],
    "11-3": ["Vase canope", "Objet", b.detail],
  };
  if (s.id === 10 && s.rolls.power?.[0] === 4)
    add("Masque des morts", "Objet", "Permet de passer pour un mort-vivant.");
  if (s.id === 13 && s.rolls.power?.[0] === 1)
    add(
      "Collection de couteaux à dépecer",
      "Arme",
      "+1 aux tests d’intimidation.",
    );
  if (originItems[b.O]) add(...originItems[b.O]);
  if (b.O === "12-1")
    add(
      ...[["Arc D6", "Arme"], ["Épée longue D8", "Arme"], ["Cheval"]][
        s.rolls.spec[0] - 1
      ],
    );
  if (b.O === "12-3" && s.mount !== "Suivants") add("Cheval");
  return {
    hp: b.hp,
    max: b.hp,
    values: [...b.values],
    cash: b.cash,
    omens: Math.max(0, b.omen),
    uses: 0,
    items,
    log: [],
  };
}
function openSheet(data) {
  base = data;
  transient = "";
  s.game ??= newGame(base);
  splitSupplies(s.game);
  s.game.party ??= initialCompanions(base);
  if (base.O === "10-5") {
    const hand = s.game.items.find(
      (x) => x.type === "Objet" && x.name === "Main de gloire",
    );
    if (hand) hand.type = "Relique";
  }
  document.body.className = "playing";
  $("nav").innerHTML = $("footer").innerHTML = "";
  $("#art").src = "hero" + s.id + ".webp";
  newThrows.clear();
  drawSheet();
}
function sheetName(v) {
  s.name = v;
  syncProfile();

  save();
}
function switchSheet(i) {
  sheetTab = i;
  transient = "";
  drawSheet();
  const bar = $(".sheetTabs");
  if (bar.getBoundingClientRect().top < 0) bar.scrollIntoView();
}
function drawSheet() {
  const g = s.game;
  const tabs = sheetTabs
    .map(
      (t, i) =>
        '<button aria-pressed="' +
        (i === sheetTab) +
        '" onclick="switchSheet(' +
        i +
        ')">' +
        t +
        "</button>",
    )
    .join("");
  $("#view").innerHTML =
    '<div class="folio"><div class="identity"><div class="personal"><img src="' +
    portraitSrc(s) +
    '" alt="' +
    base.title +
    '"><button onclick="document.getElementById(&quot;portraitPicker&quot;).click()">' +
    (s.portrait ? "Modifier" : "Ajouter un portrait") +
    "</button>" +
    (s.portrait ? '<button onclick="setPortrait(null)">Retirer</button>' : "") +
    '</div><div class="identityBody"><small>' +
    base.title +
    '</small><label><input id="heading" aria-label="Nom du personnage" placeholder="Choisir un nom" value="' +
    esc(s.name) +
    '" oninput="sheetName(this.value)"></label>' +
    vitality(g) +
    '<button class="deathBtn" onclick="declareDeath()">Déclarer le décès</button>' +
    "</div>" +
    sheetDice() +
    '</div><div class="pages"><div class="sheetTabs">' +
    tabs +
    '</div><div id="page">' +
    [overview, inventory, journal, progression, rollPage][sheetTab](g) +
    "</div></div></div>";
  save();
  animateThrows(newThrows);
  newThrows.clear();
}
function vitality(g) {
  return (
    '<div class="row"><small>Points de vie</small><b class="life">' +
    g.hp +
    " / " +
    g.max +
    '</b></div><meter min="0" max="' +
    g.max +
    '" value="' +
    Math.max(0, g.hp) +
    '"></meter>' +
    (g.hp <= 0
      ? '<p role="alert">' +
        (g.hp === 0
          ? "À terre · Lancez D4 sur la table de la page 53."
          : "Mort · Vos PV sont négatifs.") +
        "</p>"
      : "") +
    '<div class="counter"><button aria-label="Perdre un point de vie" onclick="adjust(\'hp\',-1)">−</button><button onclick="editHP()">Dégâts / soins</button><button aria-label="Récupérer un point de vie" onclick="adjust(\'hp\',1)" ' +
    (g.hp >= g.max ? "disabled" : "") +
    ">+</button></div>"
  );
}
function adjust(k, n) {
  const g = s.game;
  g[k] = clamp(g[k] + n, k === "hp" ? -99999 : 0, k === "hp" ? g.max : 999999);
  drawSheet();
}
function editHP() {
  const dlg = $("#wounds");
  $("#amount").value = 1;
  dlg.returnValue = "";
  dlg.showModal();
  dlg.onclose = () => {
    if (["hurt", "heal"].includes(dlg.returnValue))
      adjust(
        "hp",
        Number($("#amount").value) * (dlg.returnValue === "hurt" ? -1 : 1),
      );
  };
}
function resource(key, label) {
  return (
    '<div class="row"><b>' +
    label +
    '</b><div class="quantity"><button aria-label="Dépenser · ' +
    label +
    '" onclick="adjust(\'' +
    key +
    "',-1)\" " +
    (!s.game[key] ? "disabled" : "") +
    ">−</button>" +
    s.game[key] +
    '<button aria-label="Ajouter · ' +
    label +
    '" onclick="adjust(\'' +
    key +
    "',1)\">+</button></div></div>"
  );
}
function dailyOmens() {
  return Math.max(
    0,
    base.omen + (s.id === 9 ? s.game.values[1] - base.values[1] : 0),
  );
}
async function recover(hours) {
  if (!confirm("Le groupe dispose-t-il d’eau et de nourriture pour ce repos ?"))
    return;
  const g = s.game;
  const amount =
    hours === 2 ? (await sheetRoll("Repos · Soins", [[1, 4]]))[0] : g.max;
  const restored = Math.min(amount, g.max - g.hp);
  g.hp += restored;
  transient =
    "<article>" +
    (hours === 2 ? dice(4, [amount], "rest") : "") +
    "Repos de " +
    hours +
    " h · " +
    restored +
    " PV récupérés</article>";
  if (hours === 2) newThrows.add("rest");
  drawSheet();
}
function overview(g) {
  const active = g.items.filter((x) => x.on);
  const traits = g.values
    .map(
      (v, i) =>
        '<button title="' +
        uses[i] +
        '" onclick="runThrow(testTrait,' +
        i +
        ')">' +
        names[i] +
        "<b>" +
        sign(v) +
        "</b></button>",
    )
    .join("");
  return (
    '<small>Traits · Touchez un trait pour lancer le D20</small><div class="testGrid">' +
    traits +
    "</div>" +
    transient +
    (g.hp > 0 && g.hp < g.max
      ? '<article><small>Repos</small><p>Avec de l’eau et de la nourriture, récupérez D4 PV après 2 h ou tous vos PV après 8 h.</p><div class="row"><button onclick="runThrow(recover,2)">Repos de 2 h</button><button onclick="runThrow(recover,8)">Repos de 8 h</button></div></article>'
      : "") +
    (s.rolls.omen || hasPrayers(g)
      ? "<article><small>Ressources du jour</small>" +
        (s.rolls.omen
          ? resource("omens", "Présages · " + dailyOmens() + " par jour")
          : "") +
        (hasPrayers(g) ? resource("uses", "Prières restantes") : "") +
        (s.rolls.omen
          ? "<details><summary>Utiliser un présage</summary><p>Maximiser les dégâts, relancer un jet, réduire les dégâts reçus de D6, annuler un critique ou réduire une difficulté de 4.</p></details>"
          : "") +
        "<p>" +
        (hasPrayers(g)
          ? "Prières : D4 chaque matin · Présence, difficulté 12."
          : "") +
        "</p></article>"
      : "") +
    equipmentPanel(g, active) +
    (base.history
      ? '<h3>Capacités de classe</h3><div class="abilityGrid">' +
        base.history +
        "</div>"
      : "") +
    sourcePowers(g) +
    base.magic
      .replace("<article>Aucune prière initiale.</article>", "")
      .replace(/<article class=omens>.*?<\/article>/, "") +
    supplyPanel(g) +
    companions(g) +
    (base.story
      ? "<details><summary>À propos de la classe</summary><p>" +
        base.story +
        "</p></details>"
      : "")
  );
}
async function testTrait(i) {
  const v = s.game.values[i],
    [d] = await sheetRoll(names[i], [[1, 20, v]]);
  transient =
    '<article class="row">' +
    dice(20, [d], "test") +
    "<span>" +
    names[i] +
    " · " +
    d +
    " + (" +
    sign(v) +
    ')</span><b class="life">' +
    (d + v) +
    "</b></article>";
  newThrows.add("test");
  drawSheet();
}
function journal() {
  return (
    '<h3>Journal de route</h3><p>Gardez ici vos souvenirs, vos pistes et les noms de vos compagnons.</p><label>Notes personnelles<textarea rows="16" placeholder="Sur la route…" oninput="s.notes=this.value;save()">' +
    esc(s.notes) +
    "</textarea></label><p>Les notes sont enregistrées dans ce navigateur. « Sauvegarder » télécharge tout le personnage, journal compris.</p>"
  );
}
const gearSides = [2, 3, 4, 6, 8, 10, 12, 20];
function gearAction(x) {
  return x.type === "Armure" ? "Réduction des dégâts" : "Dégâts";
}
async function rollGear(i) {
  const item = s.game.items[i];
  const values = await sheetRoll(item.name + " · " + gearAction(item), [
    [1, item.gearDie],
  ]);
  $("#gearResult" + i).innerHTML = dice(item.gearDie, values, "gear");
  animateThrows(new Set(["gear"]));
}
function equipmentPanel(g, active) {
  const cards = active.map((x) => equipmentCard(x, g.items.indexOf(x)));
  if (!active.some((x) => x.type === "Arme")) {
    cards.push(
      '<div class="equipmentCard"><small>Arme</small><b>À mains nues</b><button class="gearRoll" onclick="runThrow(unarmedRoll)">' +
        face(2, 2) +
        '<span>D2<small>Dégâts</small></span></button><span id="unarmedResult" aria-live="polite"></span></div>',
    );
  }
  if (!active.some((x) => x.type === "Armure")) {
    cards.push(
      '<div class="equipmentCard"><small>Protection</small><b>Sans armure</b><span class="gearNone">Aucune réduction</span></div>',
    );
  }
  return (
    '<section class="equipmentPanel"><div class="row equipmentHeading"><h3>Équipement porté</h3><button onclick="switchSheet(1)">Gérer</button></div><div class="equipmentGrid">' +
    cards.join("") +
    '</div><div class="equipmentCash"><small>Bourse</small><strong>' +
    g.cash +
    " PA</strong></div></section>"
  );
}
function equipmentCard(x, i) {
  const rollable = x.gearDie && ["Arme", "Armure"].includes(x.type);
  return (
    '<div class="equipmentCard" data-type="' +
    esc(x.type) +
    '"><small>' +
    esc(x.type) +
    "</small><b>" +
    esc(x.name) +
    "</b>" +
    (rollable
      ? '<button class="gearRoll" aria-label="Lancer D' +
        x.gearDie +
        " · " +
        esc(x.name) +
        '" onclick="runThrow(rollGear,' +
        i +
        ')">' +
        face(x.gearDie, x.gearDie) +
        "<span>D" +
        x.gearDie +
        "<small>" +
        gearAction(x) +
        '</small></span></button><span id="gearResult' +
        i +
        '" aria-live="polite"></span>'
      : "") +
    (x.effect ? '<div class="gearEffect">' + esc(x.effect) + "</div>" : "") +
    "</div>"
  );
}
async function unarmedRoll() {
  const values = await sheetRoll("À mains nues · Dégâts", [[1, 2]]);
  $("#unarmedResult").innerHTML =
    dice(2, values, "gear") + " · " + values[0] + " dégât(s)";
  animateThrows(new Set(["gear"]));
}
function describeItem(x) {
  const i = s.game.items.indexOf(x);
  return (
    '<div class="gearText"><b>' +
    esc(x.name) +
    "</b>" +
    (x.gearDie && ["Arme", "Armure"].includes(x.type)
      ? '<p><button onclick="runThrow(rollGear,' +
        i +
        ')">' +
        gearAction(x) +
        " · D" +
        x.gearDie +
        '</button> <span id="gearResult' +
        i +
        '"></span></p>'
      : "") +
    (x.effect ? "<p>" + esc(x.effect) + "</p>" : "") +
    "</div>"
  );
}
function inventory(g) {
  const cards = g.items.map((x, i) =>
    x.type === "Consommable"
      ? supplyCard(x, i, true)
      : '<article class="gear ' +
        (x.on ? "worn" : "") +
        '"><small>' +
        x.type +
        (x.on ? " · Équipé" : "") +
        "</small>" +
        describeItem(x) +
        (x.customPower
          ? "<p class=sourceSpell>" + esc(x.customPower) + "</p>"
          : "") +
        powerList(x) +
        '<div class="row"><div class="quantity"><button aria-label="Retirer une unité" onclick="quantity(' +
        i +
        ',-1)">−</button>' +
        x.qty +
        '<button aria-label="Ajouter une unité" onclick="quantity(' +
        i +
        ',1)">+</button></div>' +
        '<button onclick="editItem(' +
        i +
        ')">Modifier</button><button onclick="equip(' +
        i +
        ')">' +
        (x.on ? "Ranger" : "Équiper") +
        "</button></div></article>",
  );
  return (
    '<div class="row"><h3>Inventaire</h3><button class="primary" onclick="editItem(-1)">+ Ajouter</button></div><article>' +
    resource("cash", "Pièces d’argent") +
    '<label>Solde actuel<input type="number" min="0" max="999999" value="' +
    g.cash +
    '" onchange="setCash(this)"></label></article><p>Modifiez la bourse séparément lors d’un achat ou d’une vente. Les consommables restent dans votre inventaire même à zéro.</p>' +
    inventoryGroup("Équipé", g.items, cards, true) +
    inventoryGroup("Non équipé", g.items, cards, false)
  );
}
function inventoryGroup(title, items, cards, equipped) {
  const members = cards.filter(
    (_, i) => equipped === (items[i].type !== "Consommable" && items[i].on),
  );
  const className = equipped ? "inventoryEquipped" : "inventoryStored";
  const empty = equipped ? "Aucun équipement porté." : "Aucun objet rangé.";
  return (
    '<section class="inventoryGroup ' +
    className +
    '"><div class="inventoryGroupHeading"><h3>' +
    title +
    "</h3><span>" +
    members.length +
    "</span></div>" +
    (members.length
      ? '<div class="inventoryGrid">' + members.join("") + "</div>"
      : '<p class="inventoryEmpty">' + empty + "</p>") +
    "</section>"
  );
}
function setCash(el) {
  if (el.value === "" || !el.checkValidity()) {
    el.value = s.game.cash;
    return;
  }
  s.game.cash = Number(el.value);
  save();
  $("#page .quantity").childNodes[1].textContent = String(s.game.cash);
}
function quantity(i, n) {
  const list = s.game.items,
    x = list[i];
  if (x.type === "Consommable" && n !== null) x.qty = Math.max(0, x.qty + n);
  else if (n === null || x.qty + n < 1) {
    if (
      !confirm(
        "Retirer « " +
          x.name +
          " » de votre inventaire" +
          (x.powers?.length || x.customPower
            ? " et retirer ses pouvoirs de la fiche"
            : "") +
          " ?",
      )
    )
      return;
    list.splice(i, 1);
  } else x.qty += n;
  drawSheet();
}
function equip(i) {
  const list = s.game.items,
    x = list[i];
  if (!x.on) {
    if (blocked(x.type, false)) {
      alert(blocked(x.type, false));
      drawSheet();
      return;
    }
    const two = (y) =>
      y.type === "Arme" && /espadon|deux mains/i.test(y.name + " " + y.effect);
    const held = list.filter(
      (y) => y.on && ["Arme", "Bouclier"].includes(y.type),
    );
    if (x.type === "Armure")
      list.filter((y) => y.type === "Armure").forEach((y) => (y.on = false));
    if (["Arme", "Bouclier"].includes(x.type)) {
      for (const y of held)
        if (
          two(y) ||
          two(x) ||
          (x.type === "Bouclier" && y.type === "Bouclier")
        )
          y.on = false;
      if (held.filter((y) => y.on).length >= 2)
        held.find((y) => y.on && y.type === "Arme").on = false;
    }
  }
  x.on = !x.on;
  drawSheet();
}
function editItem(i) {
  const x = s.game.items[i] || { name: "", effect: "", type: "Objet", qty: 1 };
  const d = $("#itemDialog");
  $("#itemTitle").textContent = i < 0 ? "Ajouter un objet" : "Modifier l’objet";
  $("#itemName").value = x.name;
  $("#itemEffect").value = x.effect;
  $("#itemType").value = x.type;
  $("#itemQty").value = x.qty;
  $("#gearDie").innerHTML =
    '<option value="">Aucun dé</option>' +
    gearSides
      .map((d) => '<option value="' + d + '">D' + d + "</option>")
      .join("");
  $("#gearDie").value = x.gearDie ?? "";
  powerEditor(x);
  d.returnValue = "";
  d.showModal();
  d.scrollTop = 0;
  d.onclose = () => {
    if (d.returnValue !== "apply" || !$("#itemName").value.trim()) return;
    const item = {
      name: $("#itemName").value.trim(),
      powers: chosenPowers(),
      customPower: $("#customPower").value.trim(),
      effect: $("#itemEffect").value.trim(),
      type: $("#itemType").value,
      healDie: $("#healField").hidden
        ? null
        : Number($("#healDie").value) || null,
      gearDie: $("#gearDieField").hidden
        ? null
        : Number($("#gearDie").value) || null,
      qty: Number($("#itemQty").value),
      on: false,
    };
    if (i < 0) s.game.items.unshift(item);
    else s.game.items[i] = item;
    if (x.on && item.type !== "Consommable") equip(i);
    else drawSheet();
  };
}
// Amélioration, p. 55. Un changement d’Endurance ne recalcule pas les PV de départ.
function improveTrait(v, d) {
  const decrease = v <= 1 ? d === 1 : d < v;
  return clamp(v + (decrease ? -1 : 1), -3, 6);
}
async function improve() {
  if (
    !confirm(
      "Le meneur vous a-t-il accordé une amélioration ? Ce jet modifiera vos traits et éventuellement vos PV maximum.",
    )
  )
    return;
  const g = s.game,
    test = await sheetRoll("Progression · Seuil de vitalité", [[6, 10]]);
  const bonus = sum(test) > g.max;
  const pool = await sheetRoll(
    bonus ? "Progression · Gain de PV puis 4 traits" : "Progression · 4 traits",
    [[bonus ? 5 : 4, 6]],
  );
  const gain = bonus ? pool.shift() : 0;
  const roll = pool,
    after = g.values.map((v, i) => improveTrait(v, roll[i]));
  g.log.unshift({
    date: new Date().toLocaleDateString("fr-FR"),
    before: g.max,
    hpBefore: g.hp,
    at: new Date().toISOString(),
    gain,
    test,
    old: [...g.values],
    roll,
    after,
  });
  g.max += gain;
  g.values = after;
  transient = "";
  for (const k of [
    "maxTest",
    "gain",
    "advance0",
    "advance1",
    "advance2",
    "advance3",
  ])
    newThrows.add(k);
  drawSheet();
}
function changeColor(delta, text) {
  const style = delta > 0 ? "gain" : delta < 0 ? "loss" : "stable";
  return '<span class="progress-' + style + '">' + text + "</span>";
}
function record(x) {
  return (
    "<article><small>" +
    esc(x.date) +
    " · Points de vie maximum</small><p>" +
    dice(10, x.test, "maxTest") +
    "</p>Total " +
    sum(x.test) +
    (x.gain ? " supérieur à " : " inférieur ou égal à ") +
    x.before +
    " PV." +
    (x.gain
      ? "<p>" +
        dice(6, [x.gain], "gain") +
        changeColor(x.gain, " " + sign(x.gain) + " PV maximum") +
        "</p>"
      : " Aucun gain.") +
    "<h3>" +
    changeColor(x.gain, x.before + " → " + (x.before + x.gain) + " PV max.") +
    "</h3>" +
    names
      .map(
        (n, i) =>
          '<div class="row">' +
          n +
          dice(6, [x.roll[i]], "advance" + i) +
          "<b>" +
          changeColor(
            x.after[i] - x.old[i],
            sign(x.old[i]) + " → " + sign(x.after[i]),
          ) +
          "</b></div>",
      )
      .join("") +
    "</article>"
  );
}
function progression(g) {
  return (
    "<small>Améliorations · " +
    g.log.length +
    '</small><h3>Progression</h3><p>Après une victoire ou un exploit, le meneur peut vous accorder un jet d’amélioration. Vos traits peuvent augmenter ou diminuer.</p><button class="primary" onclick="runThrow(improve)">Lancer l’amélioration</button><details><summary>Comment fonctionne ce jet ?</summary><p>Si le total de 6D10 dépasse vos PV maximum, ajoutez D6 à votre maximum. Vos PV actuels restent inchangés.</p><p>Lancez un D6 par trait. Si le dé atteint ou dépasse le score, gagnez 1, sinon perdez 1. Pour un score de −3 à +1, seul un 1 fait baisser le trait. Les scores restent entre −3 et +6.</p></details>' +
    "<h3>Historique des améliorations</h3>" +
    (g.log.length
      ? g.log
          .map(
            (x, i) =>
              "<details " +
              (i === 0 ? "open" : "") +
              "><summary>Amélioration " +
              (g.log.length - i) +
              " · " +
              esc(x.at ? dateLabel(x.at) : x.date) +
              " · " +
              changeColor(
                x.gain,
                x.gain ? sign(x.gain) + " PV max." : "PV inchangés",
              ) +
              "</summary>" +
              record(x) +
              '<button class="remove" onclick="undoProgress(' +
              i +
              ')">' +
              (i
                ? "Revenir avant cette amélioration"
                : "Annuler la dernière amélioration") +
              "</button></details>",
          )
          .join("")
      : "<p>Aucune amélioration pour le moment.</p>")
  );
}

function splitSupplies(g) {
  if (g.suppliesReady) return;
  const stock = new Map();
  for (const x of g.items) {
    if (x.type === "Arme") {
      const pack =
        /^(Arc et 12 flèches|Arbalète et 10 carreaux)( D[68])?$/.exec(x.name);
      if (!pack) continue;
      const bow = pack[1].startsWith("Arc ");
      const ammo = bow ? "Flèches" : "Carreaux";
      stock.set(ammo, (stock.get(ammo) || 0) + x.qty * (bow ? 12 : 10));
      x.name = bow ? "Arc" : "Arbalète";
      x.gearDie ??= bow ? 6 : 8;
      x.effect = x.effect.replace(/^D[68] dégâts · /, "");
    } else if (
      x.type === "Objet" &&
      [
        "Bougies ×5",
        "Craies ×5",
        "Ration quotidienne",
        "Torche",
        "Bouteille de vin",
      ].includes(x.name)
    ) {
      x.type = "Consommable";
      x.on = false;
      if (x.name.endsWith(" ×5")) {
        x.qty *= 5;
        x.name = x.name.slice(0, -3);
      }
    }
  }
  for (const [name, qty] of stock)
    g.items.push({ name, qty, type: "Consommable", effect: "", on: false });
  g.suppliesReady = true;
}
function supplyPanel(g) {
  const cards = g.items
    .map((x, i) => (x.type === "Consommable" ? supplyCard(x, i, false) : ""))
    .join("");
  return cards
    ? "<article><small>Consommables</small>" + cards + "</article>"
    : "";
}
function supplyCard(x, i, full) {
  const counter =
    '<div class="row"><b>' +
    esc(x.name) +
    '</b><div class="quantity"><button aria-label="Utiliser une unité" ' +
    (x.qty ? "" : "disabled") +
    ' onclick="quantity(' +
    i +
    ',-1)">−</button><strong>' +
    (x.qty || "Épuisé") +
    '</strong><button aria-label="Ajouter une unité" onclick="quantity(' +
    i +
    ',1)">+</button></div></div>';
  const use = x.healDie
    ? '<div class="row"><button ' +
      (!x.qty || s.game.hp >= s.game.max ? "disabled" : "") +
      ' onclick="runThrow(useHealing,' +
      i +
      ')">Se soigner · D' +
      x.healDie +
      ' PV</button><span aria-live="polite" id="healing' +
      i +
      '">' +
      (x.qty && s.game.hp >= s.game.max ? "PV au maximum" : "") +
      "</span></div>"
    : "";
  if (!full) return counter + use;
  return (
    '<article class="gear"><small>Consommable</small>' +
    counter +
    use +
    (x.effect ? "<p>" + esc(x.effect) + "</p>" : "") +
    powerList(x) +
    (x.customPower ? "<p>" + esc(x.customPower) + "</p>" : "") +
    '<div class="row"><button onclick="editItem(' +
    i +
    ')">Modifier</button><button onclick="quantity(' +
    i +
    ',null)">Supprimer</button></div></article>'
  );
}

async function useHealing(i) {
  const g = s.game,
    x = g.items[i];
  if (!x?.healDie || !x.qty || g.hp >= g.max) return;
  if (
    !confirm(
      x.name +
        " · Utiliser une unité pour vous soigner ?" +
        (x.effect ? "\n" + x.effect : ""),
    )
  )
    return;
  const [roll] = await sheetRoll(x.name + " · Soins", [[1, x.healDie]]);
  const gain = Math.min(roll, g.max - g.hp);
  g.hp += gain;
  x.qty--;
  drawSheet();
  $("#healing" + i).innerHTML =
    dice(x.healDie, [roll], "heal") +
    " +" +
    gain +
    " PV · " +
    g.hp +
    " / " +
    g.max +
    " PV";
  animateThrows(new Set(["heal"]));
}

function sheetDice() {
  const buttons = [2, 4, 6, 8, 10, 12, 20]
    .map(
      (d) =>
        '<button type="button" aria-label="Lancer un D' +
        d +
        '" onclick="runThrow(singleDie,' +
        d +
        ')">' +
        face(d, d) +
        "D" +
        d +
        "</button>",
    )
    .join("");
  return (
    '<section class="sheetDice"><small>Jet libre · Cliquez sur un dé</small><div>' +
    buttons +
    '</div><output id="singleResult" aria-live="polite"></output></section>'
  );
}
async function singleDie(d) {
  const [value] = await sheetRoll("Jet libre · D" + d, [[1, d]]);
  $("#singleResult").innerHTML =
    dice(d, [value], "single") + " D" + d + " · Résultat <b>" + value + "</b>";
  animateThrows(new Set(["single"]));
}
