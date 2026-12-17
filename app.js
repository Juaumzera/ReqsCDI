(function () {
  "use strict";
  /* Destino dos envios (Apps Script, igual ao resto da central). Vazio = só mostra o aviso e não envia. */
  var ENDPOINT = "https://script.google.com/macros/s/AKfycbxLieAk19kL3tLRQTIovQ07ofCcTVvgUB7fF4pJigFKnGp3CTzp6pYg5r-KrpCUo4WY/exec";
  var API = "https://www.habbo.com.br/api/public/users?name=";
  var IMG = "https://www.habbo.com.br/habbo-imaging/avatarimage";
  var PLACEHOLDER = "data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14' shape-rendering='crispEdges'><rect x='4' y='2' width='6' height='2' fill='#4a4d55'/><rect x='3' y='4' width='8' height='6' fill='#6f737c'/><rect x='5' y='5' width='1' height='2' fill='#23252a'/><rect x='8' y='5' width='1' height='2' fill='#23252a'/><rect x='4' y='10' width='6' height='2' fill='#4a4d55'/></svg>");
  var qs = function (s, r) { return (r || document).querySelector(s); };
  var qa = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var head = function (n) { return IMG + "?user=" + encodeURIComponent(n) + "&direction=2&head_direction=2&size=l&headonly=1"; };
  var key = function (n) { return String(n).toLowerCase(); };


  /* ---------- quem está logado: nick do fórum (a página /forum traz _userdata["username"]) ---------- */
  var NICK_TESTE = ""; /* provisório: usado fora do fórum; deixe "" para mostrar "Visitante" */
  function isGuest(n) { return !n || n === "Anonymous" || n === "Convidado"; }
  function forumUser() {
    function fromVar() { try { var u = window._userdata; if (u && Number(u.session_logged_in) === 1 && !isGuest(String(u.username || ""))) return String(u.username); } catch (e) {} return ""; }
    return fetch("/forum", { cache: "no-store", credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (t) { var m = /_userdata\x5b"username"\x5d\s*=\s*"([^"]+)"/.exec(t), n = m && m[1] ? m[1].trim() : ""; return isGuest(n) ? fromVar() : n; })
      .catch(fromVar);
  }
  (function () {
    var img = qs("#av-img"); img.src = PLACEHOLDER;
    img.addEventListener("error", function () { if (img.getAttribute("src") !== PLACEHOLDER) img.src = PLACEHOLDER; });
    forumUser().then(function (n) {
      n = n || NICK_TESTE; if (!n) return;
      img.src = IMG + "?user=" + encodeURIComponent(n) + "&direction=2&head_direction=3&gesture=sml&size=l"; img.alt = "Avatar de " + n;
      qs("#avatar").title = n; qs("#user-nick").textContent = n; qs("#av-dot").hidden = false;
    });
  })();

  /* ---------- toast ---------- */
  var tt;
  function toast(msg) { var t = qs("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 5200); }

  /* ---------- verificação de nicks (API pública do Habbo) ---------- */
  var cache = {};
  function verify(nick) {
    var k = key(nick);
    if (cache[k]) return cache[k];
    var ctl = window.AbortController ? new AbortController() : null, t = ctl && setTimeout(function () { ctl.abort(); }, 8000);
    return (cache[k] = fetch(API + encodeURIComponent(nick), { headers: { Accept: "application/json" }, signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (r.status === 404) return { state: "no", name: nick };
        if (!r.ok) throw new Error("http " + r.status);
        return r.json().then(function (j) { return j && j.name && key(j.name) === k ? { state: "ok", name: j.name } : { state: "no", name: nick }; });
      })
      .catch(function () { delete cache[k]; return { state: "unk", name: nick }; }) /* sem rede/CORS: não dá para confirmar */
      .then(function (r) { if (t) clearTimeout(t); return r; }));
  }
  var LABEL = { ok: "Existe", no: "Não encontrado", unk: "Não confirmado", load: "Verificando…" };

  /* ---------- campo de nomes: input + verificar + cards ---------- */
  function parse(v, max) {
    var seen = {}, out = [];
    String(v).split("/").forEach(function (s) { s = s.trim(); if (s && !seen[key(s)]) { seen[key(s)] = 1; out.push(s); } });
    return out.slice(0, max);
  }
  function Names(root, onChange) {
    var inp = qs("input", root), go = qs(".nf-go", root), box = qs(".mcards", root), max = +root.dataset.max || 12, self = this, seq = 0;
    self.root = root; self.max = max; self.list = []; self.busy = false;
    function render() {
      box.innerHTML = self.list.map(function (r, i) {
        var tip = r.state === "no" ? "Nick não encontrado no Habbo" : r.state === "unk" ? "Não foi possível confirmar este nick" : r.state === "load" ? "Verificando…" : "Nick verificado";
        return '<span class="chip ' + r.state + '" style="animation-delay:' + (i * 35) + 'ms" title="' + tip + '"><span class="cav"><img alt="" src="' + esc(head(r.name)) + '" width="26" height="26"></span><span class="mn">' + esc(r.name) + "</span>" +
          (r.state === "no" ? '<span class="cs">não encontrado</span>' : r.state === "load" ? '<span class="cs ld">verificando…</span>' : "") +
          '<button type="button" class="x" data-k="' + esc(key(r.nick)) + '" aria-label="Remover ' + esc(r.name) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></span>';
      }).join("");
      qa("img", box).forEach(function (im) { im.onerror = function () { im.onerror = null; im.src = PLACEHOLDER; }; });
    }
    function emit() { render(); onChange && onChange(self); }
    /* o que está digitado entra na lista e é verificado; slow = animação mínima de "verificando" */
    self.add = function (slow) {
      var names = parse(inp.value, max); root.classList.remove("bad");
      if (names.length) {
        inp.value = ""; var cur = max === 1 ? [] : self.list.slice();
        names.forEach(function (n) { if (cur.length < max && !cur.some(function (r) { return key(r.nick) === key(n); })) cur.push({ nick: n, name: n, state: "load" }); });
        self.list = cur;
      }
      self.list.forEach(function (r) { if (r.state === "load" && !r.p) r.p = verify(r.nick).then(function (v) { r.state = v.state; r.name = v.name; }); });
      var tasks = self.list.map(function (r) { return r.p; }).filter(Boolean), my = ++seq;
      if (slow && tasks.length) tasks.push(new Promise(function (ok) { setTimeout(ok, 750); }));
      self.busy = self.list.some(function (r) { return r.state === "load"; }); go.disabled = self.busy; go.classList.toggle("busy", self.busy); emit();
      return Promise.all(tasks).then(function () {
        if (my === seq) { self.busy = false; go.disabled = false; go.classList.remove("busy"); }
        emit(); return self.list;
      });
    };
    box.addEventListener("click", function (e) {
      var x = e.target.closest(".x"); if (!x) return;
      self.list = self.list.filter(function (r) { return key(r.nick) !== x.dataset.k; }); emit(); inp.focus();
    });
    self.take = function (pred) { var t = self.list.filter(pred); if (t.length) { self.list = self.list.filter(function (r) { return !pred(r); }); emit(); } return t; };
    self.reset = function () { inp.value = ""; seq++; self.list = []; self.busy = false; go.disabled = false; go.classList.remove("busy"); root.classList.remove("bad"); emit(); };
    self.fail = function (msg) { qs(".err", root).textContent = msg; root.classList.add("bad"); };
    go.addEventListener("click", function () { self.add(true); });
    inp.addEventListener("input", function () { root.classList.remove("bad"); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); self.add(true); } });
  }
  /* lote da promoção: o que sobrou digitado vira grupo; nick inexistente impede o envio */
  function stage(f) {
    return f.add(false).then(function (list) {
      var bad = list.filter(function (r) { return r.state === "no"; });
      if (bad.length) { f.fail("Nick não encontrado no Habbo: " + bad.map(function (r) { return r.nick; }).join(", ") + "."); return null; }
      return [];
    });
  }
  /* confere o campo: espera a verificação e devolve [nicks] ou null (marcando o erro) */
  function need(f) {
    return f.add(false).then(function (list) {
      if (!list.length) { f.fail(f.max === 1 ? "Informe o nick." : "Informe pelo menos um nick."); return null; }
      var bad = list.filter(function (r) { return r.state === "no"; });
      if (bad.length) { f.fail("Nick não encontrado no Habbo: " + bad.map(function (r) { return r.nick; }).join(", ") + "."); return null; }
      return list.map(function (r) { return r.name; });
    });
  }

  /* ---------- menu personalizado ---------- */
  var ICO = {
    entrada: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M19 8v6M16 11h6"/></svg>',
    saida: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10M15 8l4 4-4 4M19 12H9"/></svg>',
    expulsao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/></svg>',
    promocao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 20V5m0 0L4 9m4-4 4 4M16 4v15m0 0-4-4m4 4 4-4"/></svg>',
    advertencia: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 10v5M12 17.5v.01"/></svg>',
    licenca: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
    prolongamento: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    retorno: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
    transferencia: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14l-3-3M20 16H6l3 3"/></svg>',
    reintegracao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 11l2.2 2.2L22 9.5"/></svg>',
    migracao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8 7.5 9.5 4.3-1.5 7.5-4.9 7.5-9.5V6L12 3Z"/></svg>',
    atualizacao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.5-4M4 13a8 8 0 0 0 14.5 4"/><path d="M5.5 3v4h4M18.5 21v-4h-4"/></svg>'
  };
  var TYPES = [
    { id: "entrada", t: "Entrada", d: "Novos membros na companhia", pill: "Novos membros" },
    { id: "saida", t: "Saída", d: "Membros que estão saindo", pill: "Saída da companhia" },
    { id: "expulsao", t: "Expulsão", d: "Remoção de membros", pill: "Remoção" },
    { id: "promocao", t: "Promoção / rebaixamento", d: "Alteração de cargo", pill: "Alteração de cargo" },
    { id: "advertencia", t: "Advertências", d: "Advertir membros", pill: "Advertência" },
    { id: "licenca", t: "Licença / reserva", d: "Afastamento de 7 a 90 dias", pill: "Afastamento" },
    { id: "prolongamento", t: "Prolongamento de licença", d: "Estender uma licença em andamento", pill: "Licença" },
    { id: "retorno", t: "Retorno de licença", d: "Registrar o retorno do afastamento", pill: "Retorno" },
    { id: "transferencia", t: "Transferência de conta", d: "Trocar o nick da conta", pill: "Conta" },
    { id: "reintegracao", t: "Reintegração", d: "Reintegrar um ex-membro", pill: "Reintegração" },
    { id: "migracao", t: "Migração de corpo", d: "Corpo militar ou corpo executivo", pill: "Corpo" },
    { id: "atualizacao", t: "Atualização de listagem", d: "Nome e tag na listagem", pill: "Listagem" }
  ];
  var CHECK = '<svg class="ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  var btn = qs("#menu-btn"), list = qs("#menu-list"), cur = null, act = -1;
  list.innerHTML = TYPES.map(function (x, i) {
    return '<li class="rq-opt" role="option" id="opt-' + x.id + '" data-i="' + i + '" aria-selected="false"><span class="rq-ico" aria-hidden="true">' + ICO[x.id] + "</span><span><b>" + x.t + "</b><small>" + x.d + "</small></span>" + CHECK + "</li>";
  }).join("");
  var opts = qa(".rq-opt", list);
  function setAct(i) { act = i; opts.forEach(function (o, k) { o.classList.toggle("act", k === i); }); if (i > -1) { list.setAttribute("aria-activedescendant", opts[i].id); opts[i].scrollIntoView({ block: "nearest" }); } }
  function openM() { list.hidden = false; btn.setAttribute("aria-expanded", "true"); setAct(cur == null ? 0 : cur); list.focus({ preventScroll: true }); }
  function closeM(back) { list.hidden = true; btn.setAttribute("aria-expanded", "false"); if (back) btn.focus(); }
  function pick(i) {
    cur = i; var x = TYPES[i];
    opts.forEach(function (o, k) { o.setAttribute("aria-selected", k === i ? "true" : "false"); });
    qs("#menu-cur").textContent = x.t; qs("#menu-desc").textContent = x.d; qs("#menu-ico").innerHTML = ICO[x.id];
    qs("#form-t").textContent = x.t; qs("#form-pill").textContent = x.pill;
    qa(".rt-form").forEach(function (f) { f.hidden = f.dataset.type !== x.id; });
    var card = qs("#form-card"); if (card.hidden) card.hidden = false;
    closeM(true);
  }
  btn.addEventListener("click", function () { list.hidden ? openM() : closeM(true); });
  btn.addEventListener("keydown", function (e) { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); openM(); } });
  list.addEventListener("click", function (e) { var o = e.target.closest(".rq-opt"); if (o) pick(+o.dataset.i); });
  list.addEventListener("mousemove", function (e) { var o = e.target.closest(".rq-opt"); if (o && +o.dataset.i !== act) setAct(+o.dataset.i); });
  list.addEventListener("keydown", function (e) {
    var k = e.key;
    if (k === "ArrowDown") { e.preventDefault(); setAct((act + 1) % opts.length); }
    else if (k === "ArrowUp") { e.preventDefault(); setAct((act - 1 + opts.length) % opts.length); }
    else if (k === "Home") { e.preventDefault(); setAct(0); } else if (k === "End") { e.preventDefault(); setAct(opts.length - 1); }
    else if (k === "Enter" || k === " ") { e.preventDefault(); if (act > -1) pick(act); }
    else if (k === "Escape") { e.preventDefault(); closeM(true); } else if (k === "Tab") closeM(false);
  });
  document.addEventListener("pointerdown", function (e) { if (!list.hidden && !qs("#menu").contains(e.target)) closeM(false); });

  /* ---------- interruptor (on/off) ---------- */
  document.addEventListener("click", function (e) {
    var s = e.target.closest(".sw"); if (!s) return;
    setSw(s, s.getAttribute("aria-checked") !== "true");
  });
  function setSw(s, on) {
    s.setAttribute("aria-checked", on ? "true" : "false");
    var em = qs("em", s); if (em) em.textContent = on ? em.dataset.on : em.dataset.off;
    s.dispatchEvent(new CustomEvent("sw", { bubbles: true }));
  }

  /* ---------- barra de duração (licença) ---------- */
  function fmtDate(d) { var s = d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" }); return s.charAt(0).toUpperCase() + s.slice(1); }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function ret(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; } /* contando a partir de hoje */
  function rg(r) {
    var q = r.closest(".q"), n = +r.value;
    r.style.setProperty("--p", ((n - r.min) / (r.max - r.min) * 100) + "%");
    qs("[data-rgv]", q).textContent = n; qs("[data-rgr]", q).textContent = fmtDate(ret(n));
    var k = qs("[data-rgk]", q); if (k) k.textContent = n <= 30 ? "Licença" : "Reserva";
  }
  qa("input.rg").forEach(function (r) { r.addEventListener("input", function () { rg(r); }); rg(r); });

    var uid = 0, ADD = '<button class="nf-go" type="button" aria-label="Adicionar e verificar nick"><svg class="pl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><i class="spin" aria-hidden="true"></i></button>';

  /* ---------- formulários ---------- */
  var F = {}; /* campos de nick por formulário, na ordem da tela */
  var GROUPED = { promocao: 1, advertencia: 1 }; /* tipos em que cada "+" verificado cria um grupo */
  var TIPOS_ADV = ["Erro", "Advertência interna"];
  var KEYMAP = { who: "quemPermitiu", cur: "nomeAtual", "new": "novoNome" };
  function today() { return iso(new Date()); }
  qa(".rt-form").forEach(function (f) {
    var t = f.dataset.type, o = F[t] = { form: f, f: {}, order: [] };
    qa(".nf", f).filter(function (r) { return !r.closest(".sg"); }).forEach(function (r) {
      var k = r.dataset.q; o.f[k] = new Names(r, GROUPED[t] && k === "nomes" ? mkGroups(t) : null); o.order.push(k);
    });
  });

  /* promoção / rebaixamento: cada "+" verificado cria um grupo com os nomes daquele lote */
  var CARGOS = ["Assistente", "Intendente", "Superintendente", "Vice-líder", "Líder"];
  function cards(f, l, list) {
    var n = f + (gid + 1); // nome único por grupo; o valor vai num input oculto lido como os demais campos
    return '<div class="gf w"><label>' + l + '</label><input class="ctl" data-f="' + f + '" type="hidden"><div class="opts cg" role="radiogroup" aria-label="' + l + '">' +
      list.map(function (c) { return '<label class="opt"><input type="radio" name="' + n + '" value="' + c + '"><span>' + c + "</span></label>"; }).join("") + "</div></div>";
  }
  var gid = 0, TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/></svg>';
  var CHEV = '<svg class="grp-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  function boxOf(kind) { return qs("#f-" + kind + " .grps"); }
  function errOf(box) { return box.parentNode.querySelector(".grps-err"); }
  function gnames(box) { var s = {}; qa(".grp", box).forEach(function (g) { JSON.parse(g.dataset.nomes).forEach(function (n) { s[key(n)] = 1; }); }); return s; }
  function renumber(box) { qa(".grp", box).forEach(function (g, i) { qs(".grp-n", g).textContent = "Grupo " + (i + 1); }); }
  function sum(g) {
    var v = function (f) { var c = qs("[data-f=" + f + "]", g); return c ? c.value.trim() : ""; };
    var s = g.dataset.kind === "advertencia" ? v("tipo") : (v("atual") && v("novo") ? v("atual") + " → " + v("novo") : "");
    qs(".grp-sum", g).textContent = s;
  }
  function setOpen(g, v) { g.classList.toggle("open", v); qs(".grp-t", g).setAttribute("aria-expanded", v ? "true" : "false"); qs(".grp-b", g).inert = !v; }
  var XBTN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  function addGroup(nicks, kind) {
    var box = boxOf(kind), g = document.createElement("div"), id = "g" + (++gid); g.className = "grp"; g.dataset.nomes = JSON.stringify(nicks); g.dataset.kind = kind;
    var campos = kind === "advertencia"
      ? cards("tipo", "Tipo", TIPOS_ADV) +
        '<div class="gf w"><label>Motivo</label><textarea class="ctl" data-f="motivo" maxlength="400" rows="3" placeholder="Descreva o motivo"></textarea></div>' +
        nicks.map(function (n) { return '<div class="gf w"><label>Comprovação de ' + esc(n) + '</label><input class="ctl" data-f="prova" data-nick="' + esc(n) + '" type="text" maxlength="300" autocomplete="off" placeholder="Link ou descrição da comprovação"></div>'; }).join("")
      : cards("atual", "Cargo atual", CARGOS) + cards("novo", "Novo cargo", CARGOS) +
        '<div class="gf"><label>Data</label><input class="ctl" data-f="data" type="date" value="' + today() + '"></div>' +
        '<div class="gf w"><label>Motivo da alteração</label><textarea class="ctl" data-f="motivo" maxlength="400" rows="3" placeholder="Descreva o motivo"></textarea></div>';
    g.innerHTML = '<div class="grp-h"><button type="button" class="grp-t" aria-expanded="false" aria-controls="' + id + '" aria-labelledby="' + id + 'n"></button>' +
      '<div class="grp-row"><span class="grp-n" id="' + id + 'n"></span>' +
      '<span class="grp-chips">' + nicks.map(function (n) { return '<span class="chip mini" data-nick="' + esc(n) + '"><span class="cav"><img alt="" src="' + esc(head(n)) + '" width="22" height="22"></span><span class="mn">' + esc(n) + '</span><button type="button" class="x" aria-label="Remover ' + esc(n) + ' do grupo" title="Remover do grupo">' + XBTN + '</button></span>'; }).join("") + '</span><span class="grp-sum"></span>' + CHEV + '</div>' +
      '<button type="button" class="grp-del" aria-label="Excluir grupo" title="Excluir grupo">' + TRASH + '</button></div>' +
      '<div class="grp-b" id="' + id + '"><div class="grp-g">' + campos + '</div></div>';
    qa("img", g).forEach(function (im) { im.onerror = function () { im.onerror = null; im.src = PLACEHOLDER; }; });
    box.appendChild(g); renumber(box); setOpen(g, false);
    requestAnimationFrame(function () { requestAnimationFrame(function () { setOpen(g, true); }); });
    qs(".grp-t", g).addEventListener("click", function () { setOpen(g, !g.classList.contains("open")); });
    function apagar() {
      g.classList.add("out"); g.classList.remove("open");
      setTimeout(function () { g.remove(); renumber(box); errOf(box).classList.remove("on"); }, 320);
    }
    qs(".grp-del", g).addEventListener("click", apagar);
    /* X no nick: tira só aquele membro (e a comprovação dele); se era o último, o grupo some */
    qa(".chip .x", g).forEach(function (x) { x.addEventListener("click", function () {
      var chip = x.closest(".chip"), n = chip.dataset.nick, rest = JSON.parse(g.dataset.nomes).filter(function (m) { return key(m) !== key(n); });
      if (!rest.length) { apagar(); return; }
      g.dataset.nomes = JSON.stringify(rest); chip.remove();
      qa("[data-f=prova]", g).forEach(function (p) { if (key(p.dataset.nick) === key(n)) p.closest(".gf").remove(); });
      errOf(box).classList.remove("on");
    }); });
    qa(".cg input[type=radio]", g).forEach(function (r) { r.addEventListener("change", function () {
      var h = qs("[data-f=" + r.closest(".gf").querySelector("input[type=hidden]").dataset.f + "]", g); h.value = r.value; h.dispatchEvent(new Event("input"));
    }); });
    qa(".ctl", g).forEach(function (c) { c.addEventListener("input", function () { c.closest(".gf").classList.remove("bad"); sum(g); }); });
    errOf(box).classList.remove("on");
  }
  function mkGroups(kind) {
    return function (nm) {
      if (nm.busy) return;
      var ok = nm.take(function (r) { return r.state === "ok" || r.state === "unk"; });
      if (!ok.length) return;
      var have = gnames(boxOf(kind)), dup = [], nicks = [];
      ok.forEach(function (r) { if (have[key(r.name)]) dup.push(r.name); else { have[key(r.name)] = 1; nicks.push(r.name); } });
      if (dup.length) toast((dup.length > 1 ? "Já estão em outro grupo: " : "Já está em outro grupo: ") + dup.join(", ") + ".");
      if (nicks.length) addGroup(nicks, kind);
    };
  }

  /* campos extras de cada tipo: devolvem false se algo faltar */
  function flag(q, bad) { q.classList.toggle("bad", bad); return !bad; }
  /* lê e valida os grupos do formulário; marca o que faltar e abre o grupo */
  function grupos(f, p, kind) {
    var box = boxOf(kind), gs = qa(".grp", box), ok = gs.length > 0, same = false, er = errOf(box); p.grupos = []; p.nomes = []; er.classList.remove("on");
    gs.forEach(function (g) {
      var d = { nomes: JSON.parse(g.dataset.nomes) }; p.nomes = p.nomes.concat(d.nomes);
      if (kind === "advertencia") d.comprovacoes = {};
      qa("[data-f]", g).forEach(function (c) {
        var v = c.value.trim(), bad = !v;
        if (c.dataset.f === "prova") d.comprovacoes[c.dataset.nick] = v; else d[c.dataset.f] = v;
        c.closest(".gf").classList.toggle("bad", bad); if (bad) { ok = false; setOpen(g, true); }
      });
      if (kind === "promocao" && d.atual && d.atual === d.novo) { ok = false; setOpen(g, true); qs("[data-f=novo]", g).closest(".gf").classList.add("bad"); same = true; }
      p.grupos.push(d);
    });
    if (!ok) {
      er.textContent = same ? "O novo cargo precisa ser diferente do cargo atual."
        : !gs.length ? "Informe os nomes e clique em + para criar um grupo."
        : kind === "advertencia" ? "Preencha tipo, motivo e a comprovação de cada membro em todos os grupos."
        : "Preencha cargo atual, novo cargo, data e motivo de todos os grupos.";
      er.classList.add("on");
    }
    return ok;
  }
  function cargoMotivo(f, p) {
    var c = qs('input[name="cargo"]:checked', f), m = qs("textarea[name=motivo]", f); p.cargo = c ? c.value : ""; p.motivo = m.value.trim();
    var a = flag(qs('[data-q="cargo"]', f), !c), b = flag(qs('[data-q="motivo"]', f), !p.motivo); return a && b;
  }
  var EXTRA = {
    saida: function (f, p) { if (!cargoMotivo(f, p)) return false; var q = qs('[data-q="agree"]', f), c = qs("input", q); p.concordaTempos = c.checked; return flag(q, !c.checked); },
    expulsao: cargoMotivo,
    promocao: function (f, p) { return grupos(f, p, "promocao"); },
    advertencia: function (f, p) { return grupos(f, p, "advertencia"); },
    licenca: function (f, p) { var r = qs("input.rg", f), n = +r.value, d = ret(n); p.dias = n; p.modalidade = n <= 30 ? "Licença" : "Reserva"; p.inicio = today(); p.retornoPrevisto = iso(d); return true; },
    prolongamento: function (f, p) { var i = qs("#dias-pro"), n = Math.floor(+i.value), ok = n >= 1 && n <= 30; p.dias = n; return flag(i.closest(".q"), !ok); },
    reintegracao: function (f, p) { p.necessitaGraduacao = qs(".sw", f).getAttribute("aria-checked") === "true"; return true; },
    migracao: function (f, p) { var c = qs('input[name="corpo"]:checked', f); p.corpo = c ? c.value : ""; return flag(qs('[data-q="corpo"]', f), !c); },
    atualizacao: function (f, p) { var i = qs("#tag-in"); p.tag = i.value.trim(); return flag(i.closest(".q"), !p.tag); }
  };


  /* corpo das mensagens do fórum (BBCode): [b][color=#721112]Campo:[/color][/b] valor */
  function hdr(T) { return "[table style=\"border-collapse: separate; width: 25%; max-width: 100%; margin-left: auto; margin-right: auto; border-radius: 8px; border-spacing: 0px; overflow: hidden; background-image: url('https://2img.net/i.imgur.com/ZhhG31v.png'); background-position: calc(100% - 15px) center; background-size: 40px auto; background-repeat: no-repeat; box-shadow: rgba(0, 0, 0, 0.34) 0px 4px 14px 0px; border: 0 !important\" bgcolor=\"#991111\"]\n[tr style=\"border: 0px !important;\"][td style=\"text-align: center; border: 0 !important; padding: 12px 25px 12px 0 !important; line-height: 16px\"][font=Poppins][size=15][color=#FFFFFF][b]"+T+"[/b][/color][/size][/font][/td]\n[td style=\"border: 0 !important; padding: 0 !important\"][/td]\n[/tr][/table]"; }
  function br(d) { var m = /^(\d{4})-(\d{2})-(\d{2})(?![\s\S])/.exec(d); return m ? m[3] + "/" + m[2] + "/" + m[1] : d; }
  function san(v) { return String(v).replace(/\x5b/g, "(").replace(/\x5d/g, ")"); } /* sem BBCode digitado pelo usuário */
  function lin(c, v) { return "[b][color=#721112]" + c + ":[/color][/b] " + san(v); }
  function msg(T, linhas) { return { titulo: T, bbcode: hdr(T) + "\n\n" + linhas.map(function (l) { return lin(l[0], l[1]); }).join("\n") }; }
  function corpos(t, p) {
    var d = br(today()), n = (p.nomes || []).join(" / ");
    if (t === "entrada") return [msg("Entrada", [["Nickname(s)", n], ["Data", d]])];
    if (t === "saida") { var m = msg("Saída", [["Nickname(s)", n], ["Cargo", p.cargo], ["Motivo(s)", p.motivo], ["Permissão", p.quemPermitiu], ["Data", d]]); m.bbcode += "\n\n✓ Concordo com todos os termos relacionados à saída da companhia."; return [m]; }
    if (t === "expulsao") return [msg("Expulsão", [["Nickname(s)", n], ["Cargo", p.cargo], ["Motivo(s)", p.motivo], ["Permissão", p.quemPermitiu], ["Data", d]])];
    if (t === "promocao") return p.grupos.map(function (g) {
      var reb = CARGOS.indexOf(g.novo) < CARGOS.indexOf(g.atual);
      return msg(reb ? "Rebaixamento" : "Promoção", [["Nickname(s)", g.nomes.join(" / ")], ["Cargo atual", g.atual], ["Novo cargo", g.novo], ["Motivo(s)", g.motivo], ["Data", br(g.data)]]);
    });
    if (t === "advertencia") return p.grupos.map(function (g) {
      return msg("Advertência", [["Nickname(s)", g.nomes.join(" / ")], ["Tipo", g.tipo], ["Motivo(s)", g.motivo],
        ["Comprovação", g.nomes.map(function (k) { return k + ": " + g.comprovacoes[k]; }).join("\n")], ["Permissão", p.quemPermitiu], ["Data", d]]);
    });
    if (t === "licenca") return [msg(p.modalidade, [["Nickname", p.nome], ["Duração", p.dias + " dias"], ["Solicitada em", br(p.inicio)], ["Retorno em", br(p.retornoPrevisto)], ["Permissão", p.quemPermitiu]])];
    if (t === "prolongamento") return [msg("Prolongamento de licença", [["Nickname", p.nome], ["Prolongamento", p.dias + " dias"]])];
    if (t === "retorno") return [msg("Retorno de licença", [["Nickname", p.nome], ["Data", d]])];
    if (t === "transferencia") return [msg("Transferência de conta", [["Nick atual", p.nomeAtual], ["Novo nick", p.novoNome], ["Data", d]])];
    if (t === "reintegracao") return [msg("Reintegração", [["Nickname", p.nome], ["Necessita de graduação", p.necessitaGraduacao ? "Sim" : "Não"], ["Data", d]])];
    if (t === "migracao") return [msg("Migração", [["Nickname", p.nome], ["Corpo", p.corpo], ["Data", d]])];
    if (t === "atualizacao") return [{ titulo: "Atualização", bbcode: "[center][table style=\"border-collapse:separate;width:32%;border-radius:8px;border-spacing:0;overflow:hidden;background-image:url('https://2img.net/i.imgur.com/ZhhG31v.png');background-position:calc(100% - 12px) center;background-size:35px auto;background-repeat:no-repeat;border:0!important\" bgcolor=\"#991111\"][tr][td style=\"text-align:center;padding:12px 35px 12px 0;border:0!important\"][font=Poppins][size=15][color=#FFFFFF][b]Atualização realizada por "+san(p.tag)+"[/b][/color][/size][/font][/td][/tr][/table][table style=\"border-collapse:separate;width:21%;margin-top:0;border-radius:0 0 6px 6px;border-spacing:0;border:0!important\" bgcolor=\"#650B0B\"][tr][td style=\"text-align:center;padding:5px 0;border:0!important\"][font=Poppins][size=9][url=https://www.policiarcc.com/t39941-cdi-listagem-de-membros][color=#FFFFFF]↪︎ LISTAGEM DE MEMBROS[/color][/url][/size][/font][/td][/tr][/table][/center]" }];
    return [];
  }

  /* envio: planilha (Apps Script) e/ou postagem no tópico do fórum */
  var TOPICO = 38870, PLANILHA = { entrada: 1, promocao: 1, advertencia: 1, licenca: 1, prolongamento: 1, retorno: 1, reintegracao: 1 };
  var FLOOD_ESPERA = 17, FLOOD_TENTATIVAS = 3, ENTRE_MENSAGENS = 60;
  function sleep(s, tick) { return new Promise(function (ok) { var n = s; (function t() { if (tick) tick(n); if (n-- <= 0) return ok(); setTimeout(t, 1000); })(); }); }
  var noForum = /(^|\.)policiarcc\.com(?![\s\S])/i.test(location.hostname);
  function postar(bb) { /* responde "ok", "flood" ou lança erro; usa a sessão de quem está logado */
    var url = "/post?mode=reply&t=" + TOPICO + "&_t=" + Date.now();
    return fetch(url, { credentials: "same-origin" }).then(function (r) { return r.text(); }).then(function (h) {
      var doc = new DOMParser().parseFromString(h, "text/html"), ta = doc.querySelector("textarea[name=message]"), fm = ta && ta.closest("form");
      if (!fm) throw new Error("Não foi possível abrir o tópico para responder. Confira se você está logado.");
      var fd = new FormData();
      Array.prototype.forEach.call(fm.querySelectorAll("input[name]"), function (i) {
        if ((i.type === "checkbox" || i.type === "radio") && !i.checked) return;
        if (i.type === "submit" && i.name !== "post") return;
        fd.append(i.name, i.value);
      });
      fd.set("message", bb);
      return fetch(new URL(fm.getAttribute("action") || url, location.href).href, { method: "POST", body: fd, credentials: "same-origin" });
    }).then(function (r) { return r.text().then(function (t) { return { url: r.url, t: t }; }); }).then(function (r) {
      if (/flood|intervalo m[ií]nimo|aguarde/i.test(r.t) && !/\/t\d+/.test(r.url)) return "flood";
      if (/\/t\d+|viewtopic/.test(r.url) || /mensagem foi (publicada|enviada|postada)|resposta foi (publicada|enviada)/i.test(r.t)) return "ok";
      throw new Error("O fórum não confirmou a postagem.");
    });
  }
  function postarComRetry(bb) {
    var n = 0;
    return (function tenta() { return postar(bb).then(function (s) { if (s === "ok") return; if (++n >= FLOOD_TENTATIVAS) throw new Error("O fórum bloqueou por flood. Tente de novo em instantes."); return sleep(FLOOD_ESPERA).then(tenta); }); })();
  }
  /* posta as mensagens em ordem (60 s entre elas); st.i guarda o ponto de retomada se falhar no meio */
  function postarTodas(st, b) {
    if (!noForum) { console.info("[requerimento] fora do fórum, não postado:", st.msgs); toast("Fora do fórum: a mensagem não foi postada (só funciona hospedado no fórum)."); st.i = st.msgs.length; return Promise.resolve(true); }
    return (function prox() {
      if (st.i >= st.msgs.length) return Promise.resolve(true);
      var p = st.i > 0 ? sleep(ENTRE_MENSAGENS, function (n) { b.textContent = "Próxima mensagem em " + n + "s…"; }) : Promise.resolve();
      return p.then(function () { b.textContent = "Postando " + (st.i + 1) + "/" + st.msgs.length + "…"; return postarComRetry(st.msgs[st.i].bbcode); })
        .then(function () { st.i++; return prox(); });
    })().catch(function (e) { toast((st.sheetOk ? "Planilha atualizada, mas a postagem falhou: " : "Falha na postagem: ") + e.message.replace(/\.?(?![\s\S])/, ".") + " Clique em Enviar para tentar de novo só a postagem."); return false; });
  }
  function planilha(payload) {
    if (!ENDPOINT) { console.info("[requerimento]", payload); toast("O envio ainda não está conectado a uma planilha."); return Promise.resolve(false); }
    var body = JSON.parse(JSON.stringify(payload)); delete body.mensagens; // o script não precisa do texto do fórum
    // text/plain evita preflight; o Apps Script responde JSON {ok, dado|erro}
    return fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j.ok) return true; toast(j.erro || "Não foi possível enviar."); return false; })
      .catch(function () { toast("Não foi possível confirmar o envio. Confira a planilha antes de tentar de novo."); return false; });
  }
  var pend = {}; /* postagens que falharam depois da planilha já ter sido atualizada */
  function send(type, payload, form) {
    payload.tipo = type; payload.mensagens = corpos(type, payload); payload.intervaloSegundos = ENTRE_MENSAGENS; payload.enviadoEm = new Date().toISOString();
    var b = qs(".btn[type=submit]", form), st = pend[type], eu = qs("#av-dot").hidden ? "" : qs("#user-nick").textContent;
    if (PLANILHA[type] && !st) { if (!eu) { toast("Entre no fórum para enviar requerimentos."); return Promise.resolve(false); } payload.solicitante = eu; }
    b.disabled = true; b.textContent = "Enviando…";
    var etapa = st ? Promise.resolve(true) : (PLANILHA[type] ? planilha(payload) : Promise.resolve(true));
    return etapa.then(function (ok) {
      if (!ok) return false;
      if (!st) st = { msgs: payload.mensagens, i: 0, sheetOk: !!PLANILHA[type] };
      return postarTodas(st, b).then(function (done) {
        if (!done) { pend[type] = st; return false; }
        delete pend[type]; toast("Requerimento enviado."); return true;
      });
    }).then(function (ok) { b.disabled = false; b.textContent = "Enviar requerimento"; return ok; });
  }
  function reset(t) {
    var o = F[t], f = o.form;
    o.order.forEach(function (k) { o.f[k].reset(); });
    f.reset(); qa("input.rg", f).forEach(rg);
    qa(".sw", f).forEach(function (s) { if (!s.closest(".sg")) setSw(s, false); });
    qa(".q.bad", f).forEach(function (q) { q.classList.remove("bad"); });
    if (GROUPED[t]) { var bx = boxOf(t); bx.innerHTML = ""; errOf(bx).classList.remove("on"); }
  }
  qa(".rt-form").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var t = f.dataset.type, o = F[t];
      Promise.all(o.order.map(function (k) { return GROUPED[t] && k === "nomes" ? stage(o.f[k]) : need(o.f[k]); })).then(function (res) {
        var ok = true, p = {};
        o.order.forEach(function (k, i) { var r = res[i]; if (!r) { ok = false; return; } if (!(GROUPED[t] && k === "nomes")) p[KEYMAP[k] || k] = o.f[k].max === 1 ? r[0] : r; });
        if (EXTRA[t] && !EXTRA[t](f, p)) ok = false;
        if (!ok) { var bad = qs(".bad", f); if (bad) bad.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
        send(t, p, f).then(function (sent) { if (sent) reset(t); });
      });
    });
  });
  qa("input[type=checkbox], input[type=radio], input[type=number], input.ctl", document).forEach(function (c) { c.addEventListener("input", function () { var q = c.closest(".q"); if (q) q.classList.remove("bad"); }); });

  document.addEventListener("DOMContentLoaded", function () { setTimeout(function () { document.dispatchEvent(new Event("tre-ready")); }, 300); });
  if (document.readyState !== "loading") document.dispatchEvent(new Event("tre-ready"));
})();
