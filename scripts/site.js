/* ============================================================================
   MWTECH — comportamento da landing page.
   Sem dependências. Tudo aqui é progressive enhancement: a página continua
   legível e navegável se o script não carregar.
   ========================================================================== */

(() => {
  "use strict";

  /* ── Menu mobile ──────────────────────────────────────────────────── */

  const toggle = document.getElementById("menu-toggle");
  const nav = document.getElementById("nav-principal");

  if (toggle && nav) {
    const setOpen = (open) => {
      nav.dataset.open = String(open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
    };

    setOpen(false);

    toggle.addEventListener("click", () => {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    // Navegar por âncora fecha o painel.
    nav.addEventListener("click", (event) => {
      if (event.target.closest("a")) setOpen(false);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });

    // Ao voltar para o desktop o painel deixa de existir; zera o estado.
    window.matchMedia("(min-width: 961px)").addEventListener("change", (event) => {
      if (event.matches) setOpen(false);
    });
  }

  /* ── Formulário de contato ────────────────────────────────────────────
     Não há backend definido para esta LP. Enquanto um endpoint não existir,
     o envio é composto como e-mail para o endereço já publicado na página.
     Para plugar um serviço real (n8n, API própria, form service), troque o
     corpo de `enviar()` por um fetch — a validação acima continua valendo. */

  const form = document.getElementById("form-contato");
  const status = document.getElementById("form-status");

  if (form && status) {
    const DESTINO = "mat.waibel@gmail.com";

    const mensagemDeErro = (campo) => {
      if (campo.validity.valueMissing) {
        return campo.type === "email"
          ? "Informe seu e-mail corporativo."
          : "Preencha este campo para continuar.";
      }
      if (campo.validity.typeMismatch && campo.type === "email") {
        return "Informe um e-mail válido.";
      }
      return "Revise este campo.";
    };

    const enviar = (dados) => {
      const assunto = `Contato MWTECH — ${dados.get("servico")}`;
      const corpo = [
        `Nome: ${dados.get("nome")}`,
        `Empresa: ${dados.get("empresa") || "—"}`,
        `E-mail: ${dados.get("email")}`,
        `Serviço: ${dados.get("servico")}`,
        "",
        dados.get("mensagem"),
      ].join("\n");

      window.location.href =
        `mailto:${DESTINO}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
    };

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const invalido = form.querySelector(":invalid");
      if (invalido) {
        status.dataset.state = "error";
        status.textContent = mensagemDeErro(invalido);
        invalido.focus();
        return;
      }

      status.dataset.state = "ok";
      status.textContent = "Mensagem pronta no seu cliente de e-mail. Respondemos em até 1 dia útil.";
      enviar(new FormData(form));
    });

    // Corrigir o campo limpa o aviso.
    form.addEventListener("input", () => {
      if (status.textContent) {
        status.textContent = "";
        delete status.dataset.state;
      }
    });
  }
})();
