(function () {
  var tabs = document.querySelectorAll(".cadernos-nav [role=tab]");
  var painel = document.getElementById("conteudo");
  var modulos = document.querySelectorAll(".modulo-painel");
  var tituloTopo = document.querySelector(".seplan-apps-bar__titulo");

  function selecionarCaderno(n) {
    var alvo = String(n);
    tabs.forEach(function (t) {
      t.setAttribute("aria-selected", t.dataset.p === alvo ? "true" : "false");
    });
    modulos.forEach(function (m) {
      m.hidden = m.dataset.modulo !== alvo;
    });
    if (tituloTopo) {
      tituloTopo.hidden = alvo !== "3";
    }
    if (painel) {
      painel.dataset.caderno = alvo;
      painel.scrollTop = 0;
    }
    if (alvo === "3") {
      requestAnimationFrame(function () {
        window.dispatchEvent(new Event("resize"));
      });
    }
  }

  tabs.forEach(function (t) {
    t.addEventListener("click", function () {
      selecionarCaderno(t.dataset.p);
    });
  });

  document.querySelectorAll("[data-ir-caderno]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      selecionarCaderno(btn.dataset.irCaderno);
      if (btn.dataset.irAba) {
        var abaBtn = document.querySelector('.aba-botao[data-aba="' + btn.dataset.irAba + '"]');
        if (abaBtn) {
          abaBtn.click();
        }
      }
    });
  });

  var params = new URLSearchParams(window.location.search);
  var cadernoInicial = params.get("caderno");
  if (["1", "2", "3", "4", "5"].includes(cadernoInicial)) {
    selecionarCaderno(cadernoInicial);
  } else {
    selecionarCaderno(3);
  }
})();
