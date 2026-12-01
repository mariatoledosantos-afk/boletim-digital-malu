// Configuração fixa do estudante
const CONFIG_ALUNO = {
  turma: "9C",
  numeroChamada: 25,
  apiUrl: "https://boletim-api.profbt.com.br"
};

// Variável de sessão em memória (nunca salva em storage ou URL)
let pinSessao = "";
let modoEdicao = false;

// Instâncias dos gráficos (camada exclusiva de visualização)
let graficoMedias = null;
let graficoEvolucao = null;
let graficoFaltas = null;

// Dados fictícios padronizados do 9º Ano (usados caso não existam dados salvos na API)
let dadosBoletim = [
  { disciplina: "Língua Portuguesa", tri1: 78, tri2: "8,2", tri3: 8.6, faltas: [2, 2, 1] },
  { disciplina: "Matemática", tri1: 55, tri2: "5,4", tri3: null, faltas: [3, 2, 2] },
  { disciplina: "Ciências", tri1: 84, tri2: 7.9, tri3: "8,3", faltas: [1, 1, 1] },
  { disciplina: "História", tri1: "7,1", tri2: 82, tri3: null, faltas: [1, 2, 1] },
  { disciplina: "Geografia", tri1: 69, tri2: "7,5", tri3: 7.8, faltas: [0, 1, 1] },
  { disciplina: "Língua Inglesa", tri1: 88, tri2: 8.4, tri3: null, faltas: [1, 0, 1] },
  { disciplina: "Arte", tri1: "9,2", tri2: 87, tri3: 9.0, faltas: [1, 1, 0] },
  { disciplina: "Educação Física", tri1: 96, tri2: "9,3", tri3: null, faltas: [0, 1, 0] },
  { disciplina: "Educação Digital", tri1: 91, tri2: 8.9, tri3: "9,4", faltas: [1, 1, 0] },
  { disciplina: "Educação Financeira", tri1: 76, tri2: "7,2", tri3: null, faltas: [1, 1, 1] },
  { disciplina: "Rec. Aprend. Matemática", tri1: 58, tri2: "5,9", tri3: 6.2, faltas: [2, 2, 1] },
  { disciplina: "Leitura Rec. Aprend. Lingua Portuguesa", tri1: 72, tri2: "7,6", tri3: null, faltas: [2, 1, 1] },
  { disciplina: "Pensamento Lógico", tri1: 49, tri2: 5.5, tri3: "5,8", faltas: [2, 2, 2] },
  { disciplina: "Literatura Arte e Movimento", tri1: "8,0", tri2: 84, tri3: null, faltas: [1, 1, 0] },
  { disciplina: "Práticas Experimentais", tri1: 64, tri2: "6,6", tri3: 7.0, faltas: [1, 1, 1] }
];

// Frequência fictícia/demonstrativa preservada
const FREQUENCIA_DEMONSTRATIVA = "92%";

// Normaliza dados antigos do projeto (ex: 78 -> 7.8, "8,2" -> 8.2)
function normalizarNota(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return null;
  }

  if (typeof valor === "string") {
    valor = parseFloat(valor.replace(",", "."));
  }

  if (isNaN(valor)) {
    return null;
  }

  if (valor > 10 && valor <= 100) {
    valor = valor / 10;
  }

  if (valor >= 0 && valor <= 10) {
    return valor;
  }

  return null;
}

// Normaliza todos os registros iniciais para a escala 0 a 10
function prepararDadosIniciais() {
  dadosBoletim = dadosBoletim.map((item) => ({
    disciplina: item.disciplina,
    tri1: normalizarNota(item.tri1),
    tri2: normalizarNota(item.tri2),
    tri3: normalizarNota(item.tri3),
    faltas: Array.isArray(item.faltas) ? [...item.faltas] : [0, 0, 0]
  }));
}

// Função de login e abertura do boletim via API
async function fazerLogin() {
  const campoPin = document.getElementById("campo-pin");
  const msgLogin = document.getElementById("mensagem-login");
  const btnEntrar = document.getElementById("btn-entrar");

  const pinDigitado = campoPin.value.trim();

  if (!pinDigitado) {
    msgLogin.style.color = "var(--cor-alerta)";
    msgLogin.textContent = "Digite o seu PIN para entrar.";
    return;
  }

  msgLogin.style.color = "var(--cor-principal)";
  msgLogin.textContent = "Conectando...";
  btnEntrar.disabled = true;

  try {
    const resposta = await fetch(`${CONFIG_ALUNO.apiUrl}/api/v1/boletins/abrir`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        turma: CONFIG_ALUNO.turma,
        numero_chamada: CONFIG_ALUNO.numeroChamada,
        pin: pinDigitado
      })
    });

    if (resposta.status === 401) {
      msgLogin.style.color = "var(--cor-alerta)";
      msgLogin.textContent = "Turma, chamada ou PIN inválidos.";
      btnEntrar.disabled = false;
      return;
    }

    if (resposta.status === 429) {
      msgLogin.style.color = "var(--cor-alerta)";
      msgLogin.textContent = "Muitas tentativas. Aguarde um minuto e tente novamente.";
      btnEntrar.disabled = false;
      return;
    }

    if (!resposta.ok) {
      msgLogin.style.color = "var(--cor-alerta)";
      msgLogin.textContent = "Não foi possível conectar ao servidor. Tente novamente.";
      btnEntrar.disabled = false;
      return;
    }

    const resultado = await resposta.json();

    // Guarda o PIN apenas em memória e limpa o campo visual imediatamente
    pinSessao = pinDigitado;
    campoPin.value = "";
    msgLogin.textContent = "";

    // Se a API retornar dados salvos, usa estritamente os dados da API
    if (resultado && resultado.dados && Array.isArray(resultado.dados.disciplinas)) {
      dadosBoletim = resultado.dados.disciplinas.map((item) => ({
        disciplina: item.disciplina,
        tri1: normalizarNota(item.tri1),
        tri2: normalizarNota(item.tri2),
        tri3: normalizarNota(item.tri3),
        faltas: Array.isArray(item.faltas) ? item.faltas.map(Number) : [0, 0, 0]
      }));
    } else {
      // Caso novo: true ou dados: null, mantém os dados fictícios originais
      prepararDadosIniciais();
    }

    // Exibe o boletim e oculta a tela de login
    document.getElementById("area-login").style.display = "none";
    document.getElementById("conteudo-boletim").style.display = "block";

    renderizarBoletim();
  } catch (erro) {
    msgLogin.style.color = "var(--cor-alerta)";
    msgLogin.textContent = "Não foi possível conectar ao servidor. Tente novamente.";
    btnEntrar.disabled = false;
  }
}

// Alterna entre visualização e edição de notas/faltas
function alternarModoEdicao() {
  modoEdicao = !modoEdicao;
  const btnEditar = document.getElementById("btn-alternar-edicao");
  const btnSalvar = document.getElementById("btn-salvar");
  const msgSalvamento = document.getElementById("mensagem-salvamento");

  msgSalvamento.textContent = "";

  if (modoEdicao) {
    btnEditar.textContent = "Cancelar edição";
    btnSalvar.style.display = "inline-block";
  } else {
    btnEditar.textContent = "Alterar dados";
    btnSalvar.style.display = "none";
  }

  renderizarBoletim();
}

// Valida nota digitada pelo aluno no editor (aceita 0 a 10, vírgula/ponto ou vazio)
function validarNotaEditor(valorTexto) {
  const limpo = valorTexto.trim();
  if (limpo === "") {
    return { valido: true, valor: null };
  }

  if (!/^\d+([.,]\d+)?$/.test(limpo)) {
    return { valido: false, valor: null };
  }

  const numero = parseFloat(limpo.replace(",", "."));
  if (isNaN(numero) || numero < 0 || numero > 10) {
    return { valido: false, valor: null };
  }

  return { valido: true, valor: numero };
}

// Valida falta digitada pelo aluno no editor (inteiro >= 0, não vazio)
function validarFaltaEditor(valorTexto) {
  const limpo = valorTexto.trim();
  if (limpo === "" || !/^\d+$/.test(limpo)) {
    return { valido: false, valor: null };
  }

  const numero = parseInt(limpo, 10);
  if (isNaN(numero) || numero < 0) {
    return { valido: false, valor: null };
  }

  return { valido: true, valor: numero };
}

// Valida todos os campos e envia PUT para salvar na API
async function salvarDadosAPI() {
  const msgSalvamento = document.getElementById("mensagem-salvamento");
  const btnSalvar = document.getElementById("btn-salvar");
  const linhas = document.querySelectorAll("#corpo-tabela tr");

  let temErro = false;
  const novasDisciplinas = [];

  linhas.forEach((tr, index) => {
    const disciplinaNome = dadosBoletim[index].disciplina;

    const inputN1 = tr.querySelector(".edit-n1");
    const inputN2 = tr.querySelector(".edit-n2");
    const inputN3 = tr.querySelector(".edit-n3");
    const inputF1 = tr.querySelector(".edit-f1");
    const inputF2 = tr.querySelector(".edit-f2");
    const inputF3 = tr.querySelector(".edit-f3");

    const resN1 = validarNotaEditor(inputN1.value);
    const resN2 = validarNotaEditor(inputN2.value);
    const resN3 = validarNotaEditor(inputN3.value);
    const resF1 = validarFaltaEditor(inputF1.value);
    const resF2 = validarFaltaEditor(inputF2.value);
    const resF3 = validarFaltaEditor(inputF3.value);

    // Marca visualmente campos inválidos
    inputN1.classList.toggle("invalido", !resN1.valido);
    inputN2.classList.toggle("invalido", !resN2.valido);
    inputN3.classList.toggle("invalido", !resN3.valido);
    inputF1.classList.toggle("invalido", !resF1.valido);
    inputF2.classList.toggle("invalido", !resF2.valido);
    inputF3.classList.toggle("invalido", !resF3.valido);

    if (!resN1.valido || !resN2.valido || !resN3.valido || !resF1.valido || !resF2.valido || !resF3.valido) {
      temErro = true;
    } else {
      novasDisciplinas.push({
        disciplina: disciplinaNome,
        tri1: resN1.valor,
        tri2: resN2.valor,
        tri3: resN3.valor,
        faltas: [resF1.valor, resF2.valor, resF3.valor]
      });
    }
  });

  if (temErro) {
    msgSalvamento.style.color = "var(--cor-alerta)";
    msgSalvamento.textContent = "Corrija os campos destacados em vermelho antes de salvar.";
    return;
  }

  msgSalvamento.style.color = "var(--cor-principal)";
  msgSalvamento.textContent = "Salvando...";
  btnSalvar.disabled = true;

  try {
    const resposta = await fetch(`${CONFIG_ALUNO.apiUrl}/api/v1/boletins/salvar`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        turma: CONFIG_ALUNO.turma,
        numero_chamada: CONFIG_ALUNO.numeroChamada,
        pin: pinSessao,
        dados: {
          disciplinas: novasDisciplinas
        }
      })
    });

    if (!resposta.ok) {
      msgSalvamento.style.color = "var(--cor-alerta)";
      msgSalvamento.textContent = "Erro ao salvar alterações. Tente novamente.";
      btnSalvar.disabled = false;
      return;
    }

    // Atualiza os dados em memória e sai do modo de edição
    dadosBoletim = novasDisciplinas;
    modoEdicao = false;
    btnSalvar.disabled = false;
    btnSalvar.style.display = "none";
    document.getElementById("btn-alternar-edicao").textContent = "Alterar dados";

    renderizarBoletim();

    msgSalvamento.style.color = "var(--cor-sucesso)";
    msgSalvamento.textContent = "Dados salvos com sucesso.";
  } catch (erro) {
    msgSalvamento.style.color = "var(--cor-alerta)";
    msgSalvamento.textContent = "Falha de conexão ao salvar. Tente novamente.";
    btnSalvar.disabled = false;
  }
}

// Renderiza a tabela e os cards com segurança no DOM
function renderizarBoletim() {
  const corpoTabela = document.getElementById("corpo-tabela");
  corpoTabela.innerHTML = "";

  // Limpa cards antes de recalcular
  document.getElementById("card-media-geral").textContent = "—";
  document.getElementById("card-total-faltas").textContent = "—";
  document.getElementById("card-bom-desempenho").textContent = "—";
  document.getElementById("card-atencao").textContent = "—";

  let somaMediasValidas = 0;
  let qtdDisciplinasComMedia = 0;
  let totalFaltasGeral = 0;
  let qtdBomDesempenho = 0;
  let qtdAtencao = 0;

  dadosBoletim.forEach((item) => {
    const n1 = normalizarNota(item.tri1);
    const n2 = normalizarNota(item.tri2);
    const n3 = normalizarNota(item.tri3);

    const notasValidas = [n1, n2, n3].filter((n) => n !== null);
    let mediaFormatada = "—";
    let situacao = "Nota ainda não disponível";
    let classeSituacao = "situacao-indisponivel";

    if (notasValidas.length > 0) {
      const somaNotas = notasValidas.reduce((acc, curr) => acc + curr, 0);
      const media = somaNotas / notasValidas.length;
      mediaFormatada = media.toFixed(1).replace(".", ",");

      somaMediasValidas += media;
      qtdDisciplinasComMedia++;

      if (media >= 6.0) {
        situacao = "Bom desempenho";
        classeSituacao = "situacao-bom";
        qtdBomDesempenho++;
      } else {
        situacao = "Atenção";
        classeSituacao = "situacao-atencao";
        qtdAtencao++;
      }
    }

    const f1 = item.faltas[0] || 0;
    const f2 = item.faltas[1] || 0;
    const f3 = item.faltas[2] || 0;
    const totalFaltasDisciplina = f1 + f2 + f3;
    totalFaltasGeral += totalFaltasDisciplina;

    const tr = document.createElement("tr");

    // Nome da disciplina inserido com textContent para segurança
    const tdDisciplina = document.createElement("td");
    tdDisciplina.textContent = item.disciplina;
    tr.appendChild(tdDisciplina);

    if (modoEdicao) {
      // Colunas editáveis para notas (1º, 2º, 3º Tri)
      const valoresNotas = [n1, n2, n3];
      const classesNotas = ["edit-n1", "edit-n2", "edit-n3"];

      valoresNotas.forEach((nota, idx) => {
        const tdNota = document.createElement("td");
        const input = document.createElement("input");
        input.type = "text";
        input.className = `input-edicao ${classesNotas[idx]}`;
        input.value = nota !== null ? nota.toString().replace(".", ",") : "";
        input.placeholder = "—";
        tdNota.appendChild(input);
        tr.appendChild(tdNota);
      });

      // Coluna Média (somente leitura durante edição)
      const tdMedia = document.createElement("td");
      const strongMedia = document.createElement("strong");
      strongMedia.textContent = mediaFormatada;
      tdMedia.appendChild(strongMedia);
      tr.appendChild(tdMedia);

      // Coluna Faltas editáveis por trimestre (1º, 2º, 3º)
      const tdFaltas = document.createElement("td");
      const valoresFaltas = [f1, f2, f3];
      const classesFaltas = ["edit-f1", "edit-f2", "edit-f3"];

      valoresFaltas.forEach((falta, idx) => {
        const inputF = document.createElement("input");
        inputF.type = "text";
        inputF.className = `input-edicao ${classesFaltas[idx]}`;
        inputF.style.width = "38px";
        inputF.style.marginRight = idx < 2 ? "3px" : "0";
        inputF.value = falta;
        inputF.title = `Faltas ${idx + 1}º Tri`;
        tdFaltas.appendChild(inputF);
      });
      tr.appendChild(tdFaltas);
    } else {
      // Modo visualização
      const displayN1 = n1 !== null ? n1.toFixed(1).replace(".", ",") : "—";
      const displayN2 = n2 !== null ? n2.toFixed(1).replace(".", ",") : "—";
      const displayN3 = n3 !== null ? n3.toFixed(1).replace(".", ",") : "—";

      [displayN1, displayN2, displayN3].forEach((textoNota) => {
        const td = document.createElement("td");
        td.textContent = textoNota;
        tr.appendChild(td);
      });

      const tdMedia = document.createElement("td");
      const strongMedia = document.createElement("strong");
      strongMedia.textContent = mediaFormatada;
      tdMedia.appendChild(strongMedia);
      tr.appendChild(tdMedia);

      const tdFaltas = document.createElement("td");
      tdFaltas.textContent = totalFaltasDisciplina;
      tr.appendChild(tdFaltas);
    }

    // Coluna Situação
    const tdSituacao = document.createElement("td");
    tdSituacao.className = classeSituacao;
    tdSituacao.textContent = situacao;
    tr.appendChild(tdSituacao);

    corpoTabela.appendChild(tr);
  });

  // Atualiza os Cards de Resumo
  const mediaGeralGlobal = qtdDisciplinasComMedia > 0
    ? (somaMediasValidas / qtdDisciplinasComMedia).toFixed(1).replace(".", ",")
    : "—";

  document.getElementById("card-media-geral").textContent = mediaGeralGlobal;
  document.getElementById("card-total-faltas").textContent = totalFaltasGeral;
  document.getElementById("card-bom-desempenho").textContent = qtdBomDesempenho;
  document.getElementById("card-atencao").textContent = qtdAtencao;
  document.getElementById("card-frequencia").textContent = FREQUENCIA_DEMONSTRATIVA;

  // Atualiza a camada visual de gráficos somente após finalizar tabela e cards
  atualizarGraficos();
}

// =========================================================================
// CAMADA DE VISUALIZAÇÃO — GRÁFICOS (SOMENTE LEITURA DO ESTADO dadosBoletim)
// =========================================================================

// Gráfico 1: Média por disciplina (barras horizontais)
function atualizarGraficoMedias() {
  const canvas = document.getElementById("graficoMediasDisciplinas");
  if (!canvas || typeof Chart === "undefined") return;

  if (graficoMedias) {
    graficoMedias.destroy();
  }

  const copiaLeitura = dadosBoletim.map((item) => {
    const n1 = normalizarNota(item.tri1);
    const n2 = normalizarNota(item.tri2);
    const n3 = normalizarNota(item.tri3);
    const validas = [n1, n2, n3].filter((n) => n !== null);
    const media = validas.length > 0
      ? validas.reduce((acc, v) => acc + v, 0) / validas.length
      : null;

    return {
      disciplina: item.disciplina,
      media: media
    };
  });

  const labels = copiaLeitura.map((d) => {
    return d.disciplina.length > 22 ? d.disciplina.slice(0, 20) + "…" : d.disciplina;
  });
  const nomesCompletos = copiaLeitura.map((d) => d.disciplina);
  const valores = copiaLeitura.map((d) => d.media);
  const coresBarras = valores.map((m) => {
    if (m === null) return "#d1d5db";
    return m >= 6.0 ? "#6b21a8" : "#b91c1c";
  });

  graficoMedias = new Chart(canvas.getContext("2d"), {
    type: "bar",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Média",
          data: valores,
          backgroundColor: coresBarras,
          borderRadius: 4
        }
      ]
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => {
              const idx = items[0].dataIndex;
              return nomesCompletos[idx];
            },
            label: (ctx) => {
              const val = ctx.parsed.x;
              if (val === null || val === undefined) return "Sem nota";
              return `${nomesCompletos[ctx.dataIndex]}: ${val.toFixed(1).replace(".", ",")}`;
            }
          }
        }
      },
      scales: {
        x: {
          min: 0,
          max: 10,
          ticks: {
            stepSize: 2,
            color: "#374151",
            font: { size: 11 }
          },
          grid: { color: "#e5e7eb" }
        },
        y: {
          ticks: {
            autoSkip: false,
            color: "#374151",
            font: { size: 10 }
          },
          grid: { display: false }
        }
      }
    }
  });
}

// Gráfico 2: Evolução da média geral (linha por trimestre)
function atualizarGraficoEvolucao() {
  const canvas = document.getElementById("graficoEvolucaoTrimestres");
  if (!canvas || typeof Chart === "undefined") return;

  if (graficoEvolucao) {
    graficoEvolucao.destroy();
  }

  let soma1 = 0, qtd1 = 0;
  let soma2 = 0, qtd2 = 0;
  let soma3 = 0, qtd3 = 0;

  dadosBoletim.forEach((item) => {
    const n1 = normalizarNota(item.tri1);
    const n2 = normalizarNota(item.tri2);
    const n3 = normalizarNota(item.tri3);

    if (n1 !== null) { soma1 += n1; qtd1++; }
    if (n2 !== null) { soma2 += n2; qtd2++; }
    if (n3 !== null) { soma3 += n3; qtd3++; }
  });

  const mediaTri1 = qtd1 > 0 ? soma1 / qtd1 : null;
  const mediaTri2 = qtd2 > 0 ? soma2 / qtd2 : null;
  const mediaTri3 = qtd3 > 0 ? soma3 / qtd3 : null;

  graficoEvolucao = new Chart(canvas.getContext("2d"), {
    type: "line",
    data: {
      labels: ["1º Tri", "2º Tri", "3º Tri"],
      datasets: [
        {
          label: "Média Geral",
          data: [mediaTri1, mediaTri2, mediaTri3],
          borderColor: "#6b21a8",
          backgroundColor: "#ede9fe",
          pointBackgroundColor: "#7e22ce",
          pointRadius: 5,
          pointHoverRadius: 7,
          borderWidth: 3,
          tension: 0.25,
          fill: true,
          spanGaps: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const val = ctx.parsed.y;
              if (val === null || val === undefined) return "Sem notas no trimestre";
              return `Média: ${val.toFixed(1).replace(".", ",")}`;
            }
          }
        }
      },
      scales: {
        y: {
          min: 0,
          max: 10,
          ticks: {
            stepSize: 2,
            color: "#374151"
          },
          grid: { color: "#e5e7eb" }
        },
        x: {
          ticks: { color: "#374151" },
          grid: { display: false }
        }
      }
    }
  });
}

// Gráfico 3: Faltas por trimestre (barras verticais separadas)
function atualizarGraficoFaltas() {
  const canvas = document.getElementById("graficoFaltasTrimestres");
  if (!canvas || typeof Chart === "undefined") return;

  if (graficoFaltas) {
    graficoFaltas.destroy();
  }

  let faltasTri1 = 0;
  let faltasTri2 = 0;
  let faltasTri3 = 0;

  dadosBoletim.forEach((item) => {
    if (Array.isArray(item.faltas)) {
      faltasTri1 += Number(item.faltas[0]) || 0;
      faltasTri2 += Number(item.faltas[1]) || 0;
      faltasTri3 += Number(item.faltas[2]) || 0;
    }
  });

  // Cálculo interno exclusivo para avaliação visual de risco
  const totalFaltas = faltasTri1 + faltasTri2 + faltasTri3;
  const situacaoCritica = totalFaltas >= 350;

  const badgeEstado = document.getElementById("estadoFaltas");
  const cardFaltas = document.getElementById("card-grafico-faltas");

  if (badgeEstado && cardFaltas) {
    if (situacaoCritica) {
      badgeEstado.style.display = "inline-block";
      cardFaltas.classList.add("grafico-card-perigo");
    } else {
      badgeEstado.style.display = "none";
      cardFaltas.classList.remove("grafico-card-perigo");
    }
  }

  const corBarraFaltas = situacaoCritica ? "#b91c1c" : "#7e22ce";

  graficoFaltas = new Chart(canvas.getContext("2d"), {
    type: "bar",
    data: {
      labels: ["1º Tri", "2º Tri", "3º Tri"],
      datasets: [
        {
          label: "Faltas",
          data: [faltasTri1, faltasTri2, faltasTri3],
          backgroundColor: corBarraFaltas,
          borderRadius: 6,
          barPercentage: 0.55
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const qtd = ctx.parsed.y;
              return `${ctx.label}: ${qtd} ${qtd === 1 ? "falta" : "faltas"}`;
            }
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            precision: 0,
            color: "#374151"
          },
          grid: { color: "#e5e7eb" }
        },
        x: {
          ticks: { color: "#374151" },
          grid: { display: false }
        }
      }
    }
  });
}

// Orquestra a atualização dos três gráficos
function atualizarGraficos() {
  atualizarGraficoMedias();
  atualizarGraficoEvolucao();
  atualizarGraficoFaltas();
}

// Permite enviar o PIN pressionando Enter no campo
document.addEventListener("DOMContentLoaded", () => {
  const campoPin = document.getElementById("campo-pin");
  if (campoPin) {
    campoPin.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        fazerLogin();
      }
    });
  }
});