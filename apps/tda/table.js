// Le panneau garde le client UDR et son abonnement actifs pendant le jeu.
let tablePort = null,
  room = null,
  connectionTimer,
  rolling = false,
  requestId = 0;
const waiting = new Map();
function portraitSrc(hero) {
  return hero.portrait || "hero" + hero.id + ".webp";
}
function validPortrait(src) {
  return (
    typeof src === "string" &&
    src.length < 600000 &&
    /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(src)
  );
}
async function setPortrait(file) {
  const hero = s;
  if (file === undefined) return;
  try {
    if (file) {
      if (
        !["image/jpeg", "image/webp", "image/png"].includes(file.type) ||
        file.size > 8 * 1024 * 1024
      )
        throw Error("Choisissez une image JPG, PNG ou WebP de 8 Mo maximum.");
      const bmp = await createImageBitmap(file);
      const canvas = document.createElement("canvas"),
        ratio = Math.min(1, 512 / Math.max(bmp.width, bmp.height));
      canvas.width = Math.max(1, Math.round(bmp.width * ratio));
      canvas.height = Math.max(1, Math.round(bmp.height * ratio));
      canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
      bmp.close();
      const url = canvas.toDataURL("image/webp", 0.84);
      if (!validPortrait(url))
        throw Error(
          "Impossible de préparer ce portrait. Essayez une autre image.",
        );
      if (hero !== s || !slot) return;
      s.portrait = url;
    } else delete s.portrait;
    syncProfile(true);
    drawSheet();
  } catch (e) {
    alert(e.message);
  }
}
function syncProfile(includeImage = false) {
  if (!tablePort) return;
  const msg = { type: "profile", name: s.name.trim() || classes[s.id][0] };
  if (includeImage)
    msg.picture = s.portrait
      ? new Blob(
          [
            Uint8Array.from(atob(s.portrait.split(",")[1]), (c) =>
              c.charCodeAt(0),
            ),
          ],
          { type: "image/webp" },
        )
      : null;
  tablePort.postMessage(msg);
}
function tableStatus(text) {
  const roomState = $("#roomState");
  roomState.textContent = room ? text : "VOUS N’ÊTES PAS CONNECTÉE À UNE TABLE UNIVERSAL DICE ROLLER";
  if (!room) {
    const invitation = document.createElement("span");
    invitation.className = "tableInvitation";
    invitation.textContent = "CLIQUEZ ICI POUR VOUS CONNECTER";
    roomState.append(invitation);
  }
  roomState.title = room ? "Ouvrir la table" : "Créer ou rejoindre une table";
  $("#roomState").classList.toggle("joined", !!room);
  $("#tableExit").hidden = !tablePort;
  $("#panelState").textContent = text;
}
function resetTable() {
  tableRows = [];
  clearTimeout(connectionTimer);
  for (const p of waiting.values())
    p.reject(
      Error("Connexion interrompue. Vérifiez l’historique avant de relancer."),
    );
  waiting.clear();
  tablePort?.close();
  tablePort = null;
  room = null;
  $("#tableFrame")?.remove();
  $("#tableDock").hidden = true;
  tableStatus("Créer ou rejoindre une table");
  refreshRollPage();
}
function panel(open) {
  const dock = $("#tableDock");
  if (open && !tablePort) {
    const frame = document.createElement("iframe");
    frame.id = "tableFrame";
    frame.title = "Universal Dice Roller";
    frame.src = "../universal-dice/index.html#tda";
    const link = new MessageChannel();
    tablePort = link.port1;
    tablePort.onmessage = ({ data }) => {
      if (data.type === "history") {
        if (room && room.channel === data.channel) {
          tableRows = data.rows;
          refreshRollPage();
        }
        return;
      }
      if (data.type === "status") {
        clearTimeout(connectionTimer);
        room = data.status === "connected" ? data : null;
        tableRows = [];
        refreshRollPage();
        const labels = {
          ready: "Choisissez une table",
          connecting: "Connexion à la table…",
          left: "Aucune table active",
          offline: "Temps réel interrompu",
          failed: "Connexion impossible · vérifiez votre réseau",
        };
        tableStatus(
          room
            ? "Table · " + data.room
            : labels[data.status] || "Connexion en cours…",
        );
        return;
      }
      const p = waiting.get(data.id);
      if (!p) return;
      waiting.delete(data.id);
      if (data.error) p.reject(Error(data.error));
      else p.resolve(data.values);
    };
    frame.onload = () => {
      if (!frame.isConnected) return;
      frame.contentWindow.postMessage(
        "tda-connect",
        location.protocol === "file:" ? "*" : location.origin,
        [link.port2],
      );
    };
    dock.append(frame);
    syncProfile(true);
    tableStatus("Chargement du lanceur…");
    connectionTimer = setTimeout(
      () =>
        tableStatus(
          "Lanceur indisponible · déconnectez-vous puis réessayez",
        ),
      15000,
    );
  }
  dock.hidden = !open && !room;
  dock.classList.toggle("folded", !open);
  tablePort?.postMessage({ type: "panel", open });
  if (!open && !room) resetTable();
}
function sheetRoll(label, groups) {
  const rolls = groups.map(([count, sides, modifier = 0]) => ({
    count,
    sides,
    modifier,
  }));
  if (!tablePort) {
    const values = rolls.flatMap((g) =>
      Array.from({ length: g.count }, () => die(g.sides)),
    );
    const mod = rolls.reduce((n, g) => n + g.modifier, 0);
    const log = (s.game.solo ??= []);
    log.unshift({
      who: s.name || base.title,
      label,
      config:
        rolls.map((g) => g.count + "D" + g.sides).join(" + ") +
        (mod ? " " + sign(mod) : ""),
      faces: values.join(" · "),
      date: new Date().toISOString(),
      total: String(sum(values) + mod),
    });
    log.length = Math.min(50, log.length);
    save();
    refreshRollPage();
    return Promise.resolve(values);
  }
  if (!room) throw Error("Rejoignez une table ou déconnectez-vous.");
  const id = ++requestId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      waiting.delete(id);
      reject(
        Error(
          "Délai dépassé. Vérifiez l’historique de la table avant de relancer.",
        ),
      );
    }, 30000);
    waiting.set(id, {
      resolve: (values) => {
        clearTimeout(timer);
        const sides = rolls.flatMap((g) => Array(g.count).fill(g.sides));
        if (
          !Array.isArray(values) ||
          values.length !== sides.length ||
          !values.every(
            (x, i) => Number.isInteger(x) && x >= 1 && x <= sides[i],
          )
        )
          reject(Error("Résultat de dés invalide."));
        else resolve(values);
      },
      reject: (e) => {
        clearTimeout(timer);
        reject(e);
      },
    });
    tablePort.postMessage({
      type: "roll",
      id,
      channel: room.channel,
      label,
      groups: rolls,
    });
  });
}
async function runThrow(fn, ...args) {
  if (rolling) return;
  rolling = true;
  const page = $("main");
  page.inert = true;
  $("header").inert = true;
  $("#tableControls").inert = true;
  $("#rolling").hidden = false;
  try {
    await fn(...args);
  } catch (e) {
    alert("Jet interrompu. " + e.message);
  } finally {
    rolling = false;
    page.inert = false;
    $("header").inert = false;
    $("#tableControls").inert = false;
    $("#rolling").hidden = true;
  }
}
async function freeRoll() {
  const f = $("#quickRoll");
  const count = Number(f.elements.count.value),
    d = Number(f.elements.sides.value),
    mod = Number(f.elements.mod.value);
  const label = f.elements.label.value.trim() || "Jet libre";
  const values = await sheetRoll(label, [[count, d, mod]]);
  $("#quickResult").innerHTML =
    "<b>" +
    esc(label) +
    "</b> " +
    dice(d, values, "quick") +
    " " +
    sign(mod) +
    " = <b>" +
    (sum(values) + mod) +
    "</b>";
  animateThrows(new Set(["quick"]));
}
