/* ============================================================================
   ГЛАВНАЯ СТРАНИЦА «ТЕРЕМ» — интерактив (чистый JS, без jQuery/Bootstrap/Swiper)
   ----------------------------------------------------------------------------
   Модули:
     1. Мобильное меню (бургер + подменю)
     2. Карусели (баннер и акции) — свайпы, стрелки, точки, мягкий autoplay
     3. Модальные окна (общий механизм data-modal-open/close)
     4. Квиз (5 шагов, скрытые поля quiz_answer_1..4)
     5. Формы (демо-отправка; на MODX обрабатывает AjaxForm)
     6. Лайтбокс галереи
     7. Кнопка «наверх»
   Никаких console.log и мёртвых трекеров (аудит №3).
   ========================================================================== */
(function () {
  'use strict';

  var REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ========================================================================
     1. МОБИЛЬНОЕ МЕНЮ
     ===================================================================== */
  (function initMenu() {
    var burger = document.getElementById('burger');
    var wrap = document.getElementById('main-nav-wrap');
    if (!burger || !wrap) return;

    function setOpen(open) {
      burger.setAttribute('aria-expanded', String(open));
      wrap.classList.toggle('is-open', open);
    }

    burger.addEventListener('click', function () {
      setOpen(burger.getAttribute('aria-expanded') !== 'true');
    });

    // Закрытие по ESC
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && wrap.classList.contains('is-open')) setOpen(false);
    });

    // Закрытие при клике вне шапки
    document.addEventListener('click', function (e) {
      if (!wrap.classList.contains('is-open')) return;
      if (!e.target.closest('.site-header')) setOpen(false);
    });

    // Возврат к десктопной раскладке без «залипшего» состояния
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024) setOpen(false);
    });

    // Аккордеон подменю (только мобильная раскладка; на десктопе подменю по hover/focus-within)
    document.querySelectorAll('.has-sub__toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var item = btn.closest('.has-sub');
        var open = btn.getAttribute('aria-expanded') === 'true';

        // закрываем соседние — держим аккордеон
        document.querySelectorAll('.has-sub.is-open').forEach(function (other) {
          if (other !== item) {
            other.classList.remove('is-open');
            var ob = other.querySelector('.has-sub__toggle');
            if (ob) ob.setAttribute('aria-expanded', 'false');
          }
        });

        btn.setAttribute('aria-expanded', String(!open));
        item.classList.toggle('is-open', !open);
      });
    });
  })();

  /* ========================================================================
     2. КАРУСЕЛИ
     Переключение: стрелки, точки, свайп, стрелки клавиатуры.
     Автопрокрутка — только если задана data-autoplay (мс), выключается при
     prefers-reduced-motion и ставится на паузу при наведении/фокусе/скрытии
     вкладки (аудит №9: агрессивная автопрокрутка мешала чтению).
     ===================================================================== */
  function initCarousel(root) {
    var track = root.querySelector('.carousel__track');
    if (!track) return;
    var slides = Array.prototype.slice.call(track.children);
    if (!slides.length) return;

    var prevBtn = root.querySelector('[data-carousel-prev]');
    var nextBtn = root.querySelector('[data-carousel-next]');
    var dotsBox = root.querySelector('[data-carousel-dots]');

    var index = Math.max(0, slides.findIndex(function (s) {
      return s.classList.contains('is-active');
    }));
    var dots = [];

    // Точки генерируем один раз
    if (dotsBox) {
      slides.forEach(function (_, i) {
        var dot = document.createElement('button');
        dot.type = 'button';
        dot.setAttribute('aria-label', 'Слайд ' + (i + 1) + ' из ' + slides.length);
        dot.addEventListener('click', function () {
          go(i);
          restartAuto();
        });
        dotsBox.appendChild(dot);
        dots.push(dot);
      });
    }

    function render() {
      track.style.transform = 'translateX(-' + index * 100 + '%)';
      slides.forEach(function (slide, i) {
        var active = i === index;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');
        // inert — чтобы фокус не уходил в невидимые слайды (с поддержки браузеров)
        slide.inert = !active;
      });
      dots.forEach(function (dot, i) {
        dot.setAttribute('aria-current', i === index ? 'true' : 'false');
      });
    }

    function go(i) {
      index = (i + slides.length) % slides.length;
      render();
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { go(index - 1); restartAuto(); });
    if (nextBtn) nextBtn.addEventListener('click', function () { go(index + 1); restartAuto(); });

    // Стрелки клавиатуры, когда фокус внутри карусели
    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { go(index - 1); restartAuto(); }
      if (e.key === 'ArrowRight') { go(index + 1); restartAuto(); }
    });

    // Свайп
    var touchX = null;
    root.addEventListener('touchstart', function (e) {
      touchX = e.changedTouches[0].clientX;
    }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 45) {
        go(dx < 0 ? index + 1 : index - 1);
        restartAuto();
      }
    }, { passive: true });

    /* --- Мягкий autoplay --- */
    var autoMs = parseInt(root.getAttribute('data-autoplay'), 10) || 0;
    var timer = null;
    var paused = false;

    function stopAuto() {
      if (timer) { clearInterval(timer); timer = null; }
    }
    function startAuto() {
      if (!autoMs || REDUCED_MOTION || paused || timer) return;
      timer = setInterval(function () { go(index + 1); }, autoMs);
    }
    function restartAuto() { stopAuto(); startAuto(); }
    function pauseAuto() { paused = true; stopAuto(); }
    function resumeAuto() { paused = false; startAuto(); }

    if (autoMs && !REDUCED_MOTION) {
      root.addEventListener('pointerenter', pauseAuto);
      root.addEventListener('pointerleave', resumeAuto);
      root.addEventListener('focusin', pauseAuto);
      root.addEventListener('focusout', function (e) {
        if (!root.contains(e.relatedTarget)) resumeAuto();
      });
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) stopAuto(); else restartAuto();
      });
      startAuto();
    }

    render();
  }

  document.querySelectorAll('[data-carousel]').forEach(initCarousel);

  /* ========================================================================
     3. МОДАЛЬНЫЕ ОКНА
     Открытие: любые [data-modal-open="id"].
     Закрытие: [data-modal-close], клик по фону, ESC; ловим Tab внутри окна.
     ===================================================================== */
  (function initModals() {
    var lastFocused = null;

    function openModal(id) {
      var modal = document.getElementById(id);
      if (!modal) return;
      lastFocused = document.activeElement;
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      var focusTarget = modal.querySelector('[data-modal-close]') ||
        modal.querySelector('input, button, a');
      if (focusTarget) focusTarget.focus();
    }

    function closeModal(modal) {
      if (!modal) return;
      modal.hidden = true;
      document.body.style.overflow = '';
      if (lastFocused && lastFocused.focus) lastFocused.focus();
      lastFocused = null;
    }

    document.querySelectorAll('[data-modal-open]').forEach(function (trigger) {
      trigger.addEventListener('click', function (e) {
        e.preventDefault();
        openModal(trigger.getAttribute('data-modal-open'));
      });
    });

    document.addEventListener('click', function (e) {
      var closer = e.target.closest('[data-modal-close]');
      if (closer) {
        closeModal(closer.closest('.modal'));
        return;
      }
      if (e.target.classList && e.target.classList.contains('modal')) {
        closeModal(e.target);
      }
    });

    document.addEventListener('keydown', function (e) {
      var modal = document.querySelector('.modal:not([hidden])');
      if (!modal) return;

      if (e.key === 'Escape') {
        closeModal(modal);
        return;
      }

      // Ловушка фокуса: Tab не «уходит» за пределы модального окна
      if (e.key === 'Tab') {
        var items = modal.querySelectorAll(
          'a[href], button:not([disabled]), input:not([type="hidden"]), textarea, select, [tabindex]:not([tabindex="-1"])'
        );
        var list = Array.prototype.filter.call(items, function (el) {
          return el.offsetParent !== null || el === document.activeElement;
        });
        if (!list.length) return;
        var first = list[0];
        var last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    // Экспонируем для квиза/форм при необходимости
    window.teremModals = { open: openModal, close: closeModal };
  })();

  /* ========================================================================
     4. КВИЗ «Заказать расчёт»
     4 вопроса + форма. Ответы складываются в скрытые поля
     quiz_answer_1..4 (как их ждёт AjaxForm на MODX).
     ===================================================================== */
  (function initQuiz() {
    var quiz = document.getElementById('quiz');
    if (!quiz) return;

    var steps = Array.prototype.slice.call(quiz.querySelectorAll('.quiz__step'));
    var stepLabel = document.getElementById('quiz-step-label');
    var barFill = document.getElementById('quiz-bar-fill');
    var current = 0; // индекс активного шага

    function updateProgress() {
      var n = current + 1;
      if (stepLabel) {
        stepLabel.textContent = (n <= 4)
          ? 'Вопрос ' + n + ' из 4'
          : 'Финальный шаг — контакты';
      }
      if (barFill) barFill.style.width = Math.round((n / steps.length) * 100) + '%';
    }

    function showStep(i) {
      current = Math.min(Math.max(i, 0), steps.length - 1);
      steps.forEach(function (step, idx) {
        step.hidden = idx !== current;
      });
      updateProgress();

      // «Назад» в первом шаге не показываем (его там нет), кнопки «Далее» — по состоянию
      refreshNextState();

      // Фокус на первый видимый элемент шага
      var focusable = steps[current].querySelector(
        'input:not([type="hidden"]), button:not([disabled]), textarea, a[href]'
      );
      if (focusable && focusable.focus) focusable.focus();
    }

    function getSelectedValue(step) {
      var checked = step.querySelector('input[type="radio"]:checked');
      if (!checked) return null;
      if (checked.hasAttribute('data-custom')) {
        var custom = step.querySelector('.quiz__custom-input');
        var text = custom && custom.value.trim();
        return text ? text : null; // свой вариант — пока не заполнен текст
      }
      return checked.value;
    }

    function refreshNextState() {
      var step = steps[current];
      var nextBtn = step.querySelector('[data-quiz-next]');
      if (!nextBtn) return;
      nextBtn.disabled = getSelectedValue(step) === null;
    }

    function saveAnswer(stepIndex) {
      var step = steps[stepIndex];
      var value = getSelectedValue(step);
      if (value === null) return false;
      var hidden = document.getElementById('quiz-answer-' + (stepIndex + 1));
      if (hidden) hidden.value = value;
      return true;
    }

    steps.forEach(function (step) {
      step.addEventListener('change', function (e) {
        // «Напишу свой вариант» — показываем текстовое поле
        if (e.target.matches('input[type="radio"][data-custom]')) {
          var custom = step.querySelector('.quiz__custom-input');
          if (custom) {
            custom.hidden = false;
            custom.focus();
          }
        } else if (e.target.matches('input[type="radio"]')) {
          var other = step.querySelector('.quiz__custom-input');
          if (other) { other.hidden = true; other.value = ''; }
        }
        refreshNextState();
      });
      step.addEventListener('input', refreshNextState);

      var nextBtn = step.querySelector('[data-quiz-next]');
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          if (saveAnswer(current)) showStep(current + 1);
        });
      }
      var prevBtn = step.querySelector('[data-quiz-prev]');
      if (prevBtn) {
        prevBtn.addEventListener('click', function () { showStep(current - 1); });
      }
    });

    // Отправка формы квиза (демо-режим; на MODX перехватывает AjaxForm)
    var form = document.getElementById('quiz-form');
    if (form) {
      form.addEventListener('submit', function (e) {
        if (!form.hasAttribute('data-demo')) return; // MODX: обрабатывает AjaxForm
        e.preventDefault();
        // Подстраховка: финализируем ответы, даже если пользователь вернулся назад
        for (var i = 0; i < 4; i++) saveAnswer(i);
        if (!form.checkValidity()) {
          form.reportValidity();
          return;
        }
        showSuccess(form);
        // Сброс квиза после успешной отправки
        setTimeout(function () {
          form.reset();
          steps.forEach(function (step) {
            step.querySelectorAll('input[type="radio"]').forEach(function (r) { r.checked = false; });
            var custom = step.querySelector('.quiz__custom-input');
            if (custom) { custom.hidden = true; custom.value = ''; }
          });
          for (var i = 1; i <= 4; i++) {
            var h = document.getElementById('quiz-answer-' + i);
            if (h) h.value = '';
          }
          showStep(0);
        }, 2500);
      });
    }

    showStep(0);
  })();

  /* ========================================================================
     5. ФОРМЫ
     Статический прототип: формы с атрибутом data-demo показывают сообщение
     об успехе вместо отправки. На MODX у data-demo отправку ведёт AjaxForm
     (класс ajax_form + скрытое поле af_action).
     ===================================================================== */
  function showSuccess(form) {
    var msg = form.querySelector('.form__success');
    if (msg) {
      msg.hidden = false;
      setTimeout(function () { msg.hidden = true; }, 6000);
    }
  }

  document.querySelectorAll('form[data-demo]').forEach(function (form) {
    if (form.id === 'quiz-form') return; // обрабатывается блоком квиза выше
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      showSuccess(form);
      form.reset();
    });
  });

  /* ========================================================================
     6. ЛАЙТБОКС ГАЛЕРЕИ (фотографии объектов)
     Без JS ссылки открываются как обычные картинки — прогрессивное улучшение.
     ===================================================================== */
  (function initLightbox() {
    var links = Array.prototype.slice.call(document.querySelectorAll('[data-gallery]'));
    if (!links.length) return;

    var overlay = null;
    var imgEl = null;
    var current = 0;
    var lastFocused = null;

    function build() {
      overlay = document.createElement('div');
      overlay.className = 'lightbox';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', 'Просмотр фотографии');

      overlay.innerHTML =
        '<button type="button" class="lightbox__btn lightbox__btn--close" aria-label="Закрыть">&#10005;</button>' +
        '<button type="button" class="lightbox__btn lightbox__btn--prev" aria-label="Предыдущее фото">&#8249;</button>' +
        '<img class="lightbox__img" alt=""> ' +
        '<button type="button" class="lightbox__btn lightbox__btn--next" aria-label="Следующее фото">&#8250;</button>';

      document.body.appendChild(overlay);
      imgEl = overlay.querySelector('.lightbox__img');

      overlay.querySelector('.lightbox__btn--close').addEventListener('click', close);
      overlay.querySelector('.lightbox__btn--prev').addEventListener('click', function () { go(current - 1); });
      overlay.querySelector('.lightbox__btn--next').addEventListener('click', function () { go(current + 1); });
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) close();
      });
      document.addEventListener('keydown', function (e) {
        if (!overlay || overlay.hidden) return;
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowLeft') go(current - 1);
        if (e.key === 'ArrowRight') go(current + 1);
      });
    }

    function go(i) {
      current = (i + links.length) % links.length;
      var link = links[current];
      imgEl.src = link.getAttribute('href');
      var inner = link.querySelector('img');
      imgEl.alt = inner ? inner.alt : '';
      overlay.querySelector('.lightbox__btn--close').focus();
    }

    function open(i) {
      if (!overlay) build();
      lastFocused = document.activeElement;
      overlay.hidden = false;
      document.body.style.overflow = 'hidden';
      go(i);
    }

    function close() {
      overlay.hidden = true;
      document.body.style.overflow = '';
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    }

    links.forEach(function (link, i) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        open(i);
      });
    });
  })();

  /* ========================================================================
     7. КНОПКА «НАВЕРХ»
     ===================================================================== */
  (function initGoTop() {
    var btn = document.getElementById('go-to-top');
    if (!btn) return;

    var visible = false;
    window.addEventListener('scroll', function () {
      var shouldShow = window.scrollY > 400;
      if (shouldShow !== visible) {
        visible = shouldShow;
        btn.hidden = !visible;
      }
    }, { passive: true });

    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
    });
  })();

})();
