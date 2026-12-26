// Profils des suivants (p. 102), puis compagnons particuliers des classes.
const companionTypes = [
  ["Archer", 3, "D6", ""],
  ["Cultiste", 2, "D4", ""],
  ["Piquier", 4, "D6", "Armure légère · −D2 dégâts"],
  ["Survivant", 1, "D2", ""],
  ["Cannibale", 3, "D3", ""],
  ["Voleur", 2, "D3", ""],
  ["Suivant du quartier", 5, "Dague D4", ""],
  ["Assistant", 4, "Couteau D4", "Sans armure"],
  ["Garde du corps", 6, "Épée longue D8", ""],
  ["Créature assemblée", 10, "Poings D6", "Difficulté de défense réduite de 2"],
  ["Zombie", 2, "Griffes ou morsure D2", "Sans armure · Peste, Endurance 12"],
  ["Fantôme", 2, "Griffes D2", "Invoqué par le Croisé"],
  ["Paysan", 4, "Couteau D4", "Recruté par l’Inquisiteur"],
  ["Écuyer", "", "", "Profil à préciser avec le meneur"],
  ["Apprenti", "", "", "Profil à préciser avec le meneur"],
  ["Berger", "", "", ""],
  ["Fantassin", "", "", ""],
  ["Érudit", "", "", ""],
  ["Chirurgien ou apothicaire", "", "", ""],
  ["Vaurien", "", "", ""],
];
const wages = {
  0: 15,
  1: 2,
  2: 10,
  5: 15,
  12: 0,
  15: 10,
  16: 10,
  17: 30,
  18: 35,
  19: 5,
};
function initialCompanions(b) {
  const result = [],
    r = s.rolls;
  function add(index, count = 1) {
    addAllies(result, index, count);
  }

  const group = b.O === "1-5" || b.O === "9-6";
  if (group || b.O === "8-5" || (b.O === "12-3" && s.mount === "Suivants")) {
    const count = b.O === "9-6" ? 1 : r.count[0];
    for (let i = 0; i < count; i++) {
      const index = r["type" + i][0] - 1;
      add(index, group ? r["size" + i][0] + Number([2, 5].includes(index)) : 1);
    }
  }
  if (b.O === "2-3") add(6, 2);
  if (b.O === "7-5") add(7);
  if (b.O === "9-4") add(8);
  if (b.O === "12-6") add(10, sum(r.zombies));
  if (s.id === 7 && r.power?.[0] === 4) add(9);
  return result;
}
function validCompanion(x) {
  return (
    x &&
    (x.pay == null || (Number.isSafeInteger(x.pay) && x.pay >= 0)) &&
    (x.owner === undefined || ["MJ", "Joueur"].includes(x.owner)) &&
    ["name", "role", "attack", "notes"].every(
      (k) => typeof x[k] === "string",
    ) &&
    Number.isSafeInteger(x.max) &&
    x.max > 0 &&
    Number.isSafeInteger(x.hp) &&
    x.hp <= x.max
  );
}
function companions(g) {
  return (
    '<section class="companions"><div class="row"><h3>Suivants · ' +
    g.party.length +
    '</h3><button onclick="editCompanion(-1)">+ Ajouter</button>' +
    (g.party.length
      ? '<button onclick="removeCompanions()">Retirer…</button>'
      : "") +
    "</div>" +
    partyActions(g) +
    '<div class="partyGrid">' +
    g.party
      .map(
        (x, i) =>
          '<article class="ally"><div class="row"><b>' +
          esc(x.name) +
          '</b><button onclick="editCompanion(' +
          i +
          ')" aria-label="Modifier ' +
          esc(x.name) +
          '">Modifier</button></div>' +
          (x.name !== x.role && x.role
            ? "<small>" + esc(x.role) + "</small>"
            : "") +
          "<p>" +
          allyAttackButton(x, i) +
          "</p>" +
          '<div class="counter"><button aria-label="Retirer un PV" onclick="allyHp(' +
          i +
          ',-1)">−</button><b id="ally' +
          i +
          '">' +
          x.hp +
          " / " +
          x.max +
          ' PV</b><button aria-label="Ajouter un PV" onclick="allyHp(' +
          i +
          ',1)">+</button></div>' +
          "<small>" +
          (x.owner || "Joueur") +
          (x.pay != null ? " · " + x.pay + " PA/mois" : "") +
          "</small>" +
          (x.notes
            ? "<details><summary>Notes</summary><p>" +
              esc(x.notes) +
              "</p></details>"
            : "") +
          "</article>",
      )
      .join("") +
    "</div></section>"
  );
}
function allyHp(i, delta) {
  const x = s.game.party[i];
  x.hp = clamp(x.hp + delta, -9999, x.max);
  $("#ally" + i).textContent = x.hp + " / " + x.max + " PV";
  save();
}
function editCompanion(i) {
  const d = $("#allyDialog"),
    x = s.game.party[i];
  $("#allyTitle").textContent = x
    ? "Modifier le suivant"
    : "Ajouter des suivants";
  $("#allyBatch").hidden = !!x;
  const count = $("#allyCount");
  count.value = 1;
  count.oninput = () => {
    d.querySelector('[value="apply"]').textContent = x
      ? "Enregistrer"
      : count.validity.valid
        ? "Ajouter " +
          count.value +
          (count.valueAsNumber > 1 ? " suivants" : " suivant")
        : "Ajouter";
  };
  count.oninput();
  $("#allyPreset").innerHTML =
    '<option value="">Profil libre</option>' +
    companionTypes
      .map(
        ([name], j) =>
          '<option value="' +
          j +
          '" ' +
          ([13, 14].includes(j) && !canTrain(s.game) ? "disabled" : "") +
          ">" +
          name +
          (j === 12
            ? " · 0 à 5 PA/mois"
            : wages[j]
              ? " · " + wages[j] + " PA/mois"
              : "") +
          (j === 1 ? " · culte requis" : "") +
          "</option>",
      )
      .join("");
  $("#allyPreset").onchange = (e) => {
    if (e.target.value === "") return;
    const [role, max, attack, notes] = companionTypes[e.target.value];
    $("#allyRole").value = role;
    $("#allyPay").value = wages[e.target.value] ?? "";
    if (
      !$("#allyName").value ||
      companionTypes.some((t) => t[0] === $("#allyName").value)
    )
      $("#allyName").value = role;
    $("#allyMax").value = $("#allyCurrent").value = max;
    $("#allyAttack").value = attack;
    $("#allyNotes").value = notes;
  };
  $("#allyOwner").value = x?.owner || "Joueur";
  $("#allyPay").value = x?.pay ?? "";
  $("#allyName").value = x?.name || "";
  $("#allyRole").value = x?.role || "";
  $("#allyMax").value = x?.max ?? "";
  $("#allyCurrent").value = x?.hp ?? "";
  $("#allyAttack").value = x?.attack || "";
  $("#allyNotes").value = x?.notes || "";
  $("#dismiss").hidden = !x;
  d.returnValue = "";
  d.showModal();
  d.onclose = () => {
    if (d.returnValue === "remove" && x) {
      if (!confirm("Retirer " + x.name + " de vos suivants ?")) return;
      s.game.party.splice(i, 1);
    } else if (d.returnValue === "apply") {
      const max = Number($("#allyMax").value);
      const entry = {
        owner: $("#allyOwner").value,
        pay: $("#allyPay").value === "" ? null : Number($("#allyPay").value),
        name: $("#allyName").value.trim(),
        role: $("#allyRole").value.trim(),
        max,
        hp: Math.min(
          max,
          $("#allyCurrent").value === ""
            ? max
            : Number($("#allyCurrent").value),
        ),
        attack: $("#allyAttack").value.trim(),
        notes: $("#allyNotes").value.trim(),
      };
      if (x) s.game.party[i] = entry;
      else {
        const batch = [];
        const names = new Set(s.game.party.map((a) => a.name));
        let n = 1;
        for (let k = 0; k < count.valueAsNumber; k++) {
          let name = entry.name;
          if (count.valueAsNumber > 1 || names.has(name)) {
            do {
              name = entry.name + " " + n++;
            } while (names.has(name));
          }
          names.add(name);
          batch.push({ ...entry, name });
        }
        s.game.party.unshift(...batch);
      }
    } else return;
    drawSheet();
  };
}

function addAllies(result, index, count) {
  const [role, max, attack, notes] = companionTypes[index];
  for (let j = 0; j < count; j++) {
    let n = 1;
    while (
      result.some(
        (x) => x.name === role + " " + n || (n === 1 && x.name === role),
      )
    )
      n++;
    result.push({
      role,
      name: role + (count > 1 || n > 1 ? " " + n : ""),
      max,
      hp: max,
      attack,
      notes,
    });
  }
}
function canTrain(g) {
  return (
    g.values.filter((_, i) =>
      g.log.some((entry) => entry.after[i] > entry.old[i]),
    ).length >= 2
  );
}
function partyPower() {
  if (s.rolls.power?.[0] !== 2) return "";
  if (s.id === 1) return "Invoquer un fantôme · 1 fois par jour";
  if (s.id === 8) return "Enrôler D2 paysans · 1 fois par semaine";
  return "";
}
function payroll(g) {
  return g.party.reduce((n, x) => n + (x.pay || 0), 0);
}
function payParty() {
  const g = s.game,
    n = payroll(g);
  if (n > g.cash) return alert("Votre bourse ne contient pas assez de pièces.");
  if (
    n &&
    confirm("Verser " + n + " pièces d’argent pour un mois de solde ?")
  ) {
    g.cash -= n;
    drawSheet();
  }
}
function partyActions(g) {
  const power = partyPower(),
    cost = payroll(g);
  return (
    (power
      ? "<p>" +
        power +
        (s.id === 8 ? " · Vous devez aussi tuer des zombies." : "") +
        "</p>" +
        (g.callUsed
          ? '<button onclick="s.game.callUsed=false;drawSheet()">Rendre le pouvoir disponible</button>'
          : '<button onclick="runThrow(callParty)">Utiliser le pouvoir</button>')
      : "") +
    (cost
      ? '<p><button onclick="payParty()">Payer les soldes · ' +
        cost +
        " PA pour un mois</button></p>"
      : "") +
    "<details><summary>Recrutement et entretien</summary><p>Le joueur ou le MJ contrôle chaque suivant. Prévoyez nourriture et solde. Dans « + Ajouter », choisissez un profil et convenez du salaire. Seules les soldes renseignées sont déduites lors du paiement.</p><p>" +
    (canTrain(g)
      ? "Vous pouvez prendre un écuyer ou un apprenti."
      : "Améliorez deux traits différents pour prendre un écuyer ou un apprenti.") +
    '</p><button onclick="runThrow(recruitGroup)">Tirer un groupe · D6</button><p>Avec l’accord du MJ, ajoutez tout le groupe selon la table des suivants (p. 102).</p></details><div id="partyResult" aria-live="polite"></div>'
  );
}
function partyResult(html) {
  drawSheet();
  $("#partyResult").innerHTML = html;
  animateThrows(new Set(["party"]));
}
async function callParty() {
  const g = s.game;
  if (!partyPower() || g.callUsed) return;
  const n =
    s.id === 1 ? 1 : (await sheetRoll("Conscription · paysans", [[1, 2]]))[0];
  addAllies(g.party, s.id === 1 ? 11 : 12, n);
  g.callUsed = true;
  partyResult(
    s.id === 1
      ? "Fantôme invoqué"
      : dice(2, [n], "party") +
          " · " +
          n +
          (n === 1 ? " paysan enrôlé" : " paysans enrôlés"),
  );
}
async function recruitGroup() {
  const [type] = await sheetRoll("Suivants · type du groupe", [[1, 6]]);
  const j = type - 1,
    d = [6, 10, 3, 20, 6, 4][j],
    bonus = Number(j === 2 || j === 5);
  const [v] = await sheetRoll(
    "Suivants · effectif (" + companionTypes[j][0] + ")",
    [[1, d, bonus]],
  );
  addAllies(s.game.party, j, v + bonus);
  partyResult(
    "Type " +
      dice(6, [type], "party") +
      " · Effectif " +
      dice(d, [v], "party") +
      (bonus ? " + 1" : "") +
      " · " +
      (v + bonus) +
      " × " +
      companionTypes[j][0],
  );
}
function allyAttackButton(x, i) {
  const match = x.attack.match(/(?:^|\s)(?:1)?d(2|3|4|6|8|10|12|20)$/i);
  if (!match) return esc(x.attack || "Attaque à préciser");
  return (
    '<button onclick="runThrow(allyDamage,' +
    i +
    "," +
    match[1] +
    ')">Dégâts · ' +
    esc(x.attack) +
    '</button><span id="damage' +
    i +
    '"></span>'
  );
}
async function allyDamage(i, d) {
  const v = await sheetRoll(s.game.party[i].name + " · dégâts", [[1, d]]);
  $("#damage" + i).innerHTML = dice(d, v, "party");
  animateThrows(new Set(["party"]));
}

function removeCompanions() {
  const d = $("#removeParty"),
    all = $("#allParty"),
    list = $("#partyChoices"),
    submit = $("#removeSelected");
  const g = s.game;
  list.innerHTML = g.party
    .map(
      (x) =>
        '<label><input type="checkbox"><span>' +
        esc(x.name) +
        "<small>" +
        esc(x.role) +
        " · " +
        x.hp +
        " / " +
        x.max +
        " PV</small></span></label>",
    )
    .join("");
  const boxes = Array.from(list.querySelectorAll("input"));
  function update() {
    const n = boxes.filter((b) => b.checked).length;
    all.checked = n === boxes.length;
    all.indeterminate = n > 0 && !all.checked;
    submit.disabled = !n;
    submit.textContent = n
      ? "Retirer " + n + (n > 1 ? " suivants" : " suivant")
      : "Retirer";
  }
  all.onchange = () => {
    boxes.forEach((b) => (b.checked = all.checked));
    update();
  };
  list.onchange = update;
  update();
  d.returnValue = "";
  d.onclose = () => {
    if (d.returnValue !== "remove") return;
    g.party = g.party.filter((_, i) => !boxes[i].checked);
    drawSheet();
  };
  d.showModal();
}
