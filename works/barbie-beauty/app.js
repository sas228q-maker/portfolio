/* Barbie Beauty - отправка заявок в Telegram.
   Две формы: «Передзвоніть мені» и «Записатися».
   Сервера нет: браузер шлёт запрос напрямую в Bot API. */
(function () {
  "use strict";

  var cfg = window.SH_LEAD || {};
  var COOLDOWN = 60 * 1000;
  var lastSend = 0;

  function field(form, name) {
    var el = form.querySelector('[name="' + name + '"]');
    return el && el.value ? el.value.trim() : "";
  }

  function prettyDate(iso) {
    if (!iso) return "";
    var p = iso.split("-");
    if (p.length !== 3) return iso;
    return p[2] + "." + p[1] + "." + p[0];
  }

  function buildText(form, kind) {
    var lines = [];
    lines.push(kind === "callback" ? "ЗАЯВКА: передзвонити" : "ЗАЯВКА: запис на послугу");
    lines.push("");
    lines.push("Імʼя: " + (field(form, "name") || "-"));
    lines.push("Телефон: " + (field(form, "phone") || "-"));
    if (kind === "booking") {
      lines.push("Послуга: " + (field(form, "service") || "-"));
      lines.push("Дата: " + (prettyDate(field(form, "date")) || "-"));
      lines.push("Час: " + (field(form, "time") || "-"));
    }
    lines.push("");
    lines.push("Сайт: Barbie Beauty");
    return lines.join("\n");
  }

  function setNote(form, text, ok) {
    var n = form.querySelector(".frm-note");
    if (!n) return;
    n.textContent = text;
    n.className = "frm-note " + (ok ? "ok" : "err");
  }

  function validate(form, kind) {
    var name = field(form, "name");
    var phone = field(form, "phone");
    if (name.length < 2) { setNote(form, "Вкажіть імʼя", false); return false; }
    var digits = phone.replace(/\D/g, "");
    if (digits.length < 10) { setNote(form, "Перевірте номер телефону", false); return false; }
    if (kind === "booking") {
      if (!field(form, "service")) { setNote(form, "Оберіть послугу", false); return false; }
      if (!field(form, "date")) { setNote(form, "Вкажіть дату", false); return false; }
      if (!field(form, "time")) { setNote(form, "Вкажіть час", false); return false; }
    }
    return true;
  }

  function send(form, kind, done) {
    var text = buildText(form, kind);
    if (!cfg.token || !cfg.chat) {
      done(false, "Не налаштовано прийом заявок");
      return;
    }
    fetch("https://api.telegram.org/bot" + cfg.token + "/sendMessage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: cfg.chat, text: text, disable_web_page_preview: true })
    })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok) { done(true); }
        else { done(false, "Не вдалося надіслати"); }
      })
      .catch(function () { done(false, "Немає звʼязку, спробуйте ще"); });
  }

  function bind(form) {
    var kind = form.getAttribute("data-form");
    form.addEventListener("submit", function (e) {
      e.preventDefault();

      // ловушка для спам-ботов: человек это поле не видит и не заполнит
      if (field(form, "company")) return;

      var now = Date.now();
      if (now - lastSend < COOLDOWN) {
        setNote(form, "Заявку вже надіслано. Зачекайте хвилину", false);
        return;
      }
      if (!validate(form, kind)) return;

      var btn = form.querySelector('button[type="submit"]');
      var label = btn ? btn.textContent : "";
      if (btn) { btn.disabled = true; btn.textContent = "Надсилаємо…"; }
      setNote(form, "", true);

      send(form, kind, function (ok, why) {
        if (btn) { btn.disabled = false; btn.textContent = label; }
        if (ok) {
          lastSend = Date.now();
          setNote(form, "Дякуємо! Заявку надіслано, звʼяжемось найближчим часом", true);
          form.reset();
        } else {
          setNote(form, why || "Помилка надсилання", false);
        }
      });
    });
  }

  document.querySelectorAll("form[data-form]").forEach(bind);

  // ───────────────────────── выпадающее меню «Послуги»
  document.querySelectorAll("[data-drop]").forEach(function (drop) {
    var btn = drop.querySelector(".nav-drop-btn");
    if (!btn) return;
    function setOpen(open) {
      drop.toggleAttribute("data-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    }
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      setOpen(!drop.hasAttribute("data-open"));
    });
    document.addEventListener("click", function () { setOpen(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setOpen(false);
    });
    drop.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () { setOpen(false); });
    });
  });


  // появление блоков при прокрутке
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var items = document.querySelectorAll(".rv");
  if (reduced || !("IntersectionObserver" in window)) {
    items.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    items.forEach(function (el, i) {
      el.style.transitionDelay = Math.min(i % 6, 5) * 55 + "ms";
      io.observe(el);
    });
  }
})();