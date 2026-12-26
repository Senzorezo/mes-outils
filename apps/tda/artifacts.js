// Références du livre de base, p. 22, 54, 58–59, 86 et 109–111. Les effets conditionnels restent sous le contrôle du joueur.
const artifacts = [
  [
    "Livre de prières",
    "Grimoire",
    "Choisissez la table des bénédictions ou des malédictions, puis lancez D10 pour découvrir la prière.",
  ],
  [
    "Livre de malédictions",
    "Grimoire",
    "Ajoutez les malédictions contenues dans ce livre.",
  ],
  ["Main de gloire", "Relique", "Ouvre toutes les serrures."],
  [
    "Crâne du sultan en colère",
    "Relique",
    "Brille la nuit, dégage de la chaleur et murmure des secrets dans de nombreuses langues.",
  ],
  [
    "Cœur de saint Reichvald",
    "Relique",
    "Une nuit de veille auprès du cœur guérit la peste.",
  ],
  [
    "Sable de l’éternité",
    "Relique",
    "Dispersez une poignée de sable pour dissimuler vos traces.",
  ],
  [
    "Dents du dieu-loup",
    "Relique",
    "Si vous survivez à l’extraction de vos dents (D3) et les remplacez, gagnez +1 en Endurance et +1 en Présence. Pistage à l’odorat sur un test de Présence de difficulté 13.",
  ],
  [
    "Bois de l’épiphanie",
    "Relique",
    "Quand vous les portez, gagnez un présage par jour et +2 en Présence.",
  ],
  [
    "Langue du nouveau dieu",
    "Relique",
    "Lorsque vous la portez, convertissez des suivants à une nouvelle religion sur un test de Présence de difficulté 14.",
  ],
  [
    "Fer à cheval de l’Apocalypse",
    "Relique",
    "Une fois la monture ferrée, lancez D4. 1 : vitesse accrue. 2 : bruit attirant les morts-vivants. 3 : traînée de feu. 4 : les autres chevaux fuient.",
  ],
  [
    "Destin",
    "Arme",
    "Épée à deux mains, D12 dégâts. Les témoins d’une mise à mort doivent réussir un test de moral ou fuir pendant D3 heures.",
  ],
  [
    "Bouclier éternel",
    "Bouclier",
    "Réduit de D2 les dégâts reçus par le porteur et un allié.",
  ],
  [
    "Rat de Justinien",
    "Relique",
    "Nourrissez le rat pour bénéficier de son immunité à la peste.",
  ],
  [
    "Lance de Longin",
    "Arme",
    "D8 + 1 dégâts, difficulté 10 au lancer. La victime perd 1 PV par heure jusqu’à ce qu’elle trouve une potion de soins.",
  ],
  ["Potion de soins dorée", "Consommable", "Rend D6 PV (p. 54 et 86).", 6],
  ["Bandages propres", "Consommable", "Rendent D6 PV (p. 58).", 6],
  ["Potion de soins", "Consommable", "Rend D6 PV (p. 59 et 111).", 6],
  ["Potion de santé du Chirurgien", "Consommable", "Rend D2 PV (p. 22).", 2],
  [
    "Langue de l’apostat",
    "Consommable",
    "Cette teinture rend D3 PV (p. 111).",
    3,
  ],
  [
    "Infusion de pavot",
    "Consommable",
    "Rend D3 PV. Attention, deux doses sont mortelles (p. 111).",
    3,
  ],
];
function blocked(type, prayer = true) {
  if (type === "Parchemin" && s.id === 8)
    return "L’Inquisiteur refuse d’utiliser les parchemins.";
  if (prayer && s.id === 5)
    return "Le Berserker refuse d’utiliser les prières.";
  return "";
}
function validPowers(x) {
  return (
    x.powers === undefined ||
    (Array.isArray(x.powers) &&
      x.powers.every((p) => Number.isInteger(p) && p >= 0 && p < 20) &&
      new Set(x.powers).size === x.powers.length)
  );
}
const prayerText = (k) => prayers[Math.floor(k / 10)][k % 10];
const prayerType = (k) => (k < 10 ? "Bénédiction" : "Malédiction");
function powerList(x) {
  if (!x.powers?.length) return "";
  const warning = blocked(x.type);
  return (
    (warning ? '<p class="restriction">' + warning + "</p>" : "") +
    x.powers
      .map(
        (k) =>
          '<p class="sourceSpell"><small>' +
          prayerType(k) +
          "</small><br>" +
          esc(prayerText(k)) +
          "</p>",
      )
      .join("")
  );
}
function hasPrayers(g) {
  return (
    base.counts.some(Boolean) ||
    g.items.some((x) => x.qty && x.powers?.length && !blocked(x.type))
  );
}
function sourcePowers(g) {
  const sources = g.items
    .filter((x) => x.qty)
    .filter(
      (x) =>
        x.powers?.length ||
        x.customPower ||
        (["Grimoire", "Parchemin", "Relique"].includes(x.type) && x.effect),
    );
  if (!sources.length) return "";
  return (
    "<h3>Pouvoirs des objets</h3>" +
    sources
      .map(
        (x) =>
          "<article><small>" +
          x.type +
          "</small><h3>" +
          esc(x.name) +
          "</h3>" +
          (x.effect ? "<p>" + esc(x.effect) + "</p>" : "") +
          (x.customPower
            ? '<p class="sourceSpell">' + esc(x.customPower) + "</p>"
            : "") +
          (!x.powers?.length && blocked(x.type, false)
            ? '<p class="restriction">' + blocked(x.type, false) + "</p>"
            : "") +
          powerList(x) +
          "</article>",
      )
      .join("")
  );
}
function powerEditor(item) {
  $("#healDie").value = item.healDie ?? "";
  $("#artifactPreset").innerHTML =
    '<option value="">Objet libre</option>' +
    artifacts
      .map(([name], i) => '<option value="' + i + '">' + name + "</option>")
      .join("");
  $("#artifactPreset").onchange = (e) => {
    if (e.target.value === "") return;
    const [name, type, effect, healing] = artifacts[e.target.value];
    $("#healDie").value = healing ?? "";
    $("#itemName").value = name;
    $("#itemType").value = type;
    $("#itemEffect").value = effect;
    $("#gearDie").value = "";
    updateWarning();
  };
  $("#customPower").value = item.customPower || "";
  $("#powerChecks").innerHTML = prayers
    .map(
      (group, j) =>
        "<details><summary>" +
        ["Bénédictions", "Malédictions"][j] +
        "</summary>" +
        group
          .map((text, i) => {
            const k = i + j * 10;
            return (
              '<label class="spellChoice"><input type="checkbox" value="' +
              k +
              '" ' +
              (item.powers?.includes(k) ? "checked" : "") +
              "><span>" +
              esc(text) +
              "</span></label>"
            );
          })
          .join("") +
        "</details>",
    )
    .join("");
  $("#itemType").onchange = updateWarning;
  $("#powerChecks").onchange = updateWarning;
  $("#foundResult").innerHTML = "";
  updateWarning();
}
function chosenPowers() {
  return Array.from(
    document.querySelectorAll("#powerChecks input:checked"),
    (el) => +el.value,
  );
}
function updateWarning() {
  const type = $("#itemType").value;
  $("#healField").hidden = type !== "Consommable";
  $("#itemQty").min = type === "Consommable" ? 0 : 1;
  $("#gearDieField").hidden = !["Arme", "Armure"].includes(type);
  $("#gearDieLabel").textContent =
    type === "Arme" ? "Dé de dégâts" : "Dé de réduction des dégâts";
  const count = chosenPowers().length;
  $("#powerWarning").textContent = blocked($("#itemType").value, true);
  $("#spellCount").textContent = count
    ? count +
      " prière" +
      (count > 1 ? "s" : "") +
      " liée" +
      (count > 1 ? "s" : "")
    : "Aucune prière liée";
}
async function discover(j) {
  const d = $("#itemDialog");
  d.querySelector("form").inert = true;
  const prevent = (e) => e.preventDefault();
  d.addEventListener("cancel", prevent);
  $("#foundResult").textContent = "Lancer en cours…";
  try {
    const [value] = await sheetRoll("Grimoire · " + prayerType(j * 10), [
      [1, 10],
    ]);
    const k = j * 10 + value - 1;
    const box = $('#powerChecks input[value="' + k + '"]');
    const duplicate = box.checked;
    box.checked = true;
    updateWarning();
    $("#foundResult").innerHTML =
      dice(10, [value], "found") +
      " " +
      esc(prayerText(k).split(" · ")[0]) +
      (duplicate ? " · déjà liée" : "");
    animateThrows(new Set(["found"]));
  } catch (e) {
    $("#foundResult").textContent = e.message;
  } finally {
    d.querySelector("form").inert = false;
    d.removeEventListener("cancel", prevent);
  }
}
