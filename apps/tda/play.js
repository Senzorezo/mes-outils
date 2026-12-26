const uses = [
  "Esquiver les attaques, garder l’équilibre, nager et fuir. Elle sert aussi à déterminer quand vous agissez en combat.",
  "Repérer un danger, convaincre, tirer à distance et réciter les prières.",
  "Frapper au corps à corps, soulever une charge, briser un obstacle ou saisir un adversaire.",
  "Résister au poison, au froid, à la chaleur et aux chutes. Elle entre dans le calcul de vos points de vie.",
];
function face(d, x) {
  const outline = {
    2: "M30 3a27 27 0 1 1 0 54a27 27 0 1 1 0-54",
    3: "M30 3 57 51H3Z",
    4: "M30 3 57 53H3Z",
    8: "M30 2 56 18 56 42 30 58 4 42 4 18Z",
    10: "M30 2 57 25 48 45 30 58 12 45 3 25Z",
    12: "M30 2 48 8 58 26 54 44 38 57 22 57 6 44 2 26 12 8Z",
    20: "M30 2 56 16 56 44 30 58 4 44 4 16Z",
  };
  const facets = {
    4: "M3 53 16 42 30 3 44 42 57 53M16 42H44",
    8: "M4 18H56L30 58ZM4 42 30 2 56 42",
    10: "M3 25 15 37 30 2 45 37 57 25M15 37 30 58 45 37",
    12: "M30 2V12L49 26 41 46H19L11 26 30 12M11 26H2M49 26H58M19 46 22 57M41 46 38 57",
    20: "M4 16 30 11 56 16 46 41 56 44 30 52 4 44 14 41 4 16M30 2V11L14 41H46L30 11M30 52V58",
  };
  const points = [
    [14, 14],
    [46, 14],
    [14, 30],
    [30, 30],
    [46, 30],
    [14, 46],
    [46, 46],
  ];
  const shape =
    d === 6
      ? '<rect x="4" y="4" width="52" height="52" rx="10"/>' +
        [
          [],
          [3],
          [0, 6],
          [0, 3, 6],
          [0, 1, 5, 6],
          [0, 1, 3, 5, 6],
          [0, 1, 2, 4, 5, 6],
        ][x]
          .map(
            (i) =>
              '<circle cx="' +
              points[i][0] +
              '" cy="' +
              points[i][1] +
              '" r="4.6" fill="#34170e" stroke="none"/>',
          )
          .join("")
      : '<path d="' +
        (outline[d] || outline[20]) +
        '"/><path d="' +
        (facets[d] || "") +
        '" fill="none" stroke="#ad733c" stroke-width="1.5"/><text x="30" y="' +
        ([3, 4].includes(d) ? 40 : 37) +
        '" text-anchor="middle" fill="#291409" stroke="#f4d6a0" stroke-width="3" paint-order="stroke" font-size="' +
        (x > 99 ? 14 : x > 9 ? 19 : 23) +
        '" font-weight="800">' +
        x +
        "</text>";
  return (
    '<svg class="die" viewBox="0 0 60 60" fill="url(#bone)" stroke="#ffedc5" role="img" aria-label="D' +
    d +
    " : " +
    x +
    '"><title>D' +
    d +
    " · " +
    x +
    "</title>" +
    shape +
    "</svg>"
  );
}
function dice(d, list, key) {
  return (
    '<span class="dice" data-roll="' +
    key +
    '" data-sides="' +
    d +
    '">' +
    list.map((x) => face(d, x)).join("") +
    "</span>"
  );
}
function attributes(values, r, mods, bonus) {
  const guide = names
    .map(
      (name, i) =>
        '<article class="trait"><div><h3>' +
        name +
        "</h3><p>" +
        uses[i] +
        "</p></div></article>",
    )
    .join("");
  const explanation =
    "<p>Pour un test, lancez un D20 et ajoutez le score du trait. Vous réussissez si le résultat atteint ou dépasse la difficulté.</p>";
  if (!r.hp)
    return (
      "<p>Vous allez lancer trois dés à six faces par trait, puis un dé pour vos points de vie.</p>" +
      guide +
      explanation
    );
  const rows = names
    .map((name, i) => {
      const list = r["stat" + i],
        total = sum(list),
        [low, high, base] = band(total);
      return (
        '<tr><th scope="row">' +
        name +
        "</th><td>" +
        dice(6, list, "stat" + i) +
        "</td><td>" +
        total +
        "</td><td>" +
        low +
        " à " +
        high +
        "</td><td>" +
        sign(base) +
        "</td><td>" +
        sign(mods[i]) +
        "</td>" +
        (bonus.some(Boolean) ? "<td>" + sign(bonus[i]) + "</td>" : "") +
        "<td><b>" +
        sign(values[i]) +
        "</b></td></tr>"
      );
    })
    .join("");
  return (
    '<p>Le total des trois dés détermine le score de base. Par exemple, 12 se situe entre 9 et 12, ce qui donne 0. Avec un bonus de classe de +1, le score final est donc +1.</p><table class="results"><caption>Base + classe' +
    (bonus.some(Boolean) ? " + origine et pouvoir" : "") +
    " = score final</caption><thead><tr><th>Trait</th><th>Dés</th><th>Total</th><th>Tranche</th><th>Base</th><th>Classe</th>" +
    (bonus.some(Boolean) ? "<th>Autres</th>" : "") +
    "<th>Score</th></tr></thead><tbody>" +
    rows +
    "</tbody></table><details><summary>Comment utiliser mes traits ?</summary>" +
    explanation +
    guide +
    "</details>"
  );
}
function throwTraits(h) {
  if (s.rolls.hp) return;
  for (let i = 0; i < 4; i++) roll("stat" + i, 6, 3);
  roll("hp", h);
  render();
}
function animateThrows(keys) {
  if (!keys.size) return;
  const cubes = [
    ...document.querySelectorAll(
      "#view .dice, #quickResult .dice, #foundResult .dice",
    ),
  ].filter(
    (el) => keys.has(el.dataset.roll) && !el.closest("details:not([open])"),
  );
  if (!cubes.length) return;
  const anchor = $(".results") || $(".loot") || cubes[0];
  if (
    anchor.getBoundingClientRect().top < 0 ||
    cubes.at(-1).getBoundingClientRect().bottom > innerHeight
  )
    anchor.scrollIntoView({
      block: anchor.matches(".results") ? "center" : "start",
    });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  function reveal(el, delay) {
    el?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 240,
      delay,
      fill: "backwards",
    });
  }
  const start = performance.now();
  const items = cubes.map((el, i) => {
    const stop = 650 + Math.min(i, 6) * 145;
    const key = el.dataset.roll;
    el.closest("tr")
      ?.querySelectorAll("td:not(:first-of-type)")
      .forEach((td) => reveal(td, stop));
    if (key === "hp") reveal($(".health h3"), stop);
    if (key === "omen") reveal($(".omens h3"), stop);
    if (key === "origin" || key === "power" || key.startsWith("prayer"))
      reveal(el.nextElementSibling, stop);
    if (i === cubes.length - 1 && s.step === 2) reveal($(".kit"), stop);
    el.querySelectorAll("svg").forEach((svg, j) =>
      svg.animate(
        [
          { transform: "translate(-12px,-12px) rotate(-250deg) scale(.6)" },
          {
            transform: "translate(2px,2px) rotate(25deg) scale(1.05)",
            offset: 0.75,
          },
          { transform: "translateY(-5px) rotate(-8deg)", offset: 0.89 },
          { transform: "rotate(0deg)" },
        ],
        { duration: stop, delay: 35 * j, easing: "ease-out" },
      ),
    );
    return { el, stop, original: el.innerHTML, d: Number(el.dataset.sides) };
  });
  let last = -1;
  function frame(now) {
    if (!anchor.isConnected) return;
    const t = now - start;
    if (Math.floor(t / 85) !== last) {
      last = Math.floor(t / 85);
      for (const item of items) {
        if (item.done) continue;
        if (t >= item.stop) {
          item.el.innerHTML = item.original;
          item.done = true;
          continue;
        }
        for (const svg of item.el.querySelectorAll("svg")) {
          const temp = document.createElement("span");
          temp.innerHTML = face(
            item.d,
            1 +
              ((last + Number(svg.getAttribute("aria-label").split(":")[1])) %
                item.d),
          );
          svg.innerHTML = temp.firstChild.innerHTML;
        }
      }
    }
    if (items.some((item) => !item.done)) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
const rest =
  "Si vous avez de l’eau et de la nourriture, vous récupérez D4 PV après 2 h de repos ou tous vos PV après 8 h.";
const info = [
  "Transporter vos provisions et votre matériel.",
  "Stocker un liquide ou des provisions.",
  "Se couvrir pendant les haltes.",
  "Boisson à partager ou à échanger.",
  "Gêner le passage de poursuivants.",
  "Éclairer un espace proche.",
  "Marquer un passage pour retrouver votre chemin.",
  "Ranger vos biens. Serrure vendue séparément.",
  "Changer de tenue à peu de frais.",
  "Se fondre dans la haute société.",
  "Jouer ou parier.",
  "Pêcher avec une ligne.",
  "Transporter une petite quantité de liquide.",
  "Allumer un feu avec de l’amadou.",
  "Accrocher une corde à un rebord.",
  "Planter des clous et effectuer des réparations.",
  "Tracer une carte ou rédiger un message.",
  "Éclairage portatif. Huile nécessaire.",
  "Verrouiller une porte ou un coffre.",
  "Tenter de crocheter une serrure.",
  "Observer au détour d’un angle.",
  "Creuser ou dégager un passage.",
  "Nourriture pour une journée. " + rest,
  "Environ 7,6 m pour grimper ou attacher une charge.",
  "Sceller un message.",
  "Observer des détails à distance.",
  "Abriter le campement.",
  "Éclairer le chemin. La lumière peut trahir votre présence.",
  "Transporter de l’eau. " + rest,
  "Entretenir le tranchant des lames.",
];
// Les 30 premiers indices sont ceux des sauvegardes d’origine.
for (const [name, price, damage] of [
  ["Gourdin", 5, 4],
  ["Couteau", 8, 4],
  ["Hachette", 8, 4],
  ["Épée courte", 25, 6],
  ["Marteau de guerre", 25, 6],
  ["Arc et 12 flèches", 25, 6],
  ["Masse", 30, 6],
  ["Fléau", 30, 6],
  ["Arbalète et 10 carreaux", 40, 8],
  ["Épée longue", 50, 8],
  ["Lance", 50, 8],
  ["Hache de bataille", 55, 8],
  ["Espadon", 100, 10],
]) {
  const ranged = /^Ar/.test(name);
  goods.push([name, price]);
  info.push(
    "D" +
      damage +
      " dégâts · " +
      (ranged
        ? "Pour tirer, utilisez votre Présence."
        : "Au corps à corps, utilisez votre Force.") +
      (damage === 10
        ? " Cette arme se manie à deux mains, sans bouclier ni seconde arme."
        : ""),
  );
}
for (const [name, min, max, effect] of [
  ["Armure légère", 15, 30, "Réduit les dégâts reçus de D2."],
  [
    "Armure intermédiaire",
    50,
    80,
    "Réduit les dégâts reçus de D4. La difficulté des tests d’Agilité augmente de 2, sauf pour se défendre.",
  ],
  [
    "Armure lourde",
    150,
    200,
    "Réduit les dégâts reçus de D6. La difficulté des tests d’Agilité augmente de 4, sauf pour se défendre.",
  ],
  [
    "Bouclier",
    15,
    30,
    "Le bouclier réduit les dégâts reçus de 1. Vous pouvez le briser pour annuler tous les dégâts d’une attaque. Incompatible avec l’espadon.",
  ],
]) {
  goods.push([name, min, max]);
  info.push(effect);
}
let category = 0;
function cost(i) {
  return Number(s.prices?.[i] ?? goods[i][1]);
}
function shop(cash) {
  const limits = [0, 30, 43, 47];
  let rows = "";
  for (let i = limits[category]; i < limits[category + 1]; i++) {
    const [name, min, max] = goods[i],
      qty = s.bag[i] || 0;
    if (s.id === 5 && [35, 38].includes(i)) continue;
    const price = max
      ? "<label>Prix convenu (" +
        min +
        "–" +
        max +
        ' PA) <select aria-label="Prix ' +
        name +
        '" ' +
        (qty ? "disabled" : "") +
        ' onchange="setPrice(' +
        i +
        ',+this.value)">' +
        Array.from(
          { length: max - min + 1 },
          (_, j) =>
            "<option " +
            (cost(i) === min + j ? "selected" : "") +
            ">" +
            (min + j) +
            "</option>",
        ).join("") +
        "</select></label>"
      : min + " PA";
    rows +=
      '<div class="product" id="item' +
      i +
      '"><div><b>' +
      name +
      "</b><p>" +
      info[i] +
      "</p><span>" +
      price +
      '</span></div><div class="quantity"><button aria-label="Retirer ' +
      name +
      '" ' +
      (!qty ? "disabled" : "") +
      ' onclick="buy(' +
      i +
      ',-1)">−</button>' +
      qty +
      '<button aria-label="Ajouter ' +
      name +
      '" ' +
      (cash < cost(i) ? "disabled" : "") +
      ' onclick="buy(' +
      i +
      ',1)">+</button></div></div>';
  }
  return (
    '<details id="shop"><summary>Achats facultatifs · ' +
    cash +
    ' pièces d’argent</summary><div class="bar"><div>' +
    ["Voyage", "Armes", "Protection"]
      .map(
        (t, j) =>
          '<button aria-pressed="' +
          (category === j) +
          '" onclick="switchShop(' +
          j +
          ')">' +
          t +
          "</button>",
      )
      .join("") +
    "</div><b>" +
    cash +
    " PA</b></div><p>" +
    [
      "Ces objets ont un usage pratique sans bonus chiffré automatique.",
      "Pour toucher, lancez un D20 et ajoutez le score du trait indiqué. En cas de réussite, lancez le dé de dégâts.",
      "Choisissez le prix convenu avec le meneur avant l’achat. Seule la protection portée s’applique.",
    ][category] +
    "</p>" +
    rows +
    "</details>"
  );
}
function switchShop(j) {
  category = j;
  render();
  $("#shop").open = true;
  $("#shop").scrollIntoView();
}
function setPrice(i, v) {
  (s.prices ??= {})[i] = v;
  refreshShop(i);
}
function refreshShop(i) {
  const y = $("#item" + i)?.getBoundingClientRect().top;
  render();
  $("#shop").open = true;
  if (y !== undefined)
    scrollBy(0, $("#item" + i).getBoundingClientRect().top - y);
}
