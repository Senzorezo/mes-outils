const $ = (q) => document.querySelector(q),
  key = "tda.v1";
const fresh = () => ({
  step: 0,
  id: 1,
  rolls: {},
  bag: {},
  name: "",
  notes: "",
});
let s = fresh();
function change(id) {
  if (
    Object.keys(s.rolls).length &&
    !confirm(
      "Changer de classe effacera les tirages et les achats. Continuer ?",
    )
  )
    return render();
  s = { ...fresh(), name: s.name, id };
  render();
}
function go(n) {
  if (n === 5) sheetTab = 0;
  s.step = n;
  render();
  scrollTo(0, 0);
}
const sign = (n) => (n > 0 ? "+" + n : String(n));
const esc = (t) =>
  t.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const die = (d) => 1 + Math.floor(Math.random() * d);
const newThrows = new Set();
function roll(k, d, n = 1) {
  if (!s.rolls[k]) newThrows.add(k);
  return (s.rolls[k] ??= Array.from({ length: n }, () => die(d)));
}
const sum = (a) => a.reduce((x, y) => x + y, 0);
const bands = [
  [1, 4, -3],
  [5, 6, -2],
  [7, 8, -1],
  [9, 12, 0],
  [13, 14, 1],
  [15, 16, 2],
  [17, 20, 3],
];
const band = (n) => bands.find(([low, high]) => n >= low && n <= high);
const score = (n) => band(n)[2];
const names = ["Agilité", "Présence", "Force", "Endurance"];
const weapons =
  "|Bâton pointu ou os D4|Gourdin D4|Couteau D4|Hachette D4|Épée courte D6|Marteau de guerre D6|Arc et 12 flèches D6|Masse D6|Arbalète et 10 carreaux D8|Épée longue D8|Hache de bataille D8|Espadon D10 à deux mains, incompatible avec bouclier et seconde arme".split(
    "|",
  );
const armor = [
  "",
  "Sans armure · Aucune réduction des dégâts liée à l’armure.",
  "Armure légère · Réduit les dégâts reçus de D2.",
  "Armure intermédiaire · Réduit les dégâts reçus de D4. La difficulté des tests d’Agilité augmente de 2, sauf pour se défendre.",
  "Armure lourde · Réduit les dégâts reçus de D6. La difficulté des tests d’Agilité augmente de 4, sauf pour se défendre.",
];
const goods =
  "Sac à dos:10|Tonneau vide:20|Couverture:5|Bouteille de vin:5|Chausse-trapes:10|Bougies ×5:1|Craies ×5:1|Coffre:45|Vêtements modestes:5|Vêtements raffinés:30|Jeu de dés:1|Hameçons ×5:1|Flasque vide:10|Briquet à silex:5|Grappin:10|Marteau:5|Encre et papier:30|Lanterne sans huile:5|Serrure:15|Crochets:5|Petit miroir:25|Pioche ou pelle:5|Ration quotidienne:1|Corde de 25 pieds:3|Cire à cacheter:3|Longue-vue:50|Tente:10|Torche:1|Outre:5|Pierre à aiguiser:5"
    .split("|")
    .map((v) => v.split(":"));
const prayers = [
  "Bénédiction · Pour D3 alliés, réduisez de 1 la difficulté des attaques jusqu’à la fin de la rencontre.|Soin · Rendez D4 PV à une créature que vous touchez.|Puissance divine · Ajoutez 2 à tous vos jets pendant D3 rounds.|Mauvais œil · Choisissez un adversaire. Pendant D3 rounds, réduisez de 2 la difficulté de vos tests de défense contre lui.|Consécration · Pendant D4 rounds, la difficulté des tests de défense de vos alliés diminue de 2 dans un rayon de 10 pieds autour de vous.|Endiguer la peste · Réussissez un test de Présence de difficulté 10 pour arrêter la progression de la peste chez une créature infectée.|Héroïsme · Un allié ajoute 3 à tous ses jets pendant D4 rounds.|Délivrance · Annulez un effet néfaste, comme la cécité ou un malus en défense. Cette prière ne guérit pas la peste.|Restauration · Rendez D6 + 1 PV à une créature que vous touchez.|Intouchable · Pendant D6 rounds, réduisez de 2 la difficulté de vos tests de défense.",
  "Charme · D2 créatures que vous voyez renoncent à leur attaque.|Cécité · Choisissez une créature en vue. Elle devient aveugle pendant D4 rounds.|Injonction · Donnez un ordre d’un seul mot à D2 créatures. Elles doivent obéir.|Malédiction grise · Choisissez une créature. Pendant D4 rounds, réduisez de 4 la difficulté de vos tests de défense contre elle.|Glas · La créature la plus proche perd D4 PV. Vous récupérez autant de PV.|Embrasement · Les créatures dans un rayon de 5 pieds prennent feu. Chacune subit D4 dégâts par round tant que les flammes ne sont pas éteintes.|Panique · Faites fuir D4 animaux dans un rayon de 30 pieds.|Cri impie · Dans un rayon de 10 pieds, D4 morts-vivants subissent chacun D4 dégâts et prennent la fuite.|Paroles empoisonnées · Une créature subit D4 dégâts, puis D2 dégâts par round pendant quatre rounds.|Retour à la poussière · D4 morts-vivants à portée de voix subissent chacun D6 dégâts.",
].map((t) => t.split("|"));
const titles = [
  "Choisissez votre classe",
  "Traits et points de vie",
  "Préparez votre équipement",
  "Origine et pouvoir",
  "Présages et prières",
  "Votre fiche",
];

function choose(k, opts, label) {
  return (
    "<label>" +
    label +
    "<select onchange=\"s['" +
    k +
    "']=this.value;render()\">" +
    opts
      .map(
        (v) =>
          "<option " + (s[k] === v ? "selected" : "") + ">" + v + "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function followers(count, d = 6, group = false) {
  return Array.from({ length: count }, (_, i) => {
    const j = roll("type" + i, d)[0] - 1;
    const sides = [6, 10, 3, 20, 6, 4][j];
    const n = group
      ? roll("size" + i, sides)[0] + Number(j === 2 || j === 5)
      : 1;
    return (
      (s.step === 3
        ? '<div class="retinue">Type ' +
          dice(d, [j + 1], "type" + i) +
          (group
            ? " Effectif " +
              dice(sides, s.rolls["size" + i], "size" + i) +
              ([2, 5].includes(j) ? " + 1" : "")
            : "") +
          "</div>"
        : "") +
      n +
      " × " +
      [
        "archer (3 PV, D6)",
        "cultiste (2 PV, D4)",
        "piquier (4 PV, D6, armure légère)",
        "survivant (1 PV, D2)",
        "cannibale (3 PV, D3)",
        "voleur (2 PV, D3)",
      ][j]
    );
  }).join(s.step === 3 ? "<br>" : ", ");
}
function startingAbilities(id, port, b, c) {
  const powers = traits[id][1]?.split("|") || [];
  const row = (label, value) =>
    "<div><dt>" + label + "</dt><dd>" + value + "</dd></div>";
  return (
    '<section class="gifts"><small>Capacités de départ</small><dl>' +
    row("Pouvoir de classe", powers.length ? "1 sur 6 au D6" : "Aucun") +
    row(
      "Présages",
      port ? "D" + port + (id === 9 ? " + Présence" : "") : "Aucun",
    ) +
    row("Bénédictions", b) +
    row("Malédictions", c) +
    "</dl>" +
    (powers.length
      ? "<details><summary>Voir les six pouvoirs possibles</summary><p>Un seul de ces pouvoirs vous sera attribué au lancer du D6 à l’étape « Origine et pouvoir ».</p><ol>" +
        powers.map((t) => "<li>" + t + "</li>").join("") +
        "</ol></details>"
      : "") +
    "</section>"
  );
}
function prayerCounts(v) {
  return classes[v.id].slice(8, 10);
}
function prayersComplete(v) {
  return prayerCounts(v).every(
    (n, j) =>
      new Set((v.rolls["prayer" + j] || []).slice(0, n).filter(Boolean))
        .size === n,
  );
}
function reconcilePrayers(v) {
  const r = v.rolls;
  delete v.kind;
  const marks = {};
  prayerCounts(v).forEach((n, j) => {
    const key = "prayer" + j;
    if (!n) {
      delete r[key];
      return;
    }
    if (!r[key]) return;
    r[key] = r[key].slice(0, n);
    r[key].forEach((x, i) => {
      const k = j + "-" + i;
      if (x && v.randomPrayer?.[k] === x) marks[k] = x;
    });
  });
  v.randomPrayer = marks;
  if (v.step === 5 && !prayersComplete(v)) v.step = 4;
}
function render() {
  const { id, step, rolls: r, bag } = s;
  const [title, en, mods, h, w, a, [n, d], port, b, c, story] = classes[id];

  const o = r.origin?.[0],
    p = r.power?.[0],
    O = id + "-" + o,
    P = id + "-" + p;
  let bonus = [0, 0, 0, 0];
  for (const j of [
    {
      "2-2": 3,
      "3-6": 3,
      "5-3": 3,
      "5-6": 2,
      "6-5": 2,
      "6-6": 1,
      "8-1": 1,
      "8-6": 3,
      "9-5": 2,
      "10-1": 0,
      "10-2": 2,
      "11-4": 1,
      "13-5": 3,
    }[O],
    { "3-4": 3, "7-3": 1, "9-1": 1, "10-1": 2, "13-5": 2 }[P],
  ])
    if (j !== undefined) bonus[j]++;
  const values = mods.map((v, i) =>
    r.hp ? score(sum(r["stat" + i])) + v + bonus[i] : v,
  );
  const rolledHp = r.hp && r.hp[0] + values[3] + Number(O === "1-1");
  const hp = r.hp && Math.max(1, rolledHp);
  const stats =
    '<div class="stats">' +
    values
      .map((v, i) => "<div>" + names[i] + "<b>" + sign(v) + "</b></div>")
      .join("") +
    "</div>";
  const spend = goods.reduce(
    (v, [_, price], i) => v + cost(i) * (bag[i] || 0),
    0,
  );
  let extra = 0,
    detail = "",
    controls = "";
  if (O === "7-2") extra = roll("extra", 20)[0] * 10;
  if (O === "7-6") extra = roll("extra", 10)[0];
  if (O === "12-4" || O === "13-4")
    extra = sum(roll("extra", id === 12 ? 100 : 20, 2));
  if (O === "1-5") detail = followers(roll("count", 3)[0], 6, true);
  if (O === "8-5") detail = followers(roll("count", 3)[0]);
  if (O === "9-6") detail = followers(1, 4, true);
  if (O === "11-3")
    detail = "Valeur du vase : " + roll("vase", 100)[0] * 2 + " pièces";
  if (O === "12-1")
    detail = [
      "Archer avec arc au choix",
      "Épéiste avec épée longue",
      "Cavalier avec cheval",
    ][roll("spec", 3)[0] - 1];
  if (O === "12-6") detail = sum(roll("zombies", 4, 2)) + " zombies";
  if (O === "4-3") {
    controls = choose("bow", ["Arc D6", "Arbalète D8"], "Arme d’origine");
    detail = s.bow || "Arc D6";
  }
  if (O === "12-3") {
    controls = choose("mount", ["Cheval", "Suivants"], "Compagnons");
    detail = s.mount === "Suivants" ? followers(roll("count", 3)[0]) : "Cheval";
  }
  if (O === "7-6") {
    controls =
      '<label>Vos trois cercles sociaux<input value="' +
      esc(s.groups || "") +
      '" oninput="s.groups=this.value;save()"></label>';
    detail = esc(s.groups || "Cercles à préciser");
  }
  const cash = (n ? sum(r.gold || []) * 10 : 10) + extra - spend;
  const W = r.weapon?.at(-1);
  const weapon =
    W === 8
      ? s.mace || weapons[8]
      : W === 10
        ? s.spear || weapons[10]
        : weapons[W];
  const kit = r.weapon
    ? "<article class=kit><small>Équipement</small><h3>" +
      weapon +
      "</h3>" +
      armor[r.armor[0]] +
      "<p>Ceinture, braies, chemise et chaussures adaptées." +
      (id === 8 ? " Menottes." : "") +
      "</p>" +
      goods
        .map(([item], i) =>
          bag[i]
            ? bag[i] +
              " × " +
              item +
              (i >= 30 || i === 22 || i === 28 ? " · " + info[i] : "") +
              "<br>"
            : "",
        )
        .join("") +
      "<b>" +
      cash +
      " pièces d’argent</b></article>"
    : "";
  const history = o
    ? ["Origine", "Pouvoir"]
        .map(
          (t, i) =>
            "<article><small>" +
            t +
            "</small>" +
            (step === 3 ? dice(6, [[o, p][i]], i ? "power" : "origin") : "") +
            "<p class=effect>" +
            traits[id][i].split("|")[[o, p][i] - 1] +
            "</p>" +
            (!i ? detail : "") +
            "</article>",
        )
        .join("")
    : "";
  const omen = r.omen
    ? r.omen[0] +
      (id === 9 ? values[1] : 0) +
      Number(["6-1", "10-4", "13-3"].includes(O))
    : 0;
  const counts = prayerCounts(s);
  const magic =
    "<article class=omens><small>Présages</small><h3>" +
    omen +
    " par jour</h3>" +
    (port
      ? (step === 4 && r.omen
          ? dice(port, r.omen, "omen") + " D" + port
          : "Jet de base " + r.omen?.[0]) +
        (id === 9 ? " + Présence (" + sign(values[1]) + ")" : "") +
        (omen !== undefined && ["6-1", "10-4", "13-3"].includes(O)
          ? " + 1 d’origine"
          : "") +
        "<p>À l’aube, récupérez vos présages. Dépensez-en un pour maximiser les dégâts d’une attaque, relancer un jet, réduire les dégâts reçus de D6, annuler une réussite ou un échec critique, ou réduire de 4 la difficulté d’un test.</p>"
      : "Aucun présage.") +
    "</article>" +
    (counts.some(Boolean)
      ? "<article><small>Prières</small>" +
        counts
          .map((num, j) =>
            (r["prayer" + j] || [])
              .slice(0, num)
              .map((k, i) =>
                !k
                  ? ""
                  : "<p>" +
                    (step === 4 && s.randomPrayer?.[j + "-" + i] === k
                      ? dice(10, [k], "prayer" + j + "-" + i)
                      : "") +
                    "<span class=effect><b>" +
                    ["Bénédiction", "Malédiction"][j] +
                    " " +
                    k +
                    "</b><br>" +
                    prayers[j][k - 1] +
                    "</span></p>",
              )
              .join(""),
          )
          .join("") +
        "Chaque matin, lancez un D4 pour savoir combien de fois vous pourrez prier dans la journée. Vous pouvez répéter la même prière. Chaque prière exige un test de Présence de difficulté 12. Sur un 1 naturel, consultez la page 47 du livre.</article>"
      : "<article>Aucune prière initiale.</article>");
  let html = "",
    ready = true;
  const action = (code, t) =>
    '<button class="primary" onclick="' +
    code +
    ';render()">' +
    t +
    "</button>";
  const health =
    '<article class="health"><small>Vitalité</small><h3>' +
    hp +
    " PV</h3>" +
    (step === 1 && r.hp
      ? dice(h, r.hp, "hp") + " D" + h + " → " + r.hp[0]
      : "") +
    (step === 1
      ? " + Endurance ("
      : "D" + h + " → " + r.hp?.[0] + " + Endurance (") +
    sign(values[3]) +
    ")" +
    (O === "1-1" ? " + 1 d’origine" : "") +
    (rolledHp < 1
      ? "<p>Le minimum de 1 PV à la création a été appliqué.</p>"
      : "") +
    "</article>";
  if (step === 0) {
    html =
      '<div class="picker"><button aria-label="Classe précédente" onclick="change((s.id+13)%14)">‹</button><select aria-label="Classe" onchange="change(+this.value)">' +
      classes
        .map(
          ([t], i) =>
            '<option value="' +
            i +
            '" ' +
            (id === i ? "selected" : "") +
            ">" +
            t +
            "</option>",
        )
        .join("") +
      '</select><button aria-label="Classe suivante" onclick="change((s.id+1)%14)">›</button></div>' +
      "<h3>" +
      roles[id][0] +
      '</h3><p class="fluff">' +
      roles[id][1] +
      '</p><small>Bonus et malus de classe</small><div class="stats classMods">' +
      mods
        .map(
          (v, i) =>
            "<div>" +
            names[i] +
            '<b class="' +
            (v > 0 ? "plus" : v < 0 ? "minus" : "") +
            '">' +
            sign(v) +
            "</b></div>",
        )
        .join("") +
      "</div>" +
      startingAbilities(id, port, b, c) +
      "<details><summary>Équipement et particularités de la classe</summary><p>" +
      story +
      "</p>" +
      "<details><summary>À quoi servent ces traits ?</summary>" +
      names
        .map((t, i) => "<p><b>" + t + "</b> · " + uses[i] + "</p>")
        .join("") +
      "</details>Points de vie (PV) : D" +
      h +
      " + Endurance · Arme : D" +
      w +
      " · Armure : D" +
      a +
      "</details>";
  }
  if (step === 1) {
    ready = !!r.hp;
    html =
      attributes(values, r, mods, bonus) +
      (ready
        ? health
        : '<button class="primary" onclick="throwTraits(' +
          h +
          ')">Lancer les dés</button>');
  }
  if (step === 2) {
    ready = !!W;
    html =
      "<p>Arme D" +
      w +
      " · Armure D" +
      a +
      " · " +
      (n ? n + "D" + d + " × 10" : "10") +
      " pièces d’argent." +
      (id === 5
        ? " Les armes à distance sont interdites. Elles sont relancées automatiquement."
        : "") +
      "</p>";
    if (!ready) html += action("equipment()", "Déterminer mon équipement");
    else
      html +=
        '<article class="loot"><div>Arme ' +
        dice(w, r.weapon, "weapon") +
        "</div><div>Armure " +
        dice(a, r.armor, "armor") +
        "</div><div>Argent " +
        (n ? dice(d, r.gold, "gold") + " × 10" : "10 PA") +
        (extra ? " + " + extra : "") +
        "</div></article>" +
        (W === 8
          ? choose("mace", [weapons[8], "Fléau D6"], "Arme au choix")
          : W === 10
            ? choose("spear", [weapons[10], "Lance D8"], "Arme au choix")
            : "") +
        kit +
        shop(cash);
  }
  if (step === 3) {
    ready = !id || !!o;
    html = !id
      ? "<p>Le Sans-classe n’a ni origine ni pouvoir.</p>"
      : "<p>Le premier D6 détermine votre origine, le second votre pouvoir. Les bonus permanents sont déjà inclus dans vos scores.</p>" +
        (o
          ? history +
            Object.entries({
              extra:
                O === "7-2" ? 20 : O === "7-6" ? 10 : O === "12-4" ? 100 : 20,
              vase: 100,
              spec: 3,
              zombies: 4,
              count: 3,
            })
              .map(([k, d]) =>
                r[k] &&
                !(k === "count" && O === "12-3" && s.mount !== "Suivants")
                  ? "<div>" +
                    {
                      extra: "Argent supplémentaire",
                      vase: "Valeur du vase",
                      spec: "Spécialité",
                      zombies: "Zombies",
                      count: "Nombre de suivants",
                    }[k] +
                    dice(d, r[k], k) +
                    "</div>"
                  : "",
              )
              .join("") +
            controls +
            stats +
            (extra
              ? "<p>Votre origine vous rapporte " +
                extra +
                " pièces d’argent. Revenez à l’étape Équipement pour les dépenser.</p>"
              : "")
          : action("roll('origin',6);roll('power',6)", "Lancer les deux D6"));
  }
  if (step === 4) {
    ready = !port || !!r.omen;
    html =
      (ready
        ? magic
        : "<p>Présages D" +
          port +
          (id === 9 ? " + Présence" : "") +
          counts
            .map((n, i) =>
              n
                ? " · " +
                  n +
                  " " +
                  (i ? "malédiction" : "bénédiction") +
                  (n > 1 ? "s" : "")
                : "",
            )
            .join("") +
          "</p>") +
      (counts.some(Boolean)
        ? "<p>Choisissez des prières distinctes dans les listes ou utilisez le tirage facultatif au D10.</p>" +
          counts
            .map((num, j) =>
              Array.from(
                { length: num },
                (_, i) =>
                  "<label>" +
                  ["Bénédiction", "Malédiction"][j] +
                  " " +
                  (i + 1) +
                  '<select onchange="(s.rolls.prayer' +
                  j +
                  "??=[] )[" +
                  i +
                  "]=+this.value;s.randomPrayer && delete s.randomPrayer['" +
                  j +
                  "-" +
                  i +
                  '\'];render()"><option value="0">Choisir…</option>' +
                  prayers[j]
                    .map(
                      (t, k) =>
                        '<option value="' +
                        (k + 1) +
                        '" ' +
                        (r["prayer" + j]?.[i] === k + 1 ? "selected" : "") +
                        ">" +
                        t +
                        "</option>",
                    )
                    .join("") +
                  "</select></label>",
              ).join(""),
            )
            .join("")
        : "");
    ready = ready && prayersComplete(s);
    if (!ready)
      html += action(
        "divine(" + port + ")",
        r.omen
          ? "Compléter les prières au hasard"
          : "Déterminer les présages" +
              (counts.some(Boolean) ? " et compléter les prières" : ""),
      );
  }

  if (step === 5) {
    openSheet({
      title,
      story,
      history,
      magic,
      hp,
      values,
      omen,
      weapon,
      cash,
      O,
      detail,
      counts,
    });
    return;
  }
  document.body.classList.remove("playing");
  $("#art").src =
    (step === 0 || step === 5 ? "hero" + id : "scene" + id + "-" + step) +
    ".webp";
  $("#art").alt = title + " · " + titles[step];
  $("#recap").textContent =
    title +
    (r.hp ? "  ·  " + hp + " PV" : "") +
    (W ? "  ·  " + cash + " pièces" : "");
  $("nav").innerHTML = titles
    .map(
      (t, i) =>
        '<button title="' +
        t +
        '" aria-label="' +
        t +
        '" ' +
        (i > step ? "disabled" : 'class="done"') +
        ' onclick="go(' +
        i +
        ')">0' +
        (i + 1) +
        "</button>",
    )
    .join("");
  $("#view").innerHTML =
    '<div class="tag">Étape 0' +
    (step + 1) +
    " / 06" +
    "</div>" +
    (step === 5 ? "" : "<h2>" + titles[step] + "</h2>") +
    html;

  $("footer").innerHTML =
    (step
      ? '<button onclick="go(' + (step - 1) + ')">← Retour</button>'
      : "<span></span>") +
    ('<button class="primary" ' +
      (ready ? "" : "disabled") +
      ' onclick="go(' +
      (step + 1) +
      ')">' +
      [
        "Choisir cette classe",
        "Équipement",
        "Origine et pouvoir",
        "Présages",
        "Ouvrir ma fiche",
      ][step] +
      " →</button>");
  save();
  animateThrows(newThrows);
  newThrows.clear();
}

function equipment() {
  const [, , , , w, a, [n, d]] = classes[s.id];
  const list = roll("weapon", w);
  while (s.id === 5 && [7, 9].includes(list.at(-1))) list.push(die(w));
  roll("armor", a);
  if (n) roll("gold", d, n);
}
function buy(i, v) {
  s.bag[i] = (s.bag[i] || 0) + v;
  refreshShop(i);
}
function divine(d) {
  const counts = prayerCounts(s);
  roll("omen", d);
  counts.forEach((n, j) => {
    if (!n) return;
    const list = (s.rolls["prayer" + j] ??= []);
    for (let i = 0; i < n; i++)
      if (!list[i] || list.indexOf(list[i]) !== i) {
        let x;
        do {
          x = die(10);
        } while (list.includes(x));
        list[i] = x;
        newThrows.add("prayer" + j + "-" + i);
        (s.randomPrayer ??= {})[j + "-" + i] = x;
      }
  });
}
