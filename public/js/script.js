(() => {
  const announcer = document.getElementById("liveAnnouncer");
  let announceTimer;

  function announce(message) {
    if (!announcer || !message) return;
    clearTimeout(announceTimer);
    announcer.textContent = "";
    announceTimer = setTimeout(() => {
      announcer.textContent = message;
    }, 150);
  }

  // 1. Accessible Confirmation <dialog>
  const confirmDialog = document.getElementById("confirmDialog");
  const confirmMessage = document.getElementById("confirmDialogMessage");
  const confirmCancel = document.getElementById("confirmDialogCancel");
  const confirmOk = document.getElementById("confirmDialogOk");
  let pendingResolve = null;

  function openConfirm(message, okLabel = "Delete") {
    if (!confirmDialog || typeof confirmDialog.showModal !== "function") {
      return Promise.resolve(window.confirm(message));
    }
    confirmMessage.textContent = message;
    confirmOk.textContent = okLabel;
    confirmDialog.showModal();
    return new Promise((resolve) => {
      pendingResolve = resolve;
    });
  }

  if (confirmDialog) {
    confirmCancel.addEventListener("click", () => {
      confirmDialog.close("cancel");
    });
    confirmOk.addEventListener("click", () => {
      confirmDialog.close("confirm");
    });
    confirmDialog.addEventListener("close", () => {
      if (pendingResolve) {
        pendingResolve(confirmDialog.returnValue === "confirm");
        pendingResolve = null;
      }
    });
  }

  window.nccConfirm = openConfirm;

  document.addEventListener("submit", async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const confirmText = form.dataset.confirm;
    if (!confirmText || form.dataset.confirmed === "true") return;

    event.preventDefault();
    const ok = await openConfirm(confirmText, form.dataset.confirmLabel || "Delete");
    if (ok) {
      form.dataset.confirmed = "true";
      form.submit();
    }
  });

  // 2. Password Visibility Toggle
  document.addEventListener("click", (event) => {
    const toggleBtn = event.target.closest("[data-toggle-password]");
    if (!toggleBtn) return;

    const targetId = toggleBtn.getAttribute("data-toggle-password");
    const input = document.getElementById(targetId);
    if (!input) return;

    const showing = input.type === "text";
    input.type = showing ? "password" : "text";
    toggleBtn.setAttribute("aria-pressed", String(!showing));
    toggleBtn.setAttribute("aria-label", showing ? "Show password" : "Hide password");

    const icon = toggleBtn.querySelector("i");
    if (icon) {
      icon.classList.toggle("fa-eye", showing);
      icon.classList.toggle("fa-eye-slash", !showing);
    }
  });

  // 3. Post-interaction Form Validation & ARIA Synchronization
  const supportsUserInvalid = typeof CSS !== "undefined" && CSS.supports("selector(:user-invalid)");
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();

  function linkError(el, shown) {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  }

  function syncFieldState(el, shouldAnnounce = false) {
    if (!el.matches?.("input, select, textarea")) return;
    let isInvalid;
    if (supportsUserInvalid) {
      isInvalid = el.matches(":user-invalid");
    } else {
      const state = dirtyState.get(el);
      isInvalid = Boolean(state?.interacted && state?.blurred && !el.validity.valid);
      el.classList.toggle("user-invalid-fallback", isInvalid);
      el.classList.toggle("user-valid-fallback", Boolean(state?.interacted && state?.blurred && el.validity.valid));
    }

    if (isInvalid) {
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
      if (shouldAnnounce && !flagged.has(el)) {
        const errorEl = el.dataset.error ? document.getElementById(el.dataset.error) : null;
        if (errorEl) announce(errorEl.textContent.trim());
        flagged.add(el);
      }
    } else {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      flagged.delete(el);
    }
  }

  document.querySelectorAll("form.ncc-validated input, form.ncc-validated select, form.ncc-validated textarea").forEach((el) => {
    el.setAttribute("aria-invalid", "false");
  });

  document.addEventListener("blur", (event) => {
    const el = event.target;
    if (!el.closest?.("form.ncc-validated")) return;
    if (!supportsUserInvalid) {
      const state = dirtyState.get(el) || { interacted: false, blurred: false };
      state.blurred = true;
      dirtyState.set(el, state);
    }
    syncFieldState(el, true);
  }, true);

  document.addEventListener("input", (event) => {
    const el = event.target;
    if (!el.closest?.("form.ncc-validated")) return;
    if (!supportsUserInvalid) {
      const state = dirtyState.get(el) || { interacted: false, blurred: false };
      state.interacted = true;
      dirtyState.set(el, state);
    }
    syncFieldState(el, false);
  });

  document.addEventListener("change", (event) => {
    const el = event.target;
    if (!el.closest?.("form.ncc-validated")) return;
    if (!supportsUserInvalid) {
      const state = dirtyState.get(el) || { interacted: true, blurred: true };
      state.interacted = true;
      state.blurred = true;
      dirtyState.set(el, state);
    }
    syncFieldState(el, true);
  }, true);

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.classList.contains("ncc-validated")) return;

    if (!form.checkValidity()) {
      event.preventDefault();
      const fields = [...form.querySelectorAll("input, select, textarea")];
      let firstInvalid = null;
      for (const field of fields) {
        if (!supportsUserInvalid) {
          dirtyState.set(field, { interacted: true, blurred: true });
        }
        if (!field.validity.valid && !firstInvalid) {
          firstInvalid = field;
        }
        syncFieldState(field, false);
      }
      if (firstInvalid) {
        firstInvalid.focus();
        const errorEl = firstInvalid.dataset.error ? document.getElementById(firstInvalid.dataset.error) : null;
        if (errorEl) announce(errorEl.textContent.trim());
      }
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.dataset.originalText = submitBtn.textContent;
      submitBtn.textContent = "Submitting...";
    }
  });

  // 4. Document/Report Inline PDF Preview Toggle
  document.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-toggle-preview]");
    if (!btn) return;
    const targetId = btn.getAttribute("data-toggle-preview");
    const container = document.getElementById(targetId);
    if (!container) return;

    const isHidden = container.hidden;
    container.hidden = !isHidden;
    btn.setAttribute("aria-expanded", String(isHidden));
    btn.innerHTML = isHidden
      ? '<i class="fa-solid fa-eye-slash me-1" aria-hidden="true"></i>Hide Preview'
      : '<i class="fa-solid fa-book-open me-1" aria-hidden="true"></i>Read Document';
  });

  window.nccAnnounce = announce;
})();
