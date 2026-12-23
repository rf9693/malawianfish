(function () {
  "use strict";
  var FISH = window.FISH, SWIM = FISH.filter(function (f) { return f.art; }), KEY = "malawianfish-letter";
  var $ = function (id) { return document.getElementById(id); };
  var list = [];                       // [{id, name, qty}]
  try { list = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { list = []; }
  if (!Array.isArray(list)) list = [];
  // рыба, убранная из каталога, не должна остаться в сохранённом списке
  list = list.filter(function (x) { return x && x.name && (x.own || byId(x.id)); });

  function byId(id) { return FISH.find(function (f) { return f.id === id; }); }
  function inList(id) { return list.find(function (x) { return x.id === id; }); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function plural(n, a, b, c) {
    var d = n % 10, h = n % 100;
    return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c;
  }
  function icon(d) { return '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="' + d + '"/></svg>'; }

  /* цены: [[размер, рублей], …], даже если цифра одна */
  function sizes(f) {
    if (!f.prices) return el("p", "ask", "Цена по запросу");
    var d = el("dl", "sizes");
    f.prices.forEach(function (p) { var x = el("div"); x.append(el("dt", "", p[0].replace(/ см/, "\u00a0см")), el("dd", "", p[1] + "\u00a0руб.")); d.append(x); });
    return d;
  }

  /* кнопка «в список» есть в карточке и в прайсе, состояние у них общее */
  function addButton(f, cls) {
    var b = el("button", cls); b.type = "button"; b.dataset.add = f.id;
    b.addEventListener("click", function () { toggle(f.id, f.name); });
    return b;
  }

  /* аквариум: стая или одна рыба */
  var stage = $("stage"), card = $("card"), now = null, shop = false;
  function show(id, quiet) {
    var was = now, f = byId(id), w = f && (f.water || window.GROUPS[f.group].water); now = f ? f.id : null;
    stage.classList.toggle("one", !!f);
    $("hello").hidden = !!f; $("pilot").hidden = card.hidden = !f; $("credit").hidden = !f || !f.art; stage.classList.toggle("noart", !!f && !f.art);
    stage.style.setProperty("--on", f ? w[2] : ""); stage.style.setProperty("--deep", f ? (w[2] === "#ffffff" ? w[1] : "#ffffff") : "");
    stage.style.backgroundColor = f ? w[1] : "";
    document.querySelector("meta[name=theme-color]").content = f ? w[0] : "#0f6b82";
    if (f) {
      stage.style.setProperty("--pic", f.art ? 'url("img/tank/' + f.art + '.webp")' : "none");
      var lead = el("div", f.photo ? "lead" : "lead plain"), ph = f.photo && el("img");
      if (ph) { ph.src = "img/" + f.photo; ph.alt = f.alt; ph.width = ph.height = 96; lead.append(ph); }
      lead.append(el("p", "", f.text)); if (!f.art) lead.append(el("p", "about", "Снимка этой рыбы пока нет."));
      var care = el("dl", "care");
      [["Содержание", f.keep], ["Совместимость", f.mates], ["Размножение", f.breed], ["Кормление", f.feed]].forEach(function (c) {
        if (!c[1]) return;
        var d = el("div"); d.append(el("dt", "", c[0]), el("dd", "", c[1].replace(/ (см|л|°C)(?=[ .,:]|$)/g, "\u00a0$1").replace(/(\d)–(\d)/g, "$1\u2060–\u2060$2"))); care.append(d);
      });
      var buy = el("div", "buy"), cost = el("div", "cost");
      cost.append(sizes(f)); if (f.asof) cost.append(el("small", "", "Цена за " + f.asof));
      buy.append(cost, addButton(f, "btn"));
      card.replaceChildren(el("h2", "", f.name), el("p", "latin", f.latin), lead, care, el("p", "about", "Цифры по уходу из справочников. Под ваш аквариум Сергей их уточнит."), buy);
      var cr = f.credit || {};
      $("credit").replaceChildren(cr.url ? Object.assign(el("a", "", cr.text), { href: cr.url, target: "_blank", rel: "noopener" }) : cr.text || "Рыба вырезана из снимка Сергея");
    }
    document.querySelectorAll("#strip button").forEach(function (b) {
      var on = b.dataset.id === now; b.setAttribute("aria-current", on);
      if (on) $("strip").scrollTo({ left: b.offsetLeft - ($("strip").clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
    });
    marks(); window.Tank.focus(now, w);
    $("back").textContent = shop ? "К прайсу" : "Вся стая";
    if (f) $("num").textContent = f.art ? SWIM.indexOf(f) + 1 + " из " + SWIM.length : "";
    if (!quiet) {
      /* открытая рыба это отдельная запись в истории: «Назад» на телефоне закрывает карточку, а не сайт */
      var h = history.state || {};
      if (f && !was) {
        history.replaceState({ shoal: 1 }, ""); history.scrollRestoration = "manual";
        history.pushState({ fish: f.id, inside: 1 }, "", "#" + f.id); history.scrollRestoration = "auto";
      } else history.replaceState(f ? { fish: f.id, inside: h.inside } : null, "", f ? "#" + f.id : location.pathname + location.search);
      if (stage.getBoundingClientRect().top < -40 || stage.getBoundingClientRect().top > 40) stage.scrollIntoView({ behavior: shop ? "instant" : "auto" });
      if (f) card.focus({ preventScroll: true });
    }
  }
  /* плитка прайса разрастается в аквариум и сворачивается обратно; где браузер так не умеет, просто переход */
  var calm = matchMedia("(prefers-reduced-motion: reduce)");
  function morph(a, b, fn) {
    if (!document.startViewTransition || calm.matches) { fn(); return; }
    var clear = function () { stage.style.viewTransitionName = ""; document.querySelectorAll(".rows li").forEach(function (l) { l.style.viewTransitionName = ""; }); };
    clear(); a.style.viewTransitionName = "water";
    document.startViewTransition(function () { clear(); b.style.viewTransitionName = "water"; fn(); }).finished.then(clear, clear);
  }
  function tile(id) { return document.querySelector('.rows li[data-id="' + id + '"]'); }
  function dive(id) { shop = true; morph(tile(id), stage, function () { show(id); }); }
  function enter(id) { if (!now) shop = false; show(id); }
  function leave(quiet) {
    if (!now) return;
    if (!shop) { show(null, quiet); if (quiet) stage.scrollIntoView({ behavior: "instant" }); $("tour").focus({ preventScroll: true }); return; }
    var li = tile(now);
    morph(stage, li, function () {
      show(null, true); shop = false;
      if (!quiet) history.replaceState(null, "", location.pathname + location.search);
      if (!li.offsetParent) { $("find").value = ""; pick(""); }
      li.scrollIntoView({ behavior: "instant", block: "center" }); li.querySelector(".see").focus({ preventScroll: true });
    });
  }
  function near(d) {
    var a = byId(now).art ? SWIM : FISH, i = a.findIndex(function (f) { return f.id === now; });
    show(a[(i + d + a.length) % a.length].id);
  }
  SWIM.forEach(function (f) {
    var b = el("button"), im = el("img"); b.type = "button"; b.dataset.id = f.id;
    b.style.setProperty("--w", f.water[0]); b.style.setProperty("--t", f.water[2]);
    im.src = "img/tank/" + f.art + "-s.webp"; im.alt = ""; im.loading = "lazy";
    b.append(im, f.short); b.addEventListener("click", function () { enter(f.id); }); $("strip").append(b);
  });
  stage.addEventListener("fish", function (e) { enter(e.detail); });
  $("tour").addEventListener("click", function () { enter(SWIM[0].id); });
  $("feed").addEventListener("click", function () { window.Tank.feed(); });
  if (!window.Tank.ok) $("feed").hidden = true;
  $("back").addEventListener("click", function () { if (history.state && history.state.inside) history.back(); else leave(); });
  $("brand").addEventListener("click", function (e) { e.preventDefault(); shop = false; show(null); });
  addEventListener("popstate", function (e) {
    var s = e.state || {}, f = byId(s.fish || location.hash.slice(1));
    if (s.shoal) leave(true);
    else if (f && f.id !== now) { if (!now) shop = false; show(f.id, true); stage.scrollIntoView({ behavior: "instant" }); }
  });
  $("prev").addEventListener("click", function () { near(-1); $("prev").focus({ preventScroll: true }); });
  $("next").addEventListener("click", function () { near(1); $("next").focus({ preventScroll: true }); });
  $("turn").addEventListener("click", function () { if (window.Tank.turn) window.Tank.turn(Math.PI / 4); });
  stage.addEventListener("keydown", function (e) {
    if (!now) return;
    if (e.key === "ArrowLeft") near(-1); else if (e.key === "ArrowRight") near(1); else if (e.key === "Escape") $("back").click();
  });
  var sx = null, sy = 0;
  stage.addEventListener("touchstart", function (e) { sx = e.touches.length === 1 && !(window.Tank.held && window.Tank.held()) ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener("touchend", function (e) {
    if (sx === null || !now) return;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) near(dx < 0 ? 1 : -1);
  });

  var more = el("a", "", "Весь прайс: " + FISH.length + " " + plural(FISH.length, "вид", "вида", "видов")); more.href = "#price"; $("strip").append(more);

  /* прайс */
  var rows = [], chips = [];
  function chip(g, text, n) {
    var b = el("button", "", text + " "); b.type = "button"; b.append(el("span", "", n)); b.dataset.g = g;
    b.addEventListener("click", function () {
      $("find").value = ""; pick(g);
      if ($("groups").getBoundingClientRect().top < 0) $("groups").scrollIntoView({ behavior: "instant" });
    });
    chips.push(b); $("chips").append(b);
  }
  /* прежние написания: Сергей и покупатели так пишут, поиск должен их находить */
  var OLD = { gallireya: "галерея", "snow-white": "фруери", fryeri: "фруери", interruptus: "интеруптус", "redtop-ntumbi": "рэд", otter: "поинт", lithobates: "блек", whitetop: "вайтоп" };
  /* основные цвета рыбы на её изображении: новичок ищет «синюю», а не «протомеласа» */
  var HUES = [
    ["Синие", "#2f55d4", "red-flash otter phenochilus fryeri mbamba spilonotus boadzulu magunga mpanga ndonga trewavasae maingano"],
    ["Голубые", "#8fc1f2", "membe zebra-blue redtop-ntumbi socolofi pulpican whitetop nkhata chisumulae polit hongi"],
    ["Жёлтые", "#f7cf1d", "baenschi hajomaylandi ruarwe williamsi chailosi lion yellow hongi auratus-albino"],
    ["Оранжевые", "#f08a2c", "red-rubin aurika multicolor sprengerae trewavasae-ob kimpuma"],
    ["Красные", "#dc2222", "red-dragon red-red boadzulu"],
    ["Фиолетовые", "#7a49c9", "acei-luwala acei-itungi johannii kimpuma gallireya sprengerae"],
    ["Белые", "#ffffff", "snow-white snow-prince perlmutt polit nkhata"],
    ["Чёрные", "#14171f", "lithobates mdoka magunga neon-spot acei-ngara perileucos interruptus maingano chilumba crabro"],
    ["Полосатые", "repeating-linear-gradient(90deg,#14171f 0 4px,#cfe2ff 4px 8px)", "ruarwe crabro mpanga chailosi chilumba ndonga lion gallireya pulpican whitetop kimpuma chisumulae johannii auratus-albino maingano perileucos interruptus"]
  ];
  HUES.forEach(function (h) {
    var ids = h[2].split(" "), b = el("button"), dot = el("i"); b.type = "button"; dot.style.background = h[1];
    b.append(dot, h[0]); b.setAttribute("aria-pressed", false);
    b.addEventListener("click", function () {
      var on = b.getAttribute("aria-pressed") === "true"; $("find").value = ""; pick(""); if (on) return;
      b.setAttribute("aria-pressed", true); $("groups").classList.add("flat"); $("chips").querySelectorAll("[aria-pressed=true]").forEach(function (c) { c.setAttribute("aria-pressed", false); });
      rows.forEach(function (r) { r[0].hidden = ids.indexOf(r[0].dataset.id) < 0; });
      $("found").textContent = h[0] + ": " + ids.length + " " + plural(ids.length, "вид", "вида", "видов");
    });
    $("hues").append(b);
  });
  /* группа, цвет и поиск сменяют друг друга: иначе поиск внутри группы молча ничего не находит */
  function pick(g) {
    $("groups").classList.remove("flat"); $("hues").querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", false); });
    chips.forEach(function (b) {
      var on = b.dataset.g === g; b.setAttribute("aria-pressed", on);
      if (on) $("chips").scrollTo({ left: b.offsetLeft - ($("chips").clientWidth - b.offsetWidth) / 2 });
    });
    rows.forEach(function (r) { r[0].hidden = false; r[2].hidden = !!g && r[2].dataset.g !== g; });
    $("found").textContent = "";
  }
  chip("", "Все", FISH.length);
  Object.keys(window.GROUPS).forEach(function (g) {
    var own = FISH.filter(function (f) { return f.group === g; }); if (!own.length) return;
    var box = el("div", "group"), t = el("div"), ul = el("ul", "rows"), name = window.GROUPS[g].title.replace(/^Мбуна: /, "");
    box.dataset.g = g; chip(g, name[0].toUpperCase() + name.slice(1), own.length);
    t.append(el("h3", "", window.GROUPS[g].title), el("p", "", window.GROUPS[g].note));
    own.forEach(function (f) {
      var li = el("li", f.art ? "" : "bare"), im = el(f.art ? "img" : "span"), n = el("div"), see = el("button", "see", f.name), w = f.water || window.GROUPS[g].water;
      li.dataset.id = f.id; li.style.setProperty("--w", w[0]); li.style.setProperty("--v", w[1]); li.style.setProperty("--t", w[2]); li.style.setProperty("--d", w[2] === "#ffffff" ? w[1] : "#ffffff");
      if (f.art) { im.loading = "lazy"; im.src = "img/tank/m/" + f.art + ".webp"; im.alt = ""; im.onerror = function () { im.onerror = null; im.src = "img/tank/" + f.art + ".webp"; }; }
      see.type = "button"; see.addEventListener("click", function () { dive(f.id); });
      n.append(see, el("i", "", f.latin));
      var c = el("div", "cost"); c.append(sizes(f)); if (f.asof) c.append(el("i", "", "Цена за " + f.asof));
      rows.push([li, (f.name + " " + f.short + " " + f.latin + " " + (OLD[f.id] || "")).toLowerCase().replace(/ё/g, "е"), box]);
      li.append(im, n, c, addButton(f, "btn")); ul.append(li);
    });
    box.append(t, ul); $("groups").append(box);
  });

  pick("");
  $("find").addEventListener("input", function () {
    pick(""); $("groups").classList.toggle("flat", !!this.value.trim());
    var q = this.value.trim().toLowerCase().replace(/ё/g, "е").split(/\s+/), n = 0;
    rows.forEach(function (r) { var ok = q.every(function (w) { return r[1].indexOf(w) >= 0; }); r[0].hidden = !ok; n += ok; });
    document.querySelectorAll(".group").forEach(function (b) { b.hidden = !b.querySelector("li:not([hidden])"); });
    $("found").textContent = !this.value.trim() ? "" : n ? "Нашлось: " + n : "Такой рыбы в прайсе нет. Впишите её ниже, Сергей ответит.";
  });

  $("ownform").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("own").value.trim();
    if (!v) { $("own").value = ""; $("own").reportValidity(); return; }
    var id = "own:" + v.toLowerCase();
    if (!inList(id)) list.push({ id: id, name: v, qty: 1, own: true });
    $("own").value = ""; render();
  });

  /* соседи: подсказка по группам из каталога */
  function advice() {
    var f = list.map(function (x) { return byId(x.id); }).filter(Boolean), has = function (g) { return f.filter(function (x) { return x.group === g; }).length; }, t = [];
    if (f.some(function (x) { return window.GROUPS[x.group].mbuna; }) && (has("aulonocara") || has("hap"))) t.push("В списке драчливая мбуна и спокойные рыбы. Вместе их лучше не селить: напишите Сергею, если аквариум один.");
    if (has("aulonocara") > 1) t.push("Разные аулонокары скрещиваются. В одном аквариуме держите один вид.");
    return t.join(" ");
  }

  function toggle(id, name) {
    if (inList(id)) list = list.filter(function (x) { return x.id !== id; });
    else list.push({ id: id, name: name, qty: 1, size: (byId(id).prices || [[""]])[0][0] });
    render();
  }
  function thumb(x) {
    var f = byId(x.id), n = el(f && f.art ? "img" : "i");
    if (f && f.art) { n.src = "img/tank/" + f.art + "-s.webp"; n.alt = ""; }
    return n;
  }
  function message() {
    var t = "Здравствуйте, Сергей! ";
    t += list.length ? "Интересуют рыбы:\n" + list.map(function (x) { return "- " + x.name + ", " + (x.size ? x.size + ", " : "") + x.qty + " шт."; }).join("\n") + "\nПодскажите наличие и цены на сегодня." : "Хочу спросить про рыб.";
    var c = $("city").value.trim(), k = $("tank").value.trim();
    if (c) t += "\nГород: " + c;
    if (k) t += "\nАквариум: " + k;
    return t;
  }
  function links() {
    $("sms").href = "sms:+375447901645?&body=" + encodeURIComponent(message());
    $("manual").value = message();
  }

  function marks() {
    document.querySelectorAll("[data-add]").forEach(function (b) {
      var on = !!inList(b.dataset.add);
      b.setAttribute("aria-pressed", on); b.textContent = on ? "В списке" : "В список";
      b.setAttribute("aria-label", (on ? "В списке, убрать: " : "В список: ") + byId(b.dataset.add).name);
    });
  }
  /* сумма по выбранным размерам; виды без цены не угадываем */
  function total() {
    var sum = 0, ask = false;
    list.forEach(function (x) {
      var f = byId(x.id), p = f && f.prices && f.prices.find(function (q) { return q[0] === x.size; });
      if (p) sum += p[1] * x.qty; else ask = true;
    });
    $("total").hidden = !sum;
    $("total").replaceChildren("По прайсу ", el("b", "", sum + "\u00a0руб."), (ask ? " без рыб с ценой по запросу" : "") + ", цены и наличие Сергей подтвердит.");
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* приватный режим: список живёт до закрытия вкладки */ } }
  function render() {
    marks(); $("mix").textContent = advice();
    $("empty").hidden = list.length > 0;
    $("lines").replaceChildren.apply($("lines"), list.map(function (x) {
      var li = el("li"), q = el("div", "qty"), out = el("output", "", x.qty);
      var btn = function (label, d, fn, dis) {
        var b = el("button", "ic"); b.type = "button"; b.innerHTML = icon(d); b.disabled = !!dis;
        b.setAttribute("aria-label", label + ": " + x.name);
        b.dataset.k = label + x.id;
        b.addEventListener("click", function () {
          fn(); render();
          var again = Array.from(document.querySelectorAll(".ic")).find(function (n) { return n.dataset.k === b.dataset.k && !n.disabled; });
          (again || $("lines").querySelector(".ic:not(:disabled)") || $("ig")).focus({ preventScroll: true });
        });
        return b;
      };
      q.append(btn("Меньше", "M4 10h12", function () { x.qty--; }, x.qty <= 1), out,
        btn("Больше", "M4 10h12M10 4v12", function () { x.qty++; }, x.qty >= 99));
      var nm = el("span", "", x.name), f = byId(x.id);
      if (f && f.prices) {
        var sel = el("select"); sel.setAttribute("aria-label", "Размер: " + x.name);
        f.prices.forEach(function (p) { var o = el("option", "", p[0] + ", " + p[1] + " руб."); o.value = p[0]; sel.append(o); });
        if (!f.prices.some(function (p) { return p[0] === x.size; })) x.size = f.prices[0][0];
        sel.value = x.size; sel.addEventListener("change", function () { x.size = sel.value; save(); links(); total(); });
        nm.append(sel);
      }
      li.append(nm, q, btn("Убрать", "M5 5l10 10M15 5L5 15", function () {
        list = list.filter(function (y) { return y !== x; });
      }));
      return li;
    }));

    var n = list.length;
    $("bar").hidden = !n || orderSeen;
    $("minis").replaceChildren.apply($("minis"), list.slice(-3).map(thumb));
    $("count").textContent = n + " " + plural(n, "вид", "вида", "видов");
    $("status").textContent = ""; $("manual").hidden = true;
    save(); links(); total();
  }

  var orderSeen = false;
  new IntersectionObserver(function (e) {
    orderSeen = e[0].isIntersecting; $("bar").hidden = !list.length || orderSeen;
  }).observe($("order"));

  $("city").addEventListener("input", links);
  $("tank").addEventListener("input", links);
  /* Сначала копия, потом переход в этой же вкладке: так работает и встроенный браузер Instagram.
     Список сохранён, при возврате он на месте. */
  function copyOld(text) {
    var t = $("manual"), ok = false;
    t.hidden = false; t.value = text; t.focus({ preventScroll: true }); t.select();
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    if (ok) t.hidden = true;
    return ok;
  }
  $("ig").addEventListener("click", function (e) {
    e.preventDefault();
    var url = this.href, text = message();
    function done(ok) {
      $("status").textContent = ok ? "Текст скопирован. Вставьте его в сообщение Сергею."
        : "Скопировать не вышло. Скопируйте текст ниже и напишите @malawianfish в Instagram.";
      if (ok) setTimeout(function () { location.href = url; }, 700);
    }
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(copyOld(text)); });
    else done(copyOld(text));
  });
  /* плашка со списком не закрывает ленту видов */
  function lift() {
    var r = $("strip").getBoundingClientRect(), over = innerHeight - r.top;
    $("bar").style.setProperty("--up", (over > 0 && r.bottom > innerHeight - 74 ? over : 0) + "px");
  }
  addEventListener("scroll", lift, { passive: true }); addEventListener("resize", lift); new ResizeObserver(lift).observe(stage);
  render(); lift();
  var start = byId(decodeURIComponent(location.hash.slice(1))); if (start) show(start.id, true);
})();
