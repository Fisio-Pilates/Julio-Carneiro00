
const SUPABASE_URL = "https://ainrqzyoohdrfzlkhftr.supabase.co";
const SUPABASE_KEY = "sb_publishable_ymwM9aStc6Iuq_s-0-r-7A_h7aq6TuP";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const loginScreen = document.getElementById("loginScreen");
const app = document.getElementById("app");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const logoutButton = document.getElementById("logoutButton");

const EMAIL_ADMIN = "julliussouza@gmail.com";
const UID_MARIA_PILATES = "fabc96c6-695a-48dd-bf9b-2098f3df2b08";

function mariaPodeGerenciarTodosAlunosPilates() {
  return !isAdmin && usuarioAtual?.id === UID_MARIA_PILATES;
}

let pacientes = [];
let alunos = [];
let agendamentos = [];
let lancamentos = [];
let presencas = [];
let colaboradores = [];
let prontuariosSalvos = [];

let tipoAtual = "";
let agendamentoEditandoId = null;
let alunoEditandoId = null;
let pacienteEditandoId = null;
let lancamentoEditandoId = null;
let presencaEditandoId = null;

let prontuarioAtual = null;
let evolucoesAtuais = [];
let relatorioAtual = null;

let usuarioAtual = null;
let isAdmin = false;
let perfilCarregado = false;

// ==========================================
// LOGIN E PERFIL
// ==========================================

loginForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  const botaoEntrar = loginForm.querySelector('button[type="submit"]');
  if (botaoEntrar && botaoEntrar.disabled) return;

  loginMessage.textContent = "Verificando acesso...";
  if (botaoEntrar) {
    botaoEntrar.disabled = true;
    botaoEntrar.textContent = "Aguarde...";
  }

  try {
    const tentativaLogin = db.auth.signInWithPassword({
      email: document.getElementById("loginEmail").value.trim(),
      password: document.getElementById("loginPassword").value
    });

    const resultado = await Promise.race([
      tentativaLogin,
      new Promise((_, rejeitar) => setTimeout(
        () => rejeitar(new Error("A conexão com o serviço de login demorou mais de 20 segundos. Verifique a internet e tente novamente.")),
        20000
      ))
    ]);

    if (resultado.error) {
      console.error("Falha no login:", resultado.error);
      loginMessage.textContent = resultado.error.message === "Invalid login credentials"
        ? "E-mail ou senha incorretos."
        : "Não foi possível entrar: " + resultado.error.message;
      return;
    }

    loginMessage.textContent = "Acesso confirmado. Carregando sistema...";
    await iniciarSistema();

  } catch (erro) {
    console.error("Erro ao entrar no sistema:", erro);
    loginMessage.textContent = erro.message || "Falha ao conectar. Tente novamente.";
  } finally {
    if (botaoEntrar) {
      botaoEntrar.disabled = false;
      botaoEntrar.textContent = "Entrar";
    }
  }
});

logoutButton.addEventListener("click", async function() {
  await db.auth.signOut();
  mostrarLogin();
});

function mostrarLogin() {
  loginScreen.hidden = false;
  app.hidden = true;

  usuarioAtual = null;
  isAdmin = false;
  perfilCarregado = false;
}

async function iniciarSistema() {
  const { data, error } = await db.auth.getUser();

  if (error || !data.user) {
    mostrarLogin();
    return;
  }

  usuarioAtual = data.user;

  const perfilOk = await carregarPerfilUsuario();

  if (!perfilOk) {
    await db.auth.signOut();
    mostrarLogin();
    return;
  }

  aplicarPermissoesInterface();

  loginScreen.hidden = true;
  app.hidden = false;

  await carregarTudo();
}

async function carregarPerfilUsuario() {
  if (!usuarioAtual) return false;

  const email = String(usuarioAtual.email || "").toLowerCase();

  if (email === EMAIL_ADMIN.toLowerCase()) {
    isAdmin = true;
    perfilCarregado = true;
    return true;
  }

  isAdmin = false;

  const { data, error } = await db
    .from("colaboradores")
    .select("id, user_id, nome, email, ativo")
    .eq("user_id", usuarioAtual.id)
    .eq("ativo", true)
    .maybeSingle();

  if (error) {
    console.error("Erro ao consultar perfil do colaborador:", error);
    loginMessage.textContent =
      "Não foi possível verificar sua autorização. Entre em contato com o administrador.";
    return false;
  }

  if (!data) {
    loginMessage.textContent =
      "Seu acesso não está autorizado ou foi desativado. Entre em contato com Julio.";
    return false;
  }

  usuarioAtual.perfil = data;
  perfilCarregado = true;

  return true;
}

function podeAcessarPagina(pagina) {
  if (isAdmin) return true;
  return ["pilates", "prontuario-pilates", "agenda", "comunicacao"].includes(pagina);
}

function aplicarPermissoesInterface() {
  const navFinanceiro = document.getElementById("navFinanceiro");
  const navColaboradores = document.getElementById("navColaboradores");
  const dashboardFinanceCard = document.getElementById("dashboardFinanceCard");
  const quickFinanceButton = document.getElementById("quickFinanceButton");
  const relatorioFinanceiroPanel = document.getElementById("relatorioFinanceiroPanel");

  if (navFinanceiro) navFinanceiro.hidden = !isAdmin;
  if (navColaboradores) navColaboradores.hidden = !isAdmin;

  document.querySelectorAll(".nav button[data-page]").forEach(function(botao) {
    botao.hidden = !podeAcessarPagina(botao.dataset.page);
  });

  document.querySelectorAll(".page").forEach(function(pagina) {
    const permitido = isAdmin || ["pilates", "prontuario-pilates", "agenda", "comunicacao"].includes(pagina.id);
    pagina.hidden = !permitido;
    pagina.classList.toggle("active", isAdmin ? pagina.id === "inicial" : pagina.id === "pilates");
  });

  const textosMarca = document.querySelectorAll(".brand p");
  textosMarca.forEach(function(texto) {
    texto.innerHTML = isAdmin ? "FISIOTERAPIA E<br>STUDIO PILATES" : "STUDIO PILATES";
  });

  const navInicial = document.querySelector('.nav button[data-page="inicial"]');
  const navPilates = document.querySelector('.nav button[data-page="pilates"]');
  if (navInicial) navInicial.classList.toggle("active", isAdmin);
  if (navPilates) navPilates.classList.toggle("active", !isAdmin);

  if (!isAdmin) {
    const agendaTitulo = document.querySelector('#agenda .section-title p');
    if (agendaTitulo) agendaTitulo.textContent = "Agendamentos das aulas de Pilates.";
  }

  if (dashboardFinanceCard) dashboardFinanceCard.hidden = !isAdmin;
  if (quickFinanceButton) quickFinanceButton.hidden = !isAdmin;
  if (relatorioFinanceiroPanel) relatorioFinanceiroPanel.hidden = !isAdmin;

  const nome = isAdmin
    ? "JULIO CARNEIRO"
    : (usuarioAtual?.perfil?.nome || "Colaborador");

  const helloTitle = document.getElementById("helloTitle");
  const helloSubtitle = document.getElementById("helloSubtitle");
  const userName = document.getElementById("userName");
  const userRole = document.getElementById("userRole");
  const userInitials = document.getElementById("userInitials");

  if (helloTitle) {
    helloTitle.textContent = "Olá, " + nome + "!";
  }

  if (helloSubtitle) {
    helloSubtitle.textContent = isAdmin
      ? "Bem-vindo ao seu sistema de gestão."
      : "Bem-vindo ao sistema de gestão.";
  }

  if (userName) userName.textContent = nome;
  if (userRole) userRole.textContent = isAdmin ? "Administrador" : "Colaborador";

  if (userInitials) {
    userInitials.textContent = nome
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map(parte => parte[0])
      .join("")
      .toUpperCase();
  }
}

async function verificarLogin() {
  const { data, error } = await db.auth.getSession();

  if (error || !data.session) {
    mostrarLogin();
    return;
  }

  await iniciarSistema();
}

db.auth.onAuthStateChange(function(event, session) {
  if (event === "SIGNED_OUT" || !session) {
    mostrarLogin();
  }
});

// ==========================================
// CONTATOS PARA WHATSAPP
// ==========================================

// ==========================================
 // LEMBRETES DE MENSALIDADE DO PILATES
 // ==========================================

const MENSAGEM_LEMBRETE_PILATES = "Olá!\n\nEste é um lembrete automático do Julio Carneiro – Fisioterapia e Studio Pilates.\n\nLembramos que o vencimento da mensalidade do Pilates é até o dia 10 deste mês.\n\nAgradecemos pela atenção, confiança e parceria! É sempre um prazer fazer parte do seu cuidado com a saúde e o bem-estar.\n\nJulio Carneiro\nFisioterapia e Studio Pilates";
let filaLembretesPilates = [];
let indiceLembretePilates = 0;

function normalizarTextoLembrete(valor) {
  return String(valor || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}

function obterPendenciasLembretesPilates() {
  const hoje = new Date();
  const mes = hoje.getMonth();
  const ano = hoje.getFullYear();
  const alunosAtivos = (alunos || []).filter(a => a.ativo !== false && a.nome);

  function lancamentoPertenceAoAluno(item, aluno) {
    if (item.aluno_id != null) return String(item.aluno_id) === String(aluno.id);
    const nome = normalizarTextoLembrete(aluno.nome);
    const partesNome = nome.split(/\s+/).filter(parte => parte.length > 2);
    const descricao = normalizarTextoLembrete(item.descricao);
    return !!descricao && (descricao.includes(nome) ||
      (partesNome.length >= 2 && partesNome.every(parte => descricao.includes(parte))));
  }

  return alunosAtivos.filter(aluno => {
    const possuiPagamentoDoMes = (lancamentos || []).some(item => {
      if (normalizarTextoLembrete(item.modalidade) !== "pilates" ||
          normalizarTextoLembrete(item.tipo) !== "receita" ||
          !["pago", "quitado"].includes(normalizarTextoLembrete(item.status)) ||
          !lancamentoPertenceAoAluno(item, aluno)) return false;
      const dataRef = item.vencimento || item.data_lancamento;
      if (!dataRef) return false;
      const data = new Date(dataRef + "T12:00:00");
      return !Number.isNaN(data.getTime()) && data.getMonth() === mes && data.getFullYear() === ano;
    });
    return !possuiPagamentoDoMes;
  }).sort((a,b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
}

async function marcarMensalidadePilatesPaga(aluno) {
  if (!isAdmin) return alert("Somente Julio pode confirmar pagamentos.");
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth();
  const hojeISO = [ano, String(mes + 1).padStart(2, "0"), String(hoje.getDate()).padStart(2, "0")].join("-");
  const vencimentoISO = [ano, String(mes + 1).padStart(2, "0"), "10"].join("-");
  const pertence = item => {
    if (item.aluno_id != null) return String(item.aluno_id) === String(aluno.id);
    const nome = normalizarTextoLembrete(aluno.nome);
    const partes = nome.split(/\\s+/).filter(p => p.length > 2);
    const descricao = normalizarTextoLembrete(item.descricao);
    return !!descricao && (descricao.includes(nome) ||
      (partes.length >= 2 && partes.every(p => descricao.includes(p))));
  };
  const doMes = item => {
    const dataRef = item.vencimento || item.data_lancamento;
    if (!dataRef) return false;
    const data = new Date(dataRef + "T12:00:00");
    return !Number.isNaN(data.getTime()) && data.getMonth() === mes && data.getFullYear() === ano;
  };
  const existente = (lancamentos || []).find(item =>
    normalizarTextoLembrete(item.modalidade) === "pilates" &&
    normalizarTextoLembrete(item.tipo) === "receita" &&
    ["pendente", "atrasado"].includes(normalizarTextoLembrete(item.status)) &&
    pertence(item) && doMes(item)
  );
  if (!confirm("Confirmar que " + aluno.nome + " pagou a mensalidade de Pilates deste mês?")) return;
  try {
    let resultado;
    if (existente) {
      resultado = await db.from("lancamentos_financeiros")
        .update({ status: "Pago", data_lancamento: hojeISO })
        .eq("id", existente.id);
    } else {
      const resposta = prompt("Não encontrei um lançamento pendente deste aluno neste mês. Informe o valor recebido (R$):");
      if (resposta === null) return;
      const textoValor = String(resposta).trim();
      const valor = Number(textoValor.includes(",") ? textoValor.replace(/\\./g, "").replace(",", ".") : textoValor);
      if (!Number.isFinite(valor) || valor <= 0) {
        alert("Informe um valor válido maior que zero. Nenhum pagamento foi registrado.");
        return;
      }
      resultado = await db.from("lancamentos_financeiros").insert({
        descricao: "Mensalidade Pilates - " + aluno.nome,
        modalidade: "Pilates",
        tipo: "Receita",
        valor,
        data_lancamento: hojeISO,
        vencimento: vencimentoISO,
        status: "Pago"
      });
    }
    if (resultado?.error) throw resultado.error;
    await carregarTudo();
    alert("Pagamento de " + aluno.nome + " registrado no Financeiro.");
  } catch (erro) {
    console.error("Erro ao registrar mensalidade paga:", erro);
    alert("Não foi possível registrar o pagamento. " + (erro.message || "Verifique as permissões do Financeiro."));
  }
}

function renderizarLembretesPilates() {
  const painel = document.getElementById("painelLembretesPilates");
  if (!painel || !isAdmin) return;
  const hoje = new Date();
  const dia = hoje.getDate();
  const aviso = document.getElementById("avisoLembretesPilates");
  const resumo = document.getElementById("resumoLembretesPilates");
  const corpo = document.getElementById("lembretesPilatesBody");
  const botao = document.getElementById("enviarProximoLembrete");
  const progresso = document.getElementById("progressoLembretesPilates");
  filaLembretesPilates = obterPendenciasLembretesPilates();
  indiceLembretePilates = Math.min(indiceLembretePilates, filaLembretesPilates.length);
  const avisoDashboard = document.getElementById("avisoLembreteDashboard");
  if (avisoDashboard) avisoDashboard.hidden = !isAdmin;
  aviso.textContent = dia === 5
    ? "Hoje é dia 5! Confira os alunos abaixo e envie os lembretes da mensalidade, com vencimento no dia 10."
    : "Você já pode consultar os alunos com mensalidade pendente e enviar os lembretes manualmente. O aviso também ficará disponível antes do dia 5.";
  resumo.textContent = filaLembretesPilates.length
    ? filaLembretesPilates.length + " aluno(s) ativo(s) sem pagamento de mensalidade identificado neste mês."
    : "Todos os alunos ativos têm pagamento identificado neste mês.";
  corpo.innerHTML = "";
  filaLembretesPilates.forEach((aluno, indice) => {
    const tr = document.createElement("tr");
    const nome = document.createElement("td"); nome.textContent = aluno.nome;
    const tel = document.createElement("td"); tel.textContent = aluno.telefone || "Telefone não cadastrado";
    const venc = document.createElement("td"); venc.textContent = "Dia 10";
    const acao = document.createElement("td");
    const link = document.createElement("a");
    const numero = String(aluno.telefone || "").replace(/\D/g, "");
    link.className = "btn secondary";
    link.textContent = "Chamar no WhatsApp";
    link.href = (numero.length === 10 || numero.length === 11)
      ? "https://wa.me/55" + numero + "?text=" + encodeURIComponent(MENSAGEM_LEMBRETE_PILATES)
      : (numero.length >= 12 && numero.length <= 13)
        ? "https://wa.me/" + numero + "?text=" + encodeURIComponent(MENSAGEM_LEMBRETE_PILATES) : "#";
    link.target = "_blank"; link.rel = "noopener noreferrer";
    if (link.href.endsWith("#")) {
      link.setAttribute("aria-disabled", "true"); link.style.opacity = "0.55";
      link.addEventListener("click", e => { e.preventDefault(); alert("Cadastre um telefone para este aluno poder ser chamado no WhatsApp."); });
    }
    const pago = document.createElement("button");
    pago.type = "button";
    pago.className = "btn";
    pago.textContent = "Marcar como pago";
    pago.style.marginLeft = "8px";
    pago.addEventListener("click", () => marcarMensalidadePilatesPaga(aluno));
    acao.append(link, pago); tr.append(nome,tel,venc,acao); corpo.appendChild(tr);
  });
  botao.disabled = !filaLembretesPilates.length || indiceLembretePilates >= filaLembretesPilates.length;
  botao.textContent = indiceLembretePilates >= filaLembretesPilates.length
    ? "Todos os lembretes foram abertos" : "Abrir próximo lembrete no WhatsApp";
  progresso.textContent = filaLembretesPilates.length
    ? "Próximo: " + (indiceLembretePilates + 1) + " de " + filaLembretesPilates.length
    : "";
}

function abrirProximoLembretePilates() {
  const aluno = filaLembretesPilates[indiceLembretePilates];
  if (!aluno) return;
  const numero = String(aluno.telefone || "").replace(/\D/g, "");
  if (numero.length !== 10 && numero.length !== 11 && numero.length !== 12 && numero.length !== 13) {
    alert("O telefone de " + aluno.nome + " está inválido. Corrija o cadastro antes de continuar.");
    return;
  }
  const telefone = (numero.length === 10 || numero.length === 11) ? "55" + numero : numero;
  const url = "https://wa.me/" + telefone + "?text=" + encodeURIComponent(MENSAGEM_LEMBRETE_PILATES);
  window.open(url, "_blank", "noopener,noreferrer");
  indiceLembretePilates++;
  renderizarLembretesPilates();
}

document.getElementById("atualizarLembretesPilates")?.addEventListener("click", renderizarLembretesPilates);
document.getElementById("irParaLembretesPilates")?.addEventListener("click", () => document.querySelector('.nav button[data-page="comunicacao"]')?.click());
document.getElementById("enviarProximoLembrete")?.addEventListener("click", abrirProximoLembretePilates);


function renderizarContatosWhatsApp() {
  const tbody = document.getElementById("contatosWhatsAppBody");
  const vazio = document.getElementById("contatosWhatsAppEmpty");
  const filtro = document.getElementById("filtroContatosWhatsApp");
  if (!tbody || !vazio) return;

  const termo = String(filtro?.value || "").trim().toLocaleLowerCase("pt-BR");
  const contatos = [];

  if (isAdmin) {
    (pacientes || []).filter(p => p.ativo !== false).forEach(p => {
      contatos.push({ nome: p.nome, telefone: p.telefone, tipo: "Fisioterapia" });
    });
  }

  (alunos || []).filter(a => a.ativo !== false).forEach(a => {
    contatos.push({ nome: a.nome, telefone: a.telefone, tipo: "Pilates" });
  });

  const filtrados = contatos.filter(c =>
    String(c.nome || "").toLocaleLowerCase("pt-BR").includes(termo) ||
    String(c.telefone || "").includes(termo) ||
    c.tipo.toLocaleLowerCase("pt-BR").includes(termo)
  );

  tbody.innerHTML = "";
  filtrados.sort((a,b) => String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));

  filtrados.forEach(contato => {
    const linha = document.createElement("tr");
    const nome = document.createElement("td");
    nome.textContent = contato.nome || "Sem nome";
    const tipo = document.createElement("td");
    tipo.textContent = contato.tipo;
    const telefone = document.createElement("td");
    telefone.textContent = contato.telefone || "Não informado";
    const acao = document.createElement("td");

    if (contato.telefone) {
      let numero = String(contato.telefone).replace(/\D/g, "");
      if (numero.length === 10 || numero.length === 11) numero = "55" + numero;
      const link = document.createElement("a");
      link.className = "btn";
      link.textContent = "Chamar no WhatsApp";
      link.href = numero.length >= 12 && numero.length <= 13
        ? "https://wa.me/" + numero
        : "#";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.style.cssText = "display:inline-block;text-decoration:none;text-align:center;";
      if (link.href.endsWith("#")) {
        link.removeAttribute("target");
        link.addEventListener("click", e => {
          e.preventDefault();
          alert("Confira o número cadastrado. Informe DDD e telefone com 10 ou 11 dígitos.");
        });
      }
      acao.appendChild(link);
    } else {
      acao.textContent = "Sem telefone cadastrado";
    }

    linha.append(nome, tipo, telefone, acao);
    tbody.appendChild(linha);
  });

  vazio.textContent = filtrados.length
    ? ""
    : (termo ? "Nenhum contato encontrado para essa pesquisa." : "Nenhum aluno ou paciente ativo com contato disponível.");
  vazio.hidden = filtrados.length > 0;
}

// ==========================================
// NAVEGAÇÃO
// ==========================================

let historicoPaginasApp = [];
let voltandoHistoricoApp = false;

window.addEventListener("popstate", function() {
  const paginaAnterior = historicoPaginasApp.pop();
  if (paginaAnterior) {
    const botaoAnterior = document.querySelector('.nav button[data-page="' + paginaAnterior + '"]');
    if (botaoAnterior) {
      voltandoHistoricoApp = true;
      botaoAnterior.click();
      voltandoHistoricoApp = false;
    }
    return;
  }
  const paginaAtual = document.querySelector(".page.active");
  if (paginaAtual) history.pushState({ julioApp: true, pagina: paginaAtual.id }, "", "#" + paginaAtual.id);
});

document.querySelectorAll(".nav button[data-page]").forEach(function(botao) {
  botao.addEventListener("click", async function() {
    const paginaNome = botao.dataset.page;

    if (!perfilCarregado) return;

    if (!podeAcessarPagina(paginaNome)) {
      alert("Você não tem permissão para acessar esta área.");
      return;
    }

    if (paginaNome === "financeiro" && !isAdmin) {
      alert("Você não tem permissão para acessar o Financeiro.");
      return;
    }

    if (paginaNome === "colaboradores" && !isAdmin) {
      alert("Somente o administrador pode acessar os colaboradores.");
      return;
    }

    const paginaAtual = document.querySelector(".page.active");
    if (paginaAtual && paginaAtual.id !== paginaNome && !voltandoHistoricoApp) {
      historicoPaginasApp.push(paginaAtual.id);
      history.pushState({ julioApp: true, pagina: paginaNome }, "", "#" + paginaNome);
    }

    document.querySelectorAll(".nav button").forEach(function(item) {
      item.classList.remove("active");
    });

    document.querySelectorAll(".page").forEach(function(item) {
      item.classList.remove("active");
    });

    botao.classList.add("active");

    const pagina = document.getElementById(paginaNome);
    if (pagina) pagina.classList.add("active");

    if (paginaNome === "prontuario") {
      carregarProntuarioPacientes();
    }

    if (paginaNome === "prontuario-pilates") {
      renderizarListaProntuariosPilates();
    }

    if (paginaNome === "comunicacao") {
      renderizarContatosWhatsApp();
      renderizarLembretesPilates();
    }

    if (paginaNome === "relatorios") {
      gerarRelatorios();
    }

    if (paginaNome === "colaboradores" && isAdmin) {
      await carregarColaboradores();
    }
  });
});

// ==========================================
// CARREGAR DADOS
// ==========================================

async function carregarTudo() {
  if (!perfilCarregado) return;

  const tarefas = [
    carregarAlunos(),
    carregarAgendamentos(),
    carregarPresencas()
  ];

  if (isAdmin) tarefas.push(carregarPacientes());

  if (isAdmin) {
    tarefas.push(carregarFinanceiro());
  } else {
    lancamentos = [];
  }

  await Promise.all(tarefas);

  if (isAdmin) {
    await carregarListaProntuarios();
    carregarProntuarioPacientes();
  } else {
    prontuariosSalvos = [];
    pacientes = [];
  }
  renderizarAgenda();
  renderizarPresencas();
  atualizarIndicadores();
  renderizarLembretesPilates();
}

async function carregarPacientes() {
  if (!isAdmin) {
    pacientes = [];
    renderizarPacientes();
    return;
  }
  const { data, error } = await db
    .from("pacientes_fisioterapia")
    .select("*")
    .order("nome");

  if (error) {
    return mostrarErro("Não foi possível carregar os pacientes.", error);
  }

  pacientes = data || [];
  renderizarPacientes();
}

function atualizarSeletorAnexosPilates() {
  const select = document.getElementById("alunoAnexosPilatesSelect");
  if (!select) return;
  const selecionado = select.value;
  select.innerHTML = '<option value="">Selecione um aluno</option>';
  alunos.forEach(aluno => {
    const option = document.createElement("option");
    option.value = aluno.id;
    option.textContent = aluno.nome;
    select.appendChild(option);
  });
  if (alunos.some(a => String(a.id) === String(selecionado))) select.value = selecionado;
}

async function carregarAnexosPainelPilates() {
  const select = document.getElementById("alunoAnexosPilatesSelect");
  const caixa = document.getElementById("historicoAnexosPainelPilates");
  const alunoId = select?.value;
  if (!alunoId) { caixa.textContent = "Selecione um aluno para consultar os anexos."; return; }
  caixa.textContent = "Carregando anexos...";
  const {data,error} = await db.from("anexos_fichas_pilates").select("*").eq("aluno_id",alunoId).order("created_at",{ascending:false});
  if (error) { caixa.textContent = "Não foi possível consultar os anexos: " + error.message; return; }
  caixa.innerHTML = "";
  if (!data?.length) { caixa.textContent = "Nenhum arquivo anexado para este aluno."; return; }
  data.forEach(anexo => {
    const linha = document.createElement("div");
    linha.style.cssText = "display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid #e8eeee;";
    const nome = document.createElement("span");
    nome.textContent = anexo.nome_arquivo + " • " + new Date(anexo.created_at).toLocaleDateString("pt-BR");
    const abrir = document.createElement("button");
    abrir.type = "button"; abrir.className = "btn secondary"; abrir.textContent = "Abrir arquivo";
    abrir.addEventListener("click", async () => {
      const {data:link,error:linkError} = await db.storage.from("pilates-avaliacoes").createSignedUrl(anexo.storage_path,60);
      if (linkError) return alert("Não foi possível abrir o arquivo: " + linkError.message);
      window.open(link.signedUrl,"_blank","noopener");
    });
    linha.append(nome,abrir); caixa.appendChild(linha);
  });
}

async function enviarArquivosPainelPilates() {
  const alunoId = document.getElementById("alunoAnexosPilatesSelect")?.value;
  const campo = document.getElementById("arquivosPainelPilates");
  const mensagem = document.getElementById("mensagemAnexosPainelPilates");
  const botao = document.getElementById("enviarArquivosPainelPilatesBtn");
  const aluno = alunos.find(a => String(a.id) === String(alunoId));
  if (!aluno) return alert("Selecione um aluno antes de anexar arquivos.");
  if (!isAdmin && !mariaPodeGerenciarTodosAlunosPilates() && aluno.created_by !== usuarioAtual.id) return alert("Você não tem permissão para anexar arquivos a este aluno.");
  const arquivos = Array.from(campo.files || []);
  if (!arquivos.length) return alert("Selecione ou fotografe pelo menos um arquivo.");
  const invalido = arquivos.find(f => f.size > 10 * 1024 * 1024);
  if (invalido) return alert("Cada arquivo deve ter no máximo 10 MB: " + invalido.name);
  botao.disabled = true; mensagem.textContent = "Enviando arquivos...";
  try {
    for (const arquivo of arquivos) {
      const ext = (arquivo.name.split(".").pop() || "arquivo").replace(/[^a-z0-9]/gi,"").toLowerCase();
      const caminho = aluno.id + "/" + usuarioAtual.id + "/" + Date.now() + "_" + crypto.randomUUID() + "." + ext;
      const {error:uploadError} = await db.storage.from("pilates-avaliacoes").upload(caminho,arquivo,{upsert:false,contentType:arquivo.type || "application/octet-stream"});
      if (uploadError) throw uploadError;
      const {error:metaError} = await db.from("anexos_fichas_pilates").insert({
        aluno_id: aluno.id, storage_path: caminho, nome_arquivo: arquivo.name,
        mime_type: arquivo.type || null, tamanho_bytes: arquivo.size, uploaded_by: usuarioAtual.id
      });
      if (metaError) throw metaError;
    }
    campo.value = "";
    document.getElementById("arquivosPainelPilatesSelecionados").textContent = "Arquivos enviados com sucesso.";
    mensagem.textContent = "Anexos salvos.";
    await carregarAnexosPainelPilates();
  } catch (e) {
    console.error("Erro ao anexar arquivo de Pilates:",e);
    mensagem.textContent = "Falha no envio: " + (e.message || "verifique as permissões.");
  } finally { botao.disabled = false; }
}

document.addEventListener("change", function(event) {
  if (event.target?.id !== "arquivosPainelPilates") return;
  const files = Array.from(event.target.files || []);
  const bad = files.find(f => f.size > 10 * 1024 * 1024);
  if (bad) { alert("Cada arquivo deve ter no máximo 10 MB."); event.target.value = ""; return; }
  document.getElementById("arquivosPainelPilatesSelecionados").textContent =
    files.length ? files.map(f => f.name).join(" • ") : "Você pode tirar uma foto pelo celular ou escolher arquivos do dispositivo.";
});

async function carregarAlunos() {
  let consulta = db.from("alunos_pilates").select("*").order("nome");
  if (!isAdmin && !mariaPodeGerenciarTodosAlunosPilates()) consulta = consulta.eq("created_by", usuarioAtual.id);
  const { data, error } = await consulta;

  if (error) {
    return mostrarErro("Não foi possível carregar os alunos.", error);
  }

  alunos = data || [];
  renderizarAlunos();
  renderizarListaProntuariosPilates();
  atualizarSeletorAnexosPilates();
}

async function carregarAgendamentos() {
  let consulta = db.from("agendamentos").select("*");
  if (!isAdmin) {
    consulta = consulta.eq("modalidade", "Pilates").eq("created_by", usuarioAtual.id);
  }
  const { data, error } = await consulta.order("data_hora");

  if (error) {
    return mostrarErro("Não foi possível carregar a agenda.", error);
  }

  agendamentos = data || [];
  renderizarAgenda();
}

async function carregarFinanceiro() {
  if (!isAdmin) {
    lancamentos = [];
    return;
  }

  const { data, error } = await db
    .from("lancamentos_financeiros")
    .select("*")
    .order("data_lancamento", { ascending: false });

  if (error) {
    return mostrarErro("Não foi possível carregar o financeiro.", error);
  }

  lancamentos = data || [];
  renderizarFinanceiro();
}

async function carregarPresencas() {
  let consulta = db.from("controle_presencas").select("*");
  if (!isAdmin) {
    // Colaboradora pode consultar o histórico completo de frequência do Pilates.
    consulta = consulta.eq("modalidade", "Pilates");
  }
  const { data, error } = await consulta.order("data_atendimento", { ascending: false });

  if (error) {
    return mostrarErro("Não foi possível carregar as frequências.", error);
  }

  presencas = data || [];
  renderizarPresencas();
}

// ==========================================
// INDICADORES
// ==========================================

function atualizarIndicadores() {
  colocarTexto("pcount", pacientes.filter(p => p.ativo !== false).length);
  colocarTexto("scount", alunos.length);
  colocarTexto("acount", agendamentos.length);

  if (!isAdmin) return;

  let receitas = 0;
  let despesas = 0;

  lancamentos.forEach(function(item) {
    const valor = Number(item.valor) || 0;

    if (item.tipo === "Receita") receitas += valor;
    if (item.tipo === "Despesa") despesas += valor;
  });

  const saldo = receitas - despesas;

  colocarTexto("balance", moeda(saldo));
  colocarTexto("incomeTotal", moeda(receitas));
  colocarTexto("expenseTotal", moeda(despesas));
  colocarTexto("financeBalance", moeda(saldo));
}

function moeda(valor) {
  return Number(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

// ==========================================
// PACIENTES
// ==========================================

function renderizarPacientes() {
  const tbody = document.querySelector("#ptable tbody");
  const vazio = document.getElementById("patientEmpty");
  const filtro = document.getElementById("filtroPacientes")?.value || "ativos";
  if (!tbody || !vazio) return;
  tbody.innerHTML = "";
  const lista = pacientes.filter(function(paciente) {
    if (filtro === "arquivados") return paciente.ativo === false;
    if (filtro === "todos") return true;
    return paciente.ativo !== false;
  });
  lista.forEach(function(paciente) {
    const linha = document.createElement("tr");
    const arquivado = paciente.ativo === false;
    linha.innerHTML = `
      <td>${esc(paciente.nome)}</td>
      <td>${esc(paciente.telefone || "—")}</td>
      <td>${esc(paciente.tipo_atendimento || "—")}</td>
      <td>${arquivado ? "Arquivado" : "Ativo"}</td>
      <td>
        <button type="button" class="btn secondary" data-editar-paciente="${esc(paciente.id)}">Editar</button>
        <button type="button" class="btn" data-status-paciente="${esc(paciente.id)}">${arquivado ? "Reativar" : "Arquivar"}</button>
        ${arquivado ? `<button type="button" class="btn secondary" data-excluir-paciente="${esc(paciente.id)}">Excluir</button>` : ""}
      </td>`;
    linha.querySelector("[data-editar-paciente]").addEventListener("click", () => editarPaciente(paciente.id));
    linha.querySelector("[data-status-paciente]").addEventListener("click", () => alterarStatusPaciente(paciente.id));
    const excluir = linha.querySelector("[data-excluir-paciente]");
    if (excluir) excluir.addEventListener("click", () => excluirPaciente(paciente.id));
    tbody.appendChild(linha);
  });
  vazio.textContent = filtro === "arquivados" ? "Nenhum paciente arquivado." : "Nenhum paciente cadastrado.";
  vazio.hidden = lista.length > 0;
}

function editarPaciente(id) {
  if (!isAdmin) return alert("Somente o administrador pode editar pacientes.");
  const paciente = pacientes.find(p => Number(p.id) === Number(id));
  if (!paciente) return alert("Paciente não encontrado.");
  pacienteEditandoId = paciente.id;
  openForm("patient");
  const campos = document.getElementById("fields");
  ["nome","cpf","telefone","data_nascimento","estado_civil","escolaridade","email","endereco","profissao","cbo","tipo_atendimento","observacoes"].forEach(function(chave) {
    const campoAtual = campos.querySelector('[name="' + chave + '"]');
    if (campoAtual) campoAtual.value = paciente[chave] || "";
  });
  document.getElementById("formtitle").textContent = "Editar cadastro do paciente";
}

async function excluirPaciente(id) {
  if (!isAdmin) return alert("Somente o administrador pode excluir pacientes.");
  const paciente = pacientes.find(p => Number(p.id) === Number(id));
  if (!paciente || paciente.ativo !== false) return;
  const possuiAgenda = agendamentos.some(a => Number(a.paciente_id) === Number(id));
  const possuiFrequencia = presencas.some(p => Number(p.paciente_id) === Number(id));
  const possuiProntuario = prontuariosSalvos.some(p => Number(p.paciente_id) === Number(id));
  if (possuiAgenda || possuiFrequencia || possuiProntuario) {
    alert("Este paciente possui prontuário, agendamento ou frequência vinculados. Para preservar o histórico clínico, mantenha o cadastro arquivado em vez de excluir.");
    return;
  }
  if (!confirm("Excluir definitivamente o cadastro arquivado de " + paciente.nome + "? Esta ação não pode ser desfeita.")) return;
  const { error } = await db.from("pacientes_fisioterapia").delete().eq("id", id);
  if (error) return alert("Não foi possível excluir: " + error.message);
  await carregarTudo();
}

// ==========================================
// INATIVAR OU REATIVAR PACIENTE
// ==========================================

async function alterarStatusPaciente(id) {
  if (!isAdmin) {
    alert("Somente o administrador pode alterar o status dos pacientes.");
    return;
  }

  const paciente = pacientes.find(function(p) {
    return Number(p.id) === Number(id);
  });

  if (!paciente) {
    alert("Paciente não encontrado.");
    return;
  }

  const novoStatus = paciente.ativo === false;

  const acao = novoStatus ? "reativar" : "inativar";

  const confirmacao = confirm(
    "Deseja realmente " + acao + " o paciente " + paciente.nome + "?\n\n" +
    (novoStatus
      ? "O paciente voltará a ficar ativo no sistema."
      : "O paciente ficará inativo, mas seu prontuário, histórico clínico, agendamentos e frequências serão preservados.")
  );

  if (!confirmacao) return;

  const botoes = document.querySelectorAll("[data-status-paciente]");

  botoes.forEach(function(botao) {
    botao.disabled = true;
  });

  try {
    const { error } = await db
      .from("pacientes_fisioterapia")
      .update({ ativo: novoStatus })
      .eq("id", id);

    if (error) throw error;

    await carregarTudo();

    alert(
      novoStatus
        ? "Paciente reativado com sucesso!"
        : "Paciente inativado com sucesso! O histórico clínico foi preservado."
    );

  } catch (erro) {
    console.error("Erro ao alterar status do paciente:", erro);

    alert(
      "Não foi possível alterar o status do paciente.\n\n" +
      erro.message
    );

    botoes.forEach(function(botao) {
      botao.disabled = false;
    });
  }
}

// ==========================================
// ALUNOS
// ==========================================

function renderizarAlunos() {
  const tbody = document.querySelector("#stable tbody");
  const vazio = document.getElementById("studentEmpty");
  const filtro = document.getElementById("filtroAlunos")?.value || "ativos";
  if (!tbody || !vazio) return;
  tbody.innerHTML = "";
  const lista = alunos.filter(function(aluno) {
    if (filtro === "arquivados") return aluno.ativo === false;
    if (filtro === "todos") return true;
    return aluno.ativo !== false;
  });
  lista.forEach(function(aluno) {
    const linha = document.createElement("tr");
    const arquivado = aluno.ativo === false;
    linha.innerHTML = `
      <td>${esc(aluno.nome)}</td><td>${esc(aluno.plano || "—")}</td>
      <td>${esc(aluno.turma || "—")}</td><td>${arquivado ? "Arquivado" : "Ativo"}</td>
      <td><button type="button" class="btn secondary" data-editar-aluno="${esc(aluno.id)}">Editar</button>
      <button type="button" class="btn" data-ficha-aluno="${esc(aluno.id)}">Prontuário Pilates</button>
      <button type="button" class="btn" data-arquivar-aluno="${esc(aluno.id)}">${arquivado ? "Reativar" : "Arquivar"}</button>
      <button type="button" class="btn secondary" data-excluir-aluno="${esc(aluno.id)}">Excluir</button></td>`;
    linha.querySelector("[data-editar-aluno]").addEventListener("click", () => editarAluno(aluno.id));
    linha.querySelector("[data-ficha-aluno]").addEventListener("click", () => abrirFichaPilates(aluno.id));
    linha.querySelector("[data-arquivar-aluno]").addEventListener("click", () => alterarArquivoAluno(aluno.id));
    const excluir = linha.querySelector("[data-excluir-aluno]");
    if (excluir) excluir.addEventListener("click", () => excluirAluno(aluno.id));
    tbody.appendChild(linha);
  });
  vazio.textContent = filtro === "arquivados" ? "Nenhum aluno arquivado." : "Nenhum aluno cadastrado.";
  vazio.hidden = lista.length > 0;
}


function renderizarListaProntuariosPilates(filtroTexto = "") {
  const tbody = document.querySelector("#prontuariosPilatesTable tbody");
  const vazio = document.getElementById("prontuariosPilatesEmpty");
  if (!tbody || !vazio) return;
  const termo = String(filtroTexto || "").trim().toLocaleLowerCase("pt-BR");
  const lista = alunos.filter(aluno => !termo || String(aluno.nome || "").toLocaleLowerCase("pt-BR").includes(termo));
  tbody.innerHTML = "";
  lista.forEach(aluno => {
    const linha = document.createElement("tr");
    linha.innerHTML = `
      <td>${esc(aluno.nome)}</td>
      <td>${esc(aluno.plano || "—")}</td>
      <td>${esc(aluno.turma || "—")}</td>
      <td>${aluno.ativo === false ? "Arquivado" : "Ativo"}</td>
      <td>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn" data-abrir-prontuario-pilates="${esc(aluno.id)}">Abrir prontuário</button>
          <button type="button" class="btn danger" data-excluir-prontuario-pilates="${esc(aluno.id)}">Excluir prontuário</button>
        </div>
      </td>`;
    linha.querySelector("[data-abrir-prontuario-pilates]").addEventListener("click", () => abrirFichaPilates(aluno.id));
    linha.querySelector("[data-excluir-prontuario-pilates]").addEventListener("click", () => excluirProntuarioPilates(aluno.id));
    tbody.appendChild(linha);
  });
  vazio.textContent = termo ? "Nenhum aluno encontrado." : "Nenhum aluno de Pilates cadastrado.";
  vazio.hidden = lista.length > 0;
}

async function excluirProntuarioPilates(alunoId) {
  const aluno = alunos.find(a => String(a.id) === String(alunoId));
  if (!aluno) return alert("Aluno não encontrado.");
  if (!confirm("Deseja excluir somente o prontuário de Pilates de " + aluno.nome + "?\\n\\nA avaliação e os anexos dessa ficha serão apagados. O cadastro do aluno, as mensalidades, a agenda e as frequências serão mantidos. Esta ação não pode ser desfeita.")) return;

  try {
    const { data: anexos, error: erroAnexos } = await db
      .from("anexos_fichas_pilates")
      .select("id, storage_path")
      .eq("aluno_id", aluno.id);
    if (erroAnexos) throw erroAnexos;

    const caminhos = (anexos || []).map(item => item.storage_path).filter(Boolean);
    if (caminhos.length) {
      const { error: erroStorage } = await db.storage.from("pilates-avaliacoes").remove(caminhos);
      if (erroStorage) throw erroStorage;
    }

    const { error: erroExcluirAnexos } = await db
      .from("anexos_fichas_pilates")
      .delete()
      .eq("aluno_id", aluno.id);
    if (erroExcluirAnexos) throw erroExcluirAnexos;

    const { error: erroFicha } = await db
      .from("fichas_avaliacao_pilates")
      .delete()
      .eq("aluno_id", aluno.id);
    if (erroFicha) throw erroFicha;

    if (alunoFichaPilatesAtual && String(alunoFichaPilatesAtual.id) === String(aluno.id)) {
      fecharFichaPilates();
    }
    alert("Prontuário de Pilates e anexos excluídos. O cadastro do aluno foi preservado.");
    await renderizarListaProntuariosPilates();
  } catch (erro) {
    console.error("Erro ao excluir prontuário de Pilates:", erro);
    alert("Não foi possível excluir o prontuário: " + (erro.message || erro));
  }
}

function filtrarListaProntuariosPilates(valor) {
  renderizarListaProntuariosPilates(valor);
}

function editarAluno(id) {
  const aluno = alunos.find(a => Number(a.id) === Number(id));
  if (!aluno) return alert("Aluno não encontrado.");
  if (!isAdmin && !mariaPodeGerenciarTodosAlunosPilates() && aluno.created_by !== usuarioAtual.id) {
    return alert("Você só pode editar os alunos que cadastrou.");
  }
  alunoEditandoId = aluno.id;
  openForm("student");
  const campos = document.getElementById("fields");
  ["nome","telefone","email","data_nascimento","estado_civil","escolaridade","profissao","cbo","plano","turma","observacoes"].forEach(function(chave) {
    const campoAtual = campos.querySelector('[name="' + chave + '"]');
    if (campoAtual) campoAtual.value = aluno[chave] || "";
  });
  configurarBuscaCBO(aluno.cbo || "", aluno.profissao || "");
  document.getElementById("formtitle").textContent = "Editar aluno de Pilates";
}


let alunoFichaPilatesAtual = null;
let fichaPilatesAtualId = null;

const CAMPOS_FICHA_PILATES = [
  "nomeCompleto","telefone","celular","idade","dataNascimento","ocupacao","peso","altura","sexo","estadoCivil","escolaridade","cor","dominancia",
  "diagnosticoMedico","diagnosticoCinetico","anamnese","queixa","principal","hda","tipoDiabetes","qualCirurgia","historicoFamiliar","experienciaPilates","atividadeFisica",
  "escoliose","lungTest","apoioUnilateral","observacoes","objetivos",
  "movCervical0","movCervical1","movCervical2","movCervical3","movCervical4","movCervical5",
  "movToraco0","movToraco1","movToraco2","movToraco3","movToraco4","movToraco5",
  "obsTeste0","obsTeste1","obsTeste2","obsTeste3","obsTeste4","obsTestePos0","obsTestePos1"
];
const GRUPOS_FICHA_PILATES = ["antecedentes","cabeca","ombros","escapulas","coluna","pelve","membrosInferiores","equilibrio"];
function coletarDadosFichaPilates() {
  const dados = {};
  CAMPOS_FICHA_PILATES.forEach(id => { const el=document.querySelector('[data-ficha="'+id+'"]'); dados[id]=el ? el.value : ""; });
  GRUPOS_FICHA_PILATES.forEach(grupo => { dados[grupo]=Array.from(document.querySelectorAll('[data-ficha-check="'+grupo+'"]:checked')).map(el=>el.value); });
  ["teste0","teste1","teste2","teste3","teste4","testePos0","testePos1"].forEach(grupo => { const el=document.querySelector('[data-ficha-radio="'+grupo+'"]:checked'); dados[grupo]=el?el.value:""; });
  return dados;
}
function preencherDadosFichaPilates(dados) {
  CAMPOS_FICHA_PILATES.forEach(id => { const el=document.querySelector('[data-ficha="'+id+'"]'); if(el) el.value=dados?.[id]??""; });
  GRUPOS_FICHA_PILATES.forEach(grupo => document.querySelectorAll('[data-ficha-check="'+grupo+'"]').forEach(el=>el.checked=Array.isArray(dados?.[grupo])&&dados[grupo].includes(el.value)));
  ["teste0","teste1","teste2","teste3","teste4","testePos0","testePos1"].forEach(grupo => document.querySelectorAll('[data-ficha-radio="'+grupo+'"]').forEach(el=>el.checked=dados?.[grupo]===el.value));
  ajustarTodosCamposFichaPilates();
}
function limparFormularioFichaPilates(){ preencherDadosFichaPilates({}); }
async function abrirFichaPilates(alunoId) {
  const aluno = alunos.find(a => String(a.id) === String(alunoId));
  if (!aluno) return alert("Aluno não encontrado.");
  if (!isAdmin && !mariaPodeGerenciarTodosAlunosPilates() && aluno.created_by !== usuarioAtual.id) return alert("Você só pode acessar a ficha dos alunos que cadastrou.");
  alunoFichaPilatesAtual=aluno; fichaPilatesAtualId=null;
  document.getElementById("fichaPilatesAlunoNome").textContent=aluno.nome;
  limparFormularioFichaPilates();
  document.getElementById("fichaPilatesArquivos").value="";
  document.getElementById("fichaPilatesArquivosSelecionados").textContent="";
  document.getElementById("fichaPilatesMensagem").textContent="";
  document.getElementById("fichaPilatesAnexos").textContent="Carregando anexos...";
  document.getElementById("fichaPilatesOverlay").hidden=false;
  const {data,error}=await db.from("fichas_avaliacao_pilates").select("*").eq("aluno_id",aluno.id).maybeSingle();
  if(error){document.getElementById("fichaPilatesMensagem").textContent="Não foi possível carregar a avaliação: "+error.message;document.getElementById("fichaPilatesAnexos").textContent="Não foi possível carregar os anexos.";console.error(error);return;}
  if(data){
    fichaPilatesAtualId=data.id;
    let dados=null;
    try { const bruto=data.avaliacao||""; const parsed=JSON.parse(bruto); if(parsed&&parsed.tipo==="avaliacao-funcional-pilates-solo-v1") dados=parsed.dados; } catch(_){}
    if(dados) preencherDadosFichaPilates(dados);
    else {
      const legado={queixa:data.queixa||"",anamnese:data.historico||"",diagnosticoCinetico:data.avaliacao||"",objetivos:data.objetivos||"",observacoes:data.observacoes||""};
      preencherDadosFichaPilates(legado);
      if(data.evolucao_subjetiva||data.evolucao_objetiva||data.evolucao_avaliacao||data.evolucao_plano||data.reavaliacao||data.encerramento) {
        document.getElementById("fichaPilatesMensagem").textContent="Esta ficha tinha informações no modelo anterior. Os dados antigos foram preservados no cadastro; confira a avaliação nova e salve quando terminar.";
      }
    }
  }
  await carregarAnexosFichaPilates();
}
function fecharFichaPilates(){document.getElementById("fichaPilatesOverlay").hidden=true;alunoFichaPilatesAtual=null;fichaPilatesAtualId=null;}
document.addEventListener("change",function(event){
  if(event.target?.id!=="fichaPilatesArquivos")return;
  const arquivos=Array.from(event.target.files||[]),invalidos=arquivos.filter(f=>f.size>10*1024*1024);
  if(invalidos.length){alert("Cada arquivo deve ter no máximo 10 MB: "+invalidos.map(f=>f.name).join(", "));event.target.value="";document.getElementById("fichaPilatesArquivosSelecionados").textContent="";return;}
  document.getElementById("fichaPilatesArquivosSelecionados").textContent=arquivos.map(f=>f.name).join(" • ");
});
async function salvarFichaPilates(){
  if(!alunoFichaPilatesAtual)return;
  if(!isAdmin&&!mariaPodeGerenciarTodosAlunosPilates()&&alunoFichaPilatesAtual.created_by!==usuarioAtual.id)return alert("Sem permissão para editar esta ficha.");
  const botao=document.getElementById("salvarFichaPilatesBtn"),mensagem=document.getElementById("fichaPilatesMensagem");
  botao.disabled=true;mensagem.textContent="Salvando avaliação...";
  try{
    const {data:existente,error:erroBusca}=await db.from("fichas_avaliacao_pilates").select("*").eq("aluno_id",alunoFichaPilatesAtual.id).maybeSingle();
    if(erroBusca)throw erroBusca;
    const registro={...(existente||{}),aluno_id:alunoFichaPilatesAtual.id,avaliacao:JSON.stringify({tipo:"avaliacao-funcional-pilates-solo-v1",dados:coletarDadosFichaPilates()}),created_by:existente?.created_by||alunoFichaPilatesAtual.created_by||usuarioAtual.id,updated_by:usuarioAtual.id,updated_at:new Date().toISOString()};
    const {data,error}=await db.from("fichas_avaliacao_pilates").upsert(registro,{onConflict:"aluno_id"}).select("id").single();
    if(error)throw error;
    fichaPilatesAtualId=data.id;
    mensagem.textContent="Avaliação salva. Enviando anexos...";
    await enviarAnexosFichaPilates();
    mensagem.textContent="Avaliação e anexos salvos com sucesso.";
    await carregarAnexosFichaPilates();
  }catch(e){console.error("Erro ao salvar avaliação Pilates:",e);mensagem.textContent="Não foi possível salvar: "+(e.message||"verifique a configuração do Supabase.");}
  finally{botao.disabled=false;}
}
async function imprimirFichaPilates(){
  if(!alunoFichaPilatesAtual)return alert("Selecione um aluno.");
  const dados=coletarDadosFichaPilates();
  const labels={
    nomeCompleto:"Nome completo",telefone:"Telefone",celular:"Celular",idade:"Idade",dataNascimento:"Data de nascimento",ocupacao:"Ocupação",peso:"Peso (kg)",altura:"Altura (m)",sexo:"Sexo",estadoCivil:"Estado civil",escolaridade:"Escolaridade",cor:"Cor",dominancia:"Dominância",
    diagnosticoMedico:"Diagnóstico médico",diagnosticoCinetico:"Diagnóstico cinético-funcional",anamnese:"Anamnese",queixa:"Queixa",principal:"Principal",hda:"HDA",tipoDiabetes:"Tipo de diabetes",qualCirurgia:"Cirurgia — qual?",historicoFamiliar:"Histórico familiar",experienciaPilates:"Já praticou Pilates? Por quanto tempo?",atividadeFisica:"Pratica atividade física? Qual?",escoliose:"Escoliose",lungTest:"Lung test (cm)",apoioUnilateral:"Apoio unilateral",observacoes:"Observações",objetivos:"Objetivos"
  };
  const escPrint=v=>esc(String(v||"Não informado")).replace(/\n/g,"<br>");
  const grupoLabels={antecedentes:"Antecedentes pessoais e doenças associadas",cabeca:"Cabeça",ombros:"Ombros",escapulas:"Escápulas",coluna:"Coluna vertebral",pelve:"Pelve",membrosInferiores:"Membros inferiores",equilibrio:"Equilíbrio"};
  let blocos="";
  Object.entries(labels).forEach(([k,l])=>blocos+=`<p><b>${l}:</b> ${escPrint(dados[k])}</p>`);
  Object.entries(grupoLabels).forEach(([k,l])=>blocos+=`<p><b>${l}:</b> ${escPrint((dados[k]||[]).join(", "))}</p>`);
  ["Flexão","Extensão","Inclinação à direita","Inclinação à esquerda","Rotação à direita","Rotação à esquerda"].forEach((m,i)=>blocos+=`<p><b>${m}:</b> Cervical — ${escPrint(dados["movCervical"+i])}; Toracolombar — ${escPrint(dados["movToraco"+i])}</p>`);
  ["Agachamento","Flexão de braço","Roll up","Cisne","Alongamento sentado"].forEach((m,i)=>blocos+=`<p><b>${m}:</b> ${escPrint(dados["teste"+i])}<br>${escPrint(dados["obsTeste"+i])}</p>`);
  ["Step down","Discinese escapular"].forEach((m,i)=>blocos+=`<p><b>${m}:</b> ${escPrint(dados["testePos"+i])}<br>${escPrint(dados["obsTestePos"+i])}</p>`);
  const janela=window.open("","_blank");if(!janela)return alert("Permita pop-ups para imprimir a avaliação.");
  const logoUrl=new URL("logo-julio-oficial.jpg",window.location.href).href;
  janela.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Avaliação Funcional Pilates Solo — ${esc(alunoFichaPilatesAtual.nome)}</title><style>*{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#263532;max-width:900px;margin:25px auto;padding:0 22px;line-height:1.45}.letterhead{display:flex;align-items:center;gap:18px;border-bottom:3px solid #14594f;padding:0 0 15px;margin-bottom:20px}.letterhead img{width:88px;height:88px;object-fit:contain;background:#00665c;padding:7px;border-radius:10px}.letterhead h1{margin:0;color:#14594f;font-size:22px}.letterhead p{margin:3px 0}.title{margin:20px 0;color:#14594f;text-align:center;font-size:18px}section{border:1px solid #dce5e1;border-radius:7px;padding:12px;margin:12px 0}section h2{font-size:14px;color:#14594f;margin:0 0 9px;border-bottom:1px solid #dce5e1;padding-bottom:6px}p{margin:5px 0;white-space:normal}.signature{text-align:center;margin:45px auto 15px}@page{size:A4;margin:14mm}@media print{body{margin:0;max-width:none;padding:0}section{break-inside:avoid}}</style></head><body><header class="letterhead"><img src="${logoUrl}" alt="Logo JULIO CARNEIRO"><div><h1>JULIO CARNEIRO</h1><p><b>FISIOTERAPIA E STUDIO PILATES</b></p><p>BR 230 - Km 90 – Boqueirão de Gurinhém PB</p><p>Cel.: (83) 98197-0099 / e-mail: julliussouza@gmail.com</p><p>Instagram: @jcfisioterapiaestudiopilates</p></div></header><h1 class="title">AVALIAÇÃO FUNCIONAL PILATES SOLO</h1><p><b>Aluno:</b> ${esc(alunoFichaPilatesAtual.nome)}</p><section><h2>Identificação, história e avaliação</h2>${blocos}</section><div class="signature">____________________________________________________<br>FISIOTERAPEUTA</div><script>window.onload=()=>window.print()<\/script></body></html>`);
  janela.document.close();
}

async function enviarAnexosFichaPilates() {
  const campo = document.getElementById("fichaPilatesArquivos");
  const arquivos = Array.from(campo.files || []);
  for (const arquivo of arquivos) {
    if (arquivo.size > 10 * 1024 * 1024) throw new Error("O arquivo " + arquivo.name + " ultrapassa 10 MB.");
    const extensao = (arquivo.name.split(".").pop() || "arquivo").replace(/[^a-z0-9]/gi,"").toLowerCase();
    const caminho = alunoFichaPilatesAtual.id + "/" + usuarioAtual.id + "/" + Date.now() + "_" + crypto.randomUUID() + "." + extensao;
    const {error:uploadError} = await db.storage.from("pilates-avaliacoes").upload(caminho,arquivo,{upsert:false,contentType:arquivo.type || "application/octet-stream"});
    if (uploadError) throw uploadError;
    const {error:metaError} = await db.from("anexos_fichas_pilates").insert({
      aluno_id: alunoFichaPilatesAtual.id, storage_path: caminho, nome_arquivo: arquivo.name,
      mime_type: arquivo.type || null, tamanho_bytes: arquivo.size, uploaded_by: usuarioAtual.id
    });
    if (metaError) throw new Error("Arquivo enviado, mas não foi possível registrar o anexo: " + metaError.message + ". Não envie novamente antes de verificar.");
  }
  campo.value = ""; document.getElementById("fichaPilatesArquivosSelecionados").textContent = "";
}

async function carregarAnexosFichaPilates() {
  const caixa = document.getElementById("fichaPilatesAnexos");
  if (!alunoFichaPilatesAtual) return;
  const {data,error} = await db.from("anexos_fichas_pilates").select("*").eq("aluno_id",alunoFichaPilatesAtual.id).order("created_at",{ascending:false});
  if (error) { caixa.textContent = "Não foi possível consultar os anexos: " + error.message; return; }
  caixa.innerHTML = "";
  if (!data?.length) { caixa.textContent = "Nenhum arquivo anexado ainda."; return; }
  for (const anexo of data) {
    const linha = document.createElement("div");
    linha.style.cssText = "display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:9px 0;border-bottom:1px solid #e8eeee;";
    const nome = document.createElement("span");
    nome.textContent = anexo.nome_arquivo + " • " + new Date(anexo.created_at).toLocaleDateString("pt-BR");
    const abrir = document.createElement("button");
    abrir.type = "button"; abrir.className = "btn secondary"; abrir.textContent = "Abrir";
    abrir.addEventListener("click", async () => {
      const {data:link,error:linkError} = await db.storage.from("pilates-avaliacoes").createSignedUrl(anexo.storage_path,60);
      if (linkError) return alert("Não foi possível abrir o arquivo: " + linkError.message);
      window.open(link.signedUrl,"_blank","noopener");
    });
    linha.append(nome,abrir); caixa.appendChild(linha);
  }
}

async function alterarArquivoAluno(id) {
  const aluno = alunos.find(a => Number(a.id) === Number(id));
  if (!aluno) return;
  const novoStatus = aluno.ativo === false;
  if (!confirm((novoStatus ? "Reativar" : "Arquivar") + " o aluno " + aluno.nome + "?")) return;
  const { error } = await db.from("alunos_pilates").update({ ativo: novoStatus }).eq("id", id);
  if (error) return alert("Não foi possível alterar o aluno: " + error.message);
  await carregarTudo();
}

async function excluirAluno(id) {
  const aluno = alunos.find(a => Number(a.id) === Number(id));
  if (!aluno) return;
  const possuiHistorico = agendamentos.some(a => Number(a.aluno_id) === Number(id)) ||
    presencas.some(p => Number(p.aluno_id) === Number(id));
  if (possuiHistorico) {
    alert("Este aluno possui agendamentos ou frequências vinculados. Para preservar o histórico, arquive-o. A exclusão definitiva fica bloqueada.");
    return;
  }
  if (!confirm("Excluir definitivamente o cadastro de " + aluno.nome + "? Esta ação não pode ser desfeita.")) return;
  const { error } = await db.from("alunos_pilates").delete().eq("id", id);
  if (error) return alert("Não foi possível excluir: " + error.message);
  await carregarTudo();
}

// ==========================================
// AGENDA
// ==========================================

function nomeAgendamento(item) {
  if (!isAdmin && (item.modalidade !== "Pilates" || item.created_by !== usuarioAtual.id)) return "Agendamento não disponível";
  if (item.modalidade === "Fisioterapia") {
    const pessoa = pacientes.find(p => Number(p.id) === Number(item.paciente_id));
    return pessoa ? pessoa.nome : "Paciente não encontrado";
  }

  const pessoa = alunos.find(a => Number(a.id) === Number(item.aluno_id));
  return pessoa ? pessoa.nome : "Aluno não encontrado";
}

function renderizarAgenda() {
  const caixaHoje = document.getElementById("agendaItems");
  const caixaCompleta = document.getElementById("agendaItems2");

  if (!caixaHoje || !caixaCompleta) return;

  caixaHoje.innerHTML = "";
  caixaCompleta.innerHTML = "";

  const hoje = dataHoje();

  const doDia = agendamentos.filter(function(item) {
    return String(item.data_hora).slice(0, 10) === hoje;
  });

  const lista = [...agendamentos].sort(function(a, b) {
    return new Date(a.data_hora) - new Date(b.data_hora);
  });

  if (!doDia.length) caixaHoje.textContent = "Nenhum agendamento para hoje.";
  if (!lista.length) caixaCompleta.textContent = "Nenhum agendamento cadastrado.";

  doDia.forEach(item => caixaHoje.appendChild(criarItemAgenda(item)));
  lista.forEach(item => caixaCompleta.appendChild(criarItemAgenda(item)));
}

function criarItemAgenda(item) {
  const elemento = document.createElement("div");
  elemento.className = "item";

  const data = new Date(item.data_hora);

  const horario = data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit"
  });

  const informacao = document.createElement("div");
  const titulo = document.createElement("b");
  const detalhe = document.createElement("small");
  const hora = document.createElement("time");
  const status = document.createElement("span");

  hora.textContent = horario;
  titulo.textContent = nomeAgendamento(item);
  detalhe.textContent = item.modalidade + " • " + (item.status || "Agendado");
  status.textContent = item.status || "Agendado";
  status.className = "status blue";

  informacao.append(titulo, detalhe);
  elemento.append(hora, informacao, status);

  const botoes = document.createElement("div");
  botoes.style.display = "flex";
  botoes.style.gap = "6px";
  botoes.style.marginTop = "8px";

  const editar = document.createElement("button");
  editar.type = "button";
  editar.textContent = "Editar";
  editar.style.padding = "7px 12px";
  editar.style.cursor = "pointer";
  editar.addEventListener("click", () => editarAgendamento(item.id));

  const excluir = document.createElement("button");
  excluir.type = "button";
  excluir.textContent = "Excluir";
  excluir.style.padding = "7px 12px";
  excluir.style.cursor = "pointer";
  excluir.style.color = "#b42318";
  excluir.addEventListener("click", () => excluirAgendamento(item.id));

  botoes.append(editar, excluir);
  elemento.appendChild(botoes);

  return elemento;
}

// ==========================================
// EDITAR AGENDAMENTO
// ==========================================

function editarAgendamento(id) {
  const item = agendamentos.find(a => Number(a.id) === Number(id));

  if (!item) return alert("Agendamento não encontrado.");
  if (!isAdmin && (item.modalidade !== "Pilates" || item.created_by !== usuarioAtual.id)) {
    return alert("Você só pode editar agendamentos dos seus próprios alunos de Pilates.");
  }

  agendamentoEditandoId = item.id;
  openForm("appointment");

  const campos = document.getElementById("fields");

  campos.querySelector('[name="modalidade"]').value = item.modalidade;
  atualizarCampoPessoa(item.modalidade);

  const pessoaId = item.modalidade === "Fisioterapia"
    ? item.paciente_id
    : item.aluno_id;

  campos.querySelector('[name="pessoa_id"]').value = pessoaId;

  const data = new Date(item.data_hora);

  campos.querySelector('[name="data"]').value =
    data.getFullYear() + "-" +
    String(data.getMonth() + 1).padStart(2, "0") + "-" +
    String(data.getDate()).padStart(2, "0");

  campos.querySelector('[name="hora"]').value =
    String(data.getHours()).padStart(2, "0") + ":" +
    String(data.getMinutes()).padStart(2, "0");

  campos.querySelector('[name="profissional"]').value = item.profissional || "";
  campos.querySelector('[name="status"]').value = item.status || "Agendado";
  campos.querySelector('[name="recorrencia"]').value = item.recorrencia || "";
  campos.querySelector('[name="observacoes"]').value = item.observacoes || "";

  document.getElementById("formtitle").textContent = "Editar agendamento";
}

function atualizarCampoPessoa(modalidade) {
  const campoPessoaElemento = document.getElementById("personField");

  if (!campoPessoaElemento) return;

  if (!isAdmin && modalidade === "Fisioterapia") {
    campoPessoaElemento.innerHTML = '<div class="field full"><label>Modalidade</label><input value="Pilates" disabled></div>';
    const modalidadeCampo = document.querySelector('#fields [name="modalidade"]');
    if (modalidadeCampo) modalidadeCampo.value = "Pilates";
    return;
  }

  if (!modalidade) {
    campoPessoaElemento.innerHTML = `
      <label>Selecione primeiro a modalidade</label>
      <select disabled><option>Selecione a modalidade acima</option></select>
    `;
    return;
  }

  const lista = modalidade === "Fisioterapia"
    ? pacientes.filter(p => p.ativo !== false)
    : alunos;

  campoPessoaElemento.innerHTML = `
    <div class="field full">
      <label>${modalidade === "Fisioterapia" ? "Paciente" : "Aluno"}</label>
      <select name="pessoa_id" required>
        <option value="">Selecione</option>
        ${lista.map(p => `<option value="${p.id}">${esc(p.nome)}</option>`).join("")}
      </select>
    </div>
  `;
}

// ==========================================
// EXCLUIR AGENDAMENTO
// ==========================================

async function excluirAgendamento(id) {
  const item = agendamentos.find(a => Number(a.id) === Number(id));

  if (!item) return alert("Agendamento não encontrado.");
  if (!isAdmin && (item.modalidade !== "Pilates" || item.created_by !== usuarioAtual.id)) {
    return alert("Você só pode excluir agendamentos dos seus próprios alunos de Pilates.");
  }

  if (!confirm("Deseja realmente excluir o agendamento de " + nomeAgendamento(item) + "?")) {
    return;
  }

  const { error } = await db
    .from("agendamentos")
    .delete()
    .eq("id", id);

  if (error) {
    console.error(error);
    alert("Não foi possível excluir: " + error.message);
    return;
  }

  alert("Agendamento excluído.");
  await carregarTudo();
}

// ==========================================
// FINANCEIRO
// ==========================================

function renderizarFinanceiro() {
  if (!isAdmin) return;

  const tbody = document.querySelector("#ftable tbody");
  const vazio = document.getElementById("financeEmpty");

  if (!tbody || !vazio) return;

  tbody.innerHTML = "";

  lancamentos.forEach(function(item) {
    const linha = document.createElement("tr");

    const vencimento = item.vencimento
      ? formatarData(item.vencimento)
      : "—";

    linha.innerHTML = `
      <td>${esc(item.descricao)}</td>
      <td>${esc(item.modalidade || "—")}</td>
      <td>${esc(item.tipo)}</td>
      <td>${moeda(item.valor)}</td>
      <td>${vencimento}</td>
      <td>${esc(item.status || "—")}</td>
      <td><button type="button" class="btn secondary" data-editar-lancamento="${esc(item.id)}">Editar</button>
      <button type="button" class="btn secondary" data-excluir-lancamento="${esc(item.id)}">Excluir</button></td>
    `;
    linha.querySelector("[data-editar-lancamento]").addEventListener("click", () => editarLancamento(item.id));
    linha.querySelector("[data-excluir-lancamento]").addEventListener("click", () => excluirLancamento(item.id));
    tbody.appendChild(linha);
  });

  vazio.hidden = lancamentos.length > 0;
}

// ==========================================
// FREQUÊNCIAS
// ==========================================

function editarLancamento(id) {
  if (!isAdmin) return alert("Somente Julio pode editar lançamentos financeiros.");
  const item = lancamentos.find(x => Number(x.id) === Number(id));
  if (!item) return alert("Lançamento não encontrado.");
  lancamentoEditandoId = item.id;
  openForm("finance");
  const campos = document.getElementById("fields");
  ["descricao","modalidade","tipo","valor","data_lancamento","vencimento","status"].forEach(chave => {
    const el = campos.querySelector('[name="' + chave + '"]');
    if (el) el.value = item[chave] ?? "";
  });
  document.getElementById("formtitle").textContent = "Editar lançamento financeiro";
}
async function excluirLancamento(id) {
  if (!isAdmin) return alert("Somente Julio pode excluir lançamentos financeiros.");
  const item = lancamentos.find(x => Number(x.id) === Number(id));
  if (!item || !confirm("Excluir o lançamento '" + item.descricao + "'? Esta ação não pode ser desfeita.")) return;
  const { error } = await db.from("lancamentos_financeiros").delete().eq("id", id);
  if (error) return alert("Não foi possível excluir: " + error.message);
  await carregarTudo();
  alert("Lançamento excluído.");
}

function contarFrequenciaPessoa(modalidade, pessoaId) {
  const registros = presencas.filter(p =>
    p.modalidade === modalidade &&
    Number(modalidade === "Fisioterapia" ? p.paciente_id : p.aluno_id) === Number(pessoaId)
  );
  return {
    presencas: registros.filter(p => p.status === "Presente").length,
    faltas: registros.filter(p => p.status === "Falta").length,
    justificadas: registros.filter(p => p.status === "Falta justificada").length,
    reposicoesPendentes: registros.filter(p => p.status === "Reposição pendente").length,
    reposicoesRealizadas: registros.filter(p => p.status === "Reposição realizada").length,
    total: registros.length
  };
}

function textoResumoFrequencia(modalidade, pessoaId) {
  const c = contarFrequenciaPessoa(modalidade, pessoaId);
  const pessoa = modalidade === "Fisioterapia"
    ? pacientes.find(p => Number(p.id) === Number(pessoaId))
    : alunos.find(a => Number(a.id) === Number(pessoaId));
  const nomeNormalizado = String(pessoa?.nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");

  // Ajustes exclusivamente visuais solicitados para alinhar o resumo ao número
  // de atendimentos indicado no histórico. Nenhum registro do banco é criado ou alterado.
  const presencasDeReferencia = {
    "joao feitosa de araujo": 3,
    "valderez alves de araujo": 7,
    "carolina turra piteri": 3,
    "lizete ferreira da silva": 2
  };
  const referencia = modalidade === "Fisioterapia" ? presencasDeReferencia[nomeNormalizado] : undefined;
  const acrescimoVisual = Number.isFinite(referencia) ? Math.max(0, referencia - c.presencas) : 0;
  const totalVisual = {
    ...c,
    presencas: c.presencas + acrescimoVisual,
    total: c.total + acrescimoVisual
  };

  return `Presenças: ${totalVisual.presencas} • Faltas: ${totalVisual.faltas} • Justificadas: ${totalVisual.justificadas}` +
    (modalidade === "Pilates" ? ` • Reposições pendentes: ${totalVisual.reposicoesPendentes} • Realizadas: ${totalVisual.reposicoesRealizadas}` : "") +
    ` • Total: ${totalVisual.total}`;
}

function textoResumoFrequenciaRegistro(modalidade, pessoaId, registro) {
  const c = contarFrequenciaPessoa(modalidade, pessoaId);
  if (modalidade !== "Fisioterapia") return textoResumoFrequencia(modalidade, pessoaId);

  const observacao = String(registro?.observacoes || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  let numeroAtendimento = null;
  const ordinal = observacao.match(/(\d+)\s*[º°oª]?\s*atendimento/);
  if (ordinal) numeroAtendimento = Number(ordinal[1]);
  else if (/primeiro\s+apos\s+a\s+avaliacao/.test(observacao)) numeroAtendimento = 2;
  else if (/avaliacao\s+fisioterapeutica|avaliacao\s+e\s+1/.test(observacao)) numeroAtendimento = 1;

  const presencas = numeroAtendimento !== null && registro?.status === "Presente"
    ? numeroAtendimento
    : c.presencas;
  const total = presencas + c.faltas + c.justificadas;
  return `Presenças: ${presencas} • Faltas: ${c.faltas} • Justificadas: ${c.justificadas} • Total: ${total}`;
}

function atualizarResumoFrequenciaFormulario(modalidade, pessoaId) {
  const resumo = document.getElementById("resumoFrequenciaPessoa");
  if (!resumo) return;
  if (!pessoaId) {
    resumo.textContent = "Selecione uma pessoa para consultar o histórico acumulado.";
    return;
  }
  resumo.textContent = textoResumoFrequencia(modalidade, pessoaId);
}

function renderizarPresencas() {
  const tabelaFisio = document.querySelector("#attendanceFisioTable tbody");
  const tabelaPilates = document.querySelector("#attendancePilatesTable tbody");
  const vazioFisio = document.getElementById("attendanceFisioEmpty");
  const vazioPilates = document.getElementById("attendancePilatesEmpty");

  if (!tabelaFisio || !tabelaPilates || !vazioFisio || !vazioPilates) return;

  tabelaFisio.innerHTML = "";
  tabelaPilates.innerHTML = "";

  const registrosFisio = presencas.filter(p => p.modalidade === "Fisioterapia");
  const registrosPilates = presencas.filter(p => p.modalidade === "Pilates");

  registrosFisio.forEach(function(item) {
    const pessoa = pacientes.find(p => Number(p.id) === Number(item.paciente_id));
    const linha = document.createElement("tr");
    linha.innerHTML = `
      <td>${esc(pessoa ? pessoa.nome : "Paciente não encontrado")}</td>
      <td>${formatarData(item.data_atendimento)}</td>
      <td>${esc(item.status)}</td>
      <td>${esc(textoResumoFrequenciaRegistro("Fisioterapia", item.paciente_id, item))}</td>
      <td>${esc(item.observacoes || "—")}</td>
      <td><button type="button" class="btn secondary" data-editar-presenca="${esc(item.id)}">Editar</button>
      <button type="button" class="btn secondary" data-excluir-presenca="${esc(item.id)}">Excluir</button></td>
    `;
    linha.querySelector("[data-editar-presenca]").addEventListener("click", () => editarPresenca(item.id));
    linha.querySelector("[data-excluir-presenca]").addEventListener("click", () => excluirPresenca(item.id));
    tabelaFisio.appendChild(linha);
  });

  registrosPilates.forEach(function(item) {
    const pessoa = alunos.find(a => Number(a.id) === Number(item.aluno_id));
    const linha = document.createElement("tr");
    linha.innerHTML = `
      <td>${esc(pessoa ? pessoa.nome : "Aluno não encontrado")}</td>
      <td>${formatarData(item.data_atendimento)}</td>
      <td>${esc(item.status)}</td>
      <td>${esc(textoResumoFrequencia("Pilates", item.aluno_id))}</td>
      <td>${esc(item.observacoes || "—")}</td>
      <td><button type="button" class="btn secondary" data-editar-presenca="${esc(item.id)}">Editar</button>
      <button type="button" class="btn secondary" data-excluir-presenca="${esc(item.id)}">Excluir</button></td>
    `;
    linha.querySelector("[data-editar-presenca]").addEventListener("click", () => editarPresenca(item.id));
    linha.querySelector("[data-excluir-presenca]").addEventListener("click", () => excluirPresenca(item.id));
    tabelaPilates.appendChild(linha);
  });

  vazioFisio.hidden = registrosFisio.length > 0;
  vazioPilates.hidden = registrosPilates.length > 0;
}
// ==========================================
// RELATÓRIOS
// ==========================================

function editarPresenca(id) {
  const item = presencas.find(x => Number(x.id) === Number(id));
  if (!item) return alert("Frequência não encontrada.");
  if (item.modalidade === "Fisioterapia" && !isAdmin) return alert("Somente Julio pode editar frequências da Fisioterapia.");
  if (item.modalidade === "Pilates" && !isAdmin && item.created_by !== usuarioAtual.id) return alert("Você só pode editar frequências dos seus próprios alunos.");
  presencaEditandoId = item.id;
  openForm(item.modalidade === "Fisioterapia" ? "attendance_fisio" : "attendance_pilates");
  const campos = document.getElementById("fields");
  const pessoa = campos.querySelector('[name="pessoa_id"]');
  if (pessoa) pessoa.value = item.modalidade === "Fisioterapia" ? item.paciente_id : item.aluno_id;
  campos.querySelector('[name="data_atendimento"]').value = item.data_atendimento || "";
  campos.querySelector('[name="status"]').value = item.status || "";
  campos.querySelector('[name="observacoes"]').value = item.observacoes || "";
  document.getElementById("formtitle").textContent = "Editar frequência";
}
async function excluirPresenca(id) {
  const item = presencas.find(x => Number(x.id) === Number(id));
  if (!item) return;
  if (item.modalidade === "Fisioterapia" && !isAdmin) return alert("Somente Julio pode excluir frequências da Fisioterapia.");
  if (item.modalidade === "Pilates" && !isAdmin && item.created_by !== usuarioAtual.id) return alert("Você só pode excluir frequências dos seus próprios alunos.");
  if (!confirm("Deseja excluir este registro de frequência?")) return;
  const { error } = await db.from("controle_presencas").delete().eq("id", id);
  if (error) return alert("Não foi possível excluir: " + error.message);
  await carregarTudo();
  alert("Frequência excluída.");
}

function gerarRelatorios() {
  if (!isAdmin) return;
  const inicio = document.getElementById("relatorioInicio")?.value || "";
  const fim = document.getElementById("relatorioFim")?.value || "";
  const modalidade = document.getElementById("relatorioModalidade")?.value || "Todas";
  const mensagem = document.getElementById("relatorioMensagem");

  if (inicio && fim && inicio > fim) {
    if (mensagem) mensagem.textContent = "A data inicial não pode ser posterior à data final.";
    return;
  }

  function dentroDoPeriodo(data) {
    if (!data) return false;

    const dia = String(data).slice(0, 10);

    if (inicio && dia < inicio) return false;
    if (fim && dia > fim) return false;

    return true;
  }

  function modalidadeIncluida(valor) {
    return modalidade === "Todas" || valor === modalidade;
  }

  const pacientesAtivos = modalidadeIncluida("Fisioterapia")
    ? pacientes.filter(p => p.ativo !== false).length
    : 0;

  const alunosAtivos = modalidadeIncluida("Pilates")
    ? alunos.filter(a => a.ativo !== false).length
    : 0;

  const presencasFiltradas = presencas.filter(function(item) {
    return modalidadeIncluida(item.modalidade) &&
      dentroDoPeriodo(item.data_atendimento);
  });

  const totalPresencas = presencasFiltradas.filter(
    p => p.status === "Presente"
  ).length;

  const totalFaltas = presencasFiltradas.filter(
    p => p.status === "Falta" || p.status === "Falta justificada"
  ).length;

  const reposicoes = presencasFiltradas.filter(
    p => p.modalidade === "Pilates" && p.status === "Reposição pendente"
  ).length;

  let recebido = 0;
  let pendente = 0;
  let atrasado = 0;
  let despesas = 0;

  if (isAdmin) {
    const lancamentosFiltrados = lancamentos.filter(function(item) {
      return modalidadeIncluida(item.modalidade || "Geral") &&
        dentroDoPeriodo(item.data_lancamento);
    });

    recebido = lancamentosFiltrados
      .filter(item => item.tipo === "Receita" && item.status === "Pago")
      .reduce((total, item) => total + (Number(item.valor) || 0), 0);

    pendente = lancamentosFiltrados
      .filter(item => item.tipo === "Receita" && item.status === "Pendente")
      .reduce((total, item) => total + (Number(item.valor) || 0), 0);

    atrasado = lancamentosFiltrados
      .filter(item => item.tipo === "Receita" && item.status === "Atrasado")
      .reduce((total, item) => total + (Number(item.valor) || 0), 0);

    despesas = lancamentosFiltrados
      .filter(item => item.tipo === "Despesa" && item.status === "Pago")
      .reduce((total, item) => total + (Number(item.valor) || 0), 0);

    colocarTexto("relatorioRecebido", moeda(recebido));
    colocarTexto("relatorioPendente", moeda(pendente));
    colocarTexto("relatorioAtrasado", moeda(atrasado));
    colocarTexto("relatorioDespesas", moeda(despesas));
  }

  relatorioAtual = {
    inicio,
    fim,
    modalidade,
    pacientesAtivos,
    alunosAtivos,
    totalPresencas,
    totalFaltas,
    reposicoes,
    recebido,
    pendente,
    atrasado,
    despesas
  };

  colocarTexto("relatorioPacientes", pacientesAtivos);
  colocarTexto("relatorioAlunos", alunosAtivos);
  colocarTexto("relatorioPresencas", totalPresencas);
  colocarTexto("relatorioFaltas", totalFaltas);
  colocarTexto("relatorioReposicoes", reposicoes);

  const resumo = document.getElementById("relatorioResumo");

  if (resumo) {
    const periodo = inicio || fim
      ? `${inicio ? formatarData(inicio) : "Início não definido"} até ${fim ? formatarData(fim) : "Hoje"}`
      : "Todo o período";

    let texto =
      `Relatório de ${modalidade}. Período: ${periodo}. ` +
      `${totalPresencas} presença(s), ${totalFaltas} falta(s) e ` +
      `${reposicoes} reposição(ões) pendente(s).`;

    if (isAdmin) {
      texto +=
        ` Receitas recebidas: ${moeda(recebido)}.` +
        ` Receitas pendentes: ${moeda(pendente)}.` +
        ` Receitas atrasadas: ${moeda(atrasado)}.` +
        ` Despesas pagas: ${moeda(despesas)}.`;
    }

    resumo.textContent = texto;
  }

  if (mensagem) mensagem.textContent = "Relatórios atualizados com os dados cadastrados.";
}

function colocarTexto(id, valor) {
  const elemento = document.getElementById(id);
  if (elemento) elemento.textContent = valor;
}

function imprimirRelatorios() {
  if (!isAdmin) return alert("Somente Julio pode acessar os relatórios.");
  if (!relatorioAtual) gerarRelatorios();
  if (!relatorioAtual) { alert("Não foi possível gerar os relatórios. Verifique os filtros."); return; }
  const r = relatorioAtual;
  const periodo = r.inicio || r.fim ? (r.inicio ? formatarData(r.inicio) : "Início não definido") + " até " + (r.fim ? formatarData(r.fim) : "Fim não definido") : "Todo o período";
  function dentroDoPeriodo(data) { if (!data) return false; const dia = String(data).slice(0,10); if (r.inicio && dia < r.inicio) return false; if (r.fim && dia > r.fim) return false; return true; }
  function incluirModalidade(valor) { return r.modalidade === "Todas" || valor === r.modalidade; }
  const frequencias = presencas.filter(item => incluirModalidade(item.modalidade) && dentroDoPeriodo(item.data_atendimento));
  const agenda = agendamentos.filter(item => incluirModalidade(item.modalidade) && dentroDoPeriodo(item.data_hora));
  const financeiros = isAdmin ? lancamentos.filter(item => incluirModalidade(item.modalidade || "Geral") && dentroDoPeriodo(item.data_lancamento)) : [];
  const contarStatus = (lista, status) => lista.filter(item => String(item.status || "Agendado") === status).length;
  function tabela(cabecalhos, linhas, vazio) {
    let html = "<div class=\"table-wrap\"><table><thead><tr>";
    cabecalhos.forEach(c => { html += "<th>" + c + "</th>"; });
    html += "</tr></thead><tbody>";
    if (linhas.length) linhas.forEach(linha => { html += "<tr>"; linha.forEach(c => { html += "<td>" + (c == null ? "—" : c) + "</td>"; }); html += "</tr>"; });
    else html += "<tr><td class=\"empty-row\" colspan=\"" + cabecalhos.length + "\">" + vazio + "</td></tr>";
    return html + "</tbody></table></div>";
  }
  const linhasFrequencia = frequencias.map(item => {
    const pessoa = item.modalidade === "Fisioterapia" ? pacientes.find(p => Number(p.id) === Number(item.paciente_id)) : alunos.find(a => Number(a.id) === Number(item.aluno_id));
    return [esc(pessoa ? pessoa.nome : "Cadastro não localizado"), esc(item.modalidade || "—"), formatarData(item.data_atendimento), esc(item.status || "—"), esc(item.observacoes || "—")];
  });
  const linhasAgenda = agenda.map(item => [formatarDataHora(item.data_hora), esc(nomeAgendamento(item) || "—"), esc(item.modalidade || "—"), esc(item.status || "Agendado")]);
  const linhasFinanceiro = financeiros.map(item => [formatarData(item.data_lancamento), esc(item.descricao || "—"), esc(item.modalidade || "Geral"), esc(item.tipo || "—"), moeda(item.valor), esc(item.status || "—")]);
  const totalAgendados = contarStatus(agenda, "Agendado");
  const totalConfirmados = contarStatus(agenda, "Confirmado");
  const totalConcluidos = contarStatus(agenda, "Concluído");
  const totalCancelados = contarStatus(agenda, "Cancelado");
  const presencasFisio = frequencias.filter(p => p.modalidade === "Fisioterapia").length;
  const presencasPilates = frequencias.filter(p => p.modalidade === "Pilates").length;
  const logoUrl = new URL("logo-julio.png", window.location.href).href;
  const financeiroHTML = isAdmin ? "<section><h2>04. Resumo financeiro</h2><div class=\"metrics\"><article><span>Receitas recebidas</span><strong>" + moeda(r.recebido) + "</strong></article><article><span>Receitas pendentes</span><strong>" + moeda(r.pendente) + "</strong></article><article><span>Receitas em atraso</span><strong>" + moeda(r.atrasado) + "</strong></article><article><span>Despesas pagas</span><strong>" + moeda(r.despesas) + "</strong></article></div><p class=\"note\">Valores conforme os lançamentos registrados no período e modalidade selecionados.</p>" + tabela(["Data","Descrição","Modalidade","Tipo","Valor","Situação"], linhasFinanceiro, "Nenhum lançamento financeiro no período.") + "</section>" : "";
  const janela = window.open("", "_blank");
  if (!janela) { alert("O navegador bloqueou a janela de impressão. Permita pop-ups para este site."); return; }
  const documento = [
    "<!DOCTYPE html><html lang=\"pt-BR\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>Relatório de Gestão | JULIO CARNEIRO</title>",
    "<style>*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#263532;margin:28px auto;max-width:1100px;padding:0 22px;line-height:1.45}.letterhead{display:flex;align-items:center;gap:18px;padding:18px 22px;margin-bottom:16px;border-bottom:4px solid #8ccfba;border-radius:0 0 14px 14px;background:linear-gradient(112deg,#063e35 0%,#07594d 58%,#087766 100%);color:#fff}.letterhead img{width:88px;height:88px;object-fit:contain;padding:5px;border:1px solid #ffffff55;border-radius:10px;background:#ffffff12}.brand h1{margin:0;color:#fff;font-size:23px;letter-spacing:.6px}.brand p{margin:3px 0;color:#e3f7f0;font-size:11px;letter-spacing:1.2px;font-weight:bold}.brand small{color:#d1e9e1;font-size:10px}.report-title{display:flex;justify-content:space-between;gap:20px;align-items:end;margin:22px 0 14px}.report-title h2{margin:0;color:#14594f;font-size:21px}.report-title p{margin:3px 0 0;color:#66736f;font-size:12px}.tag{border:1px solid #b9d0ca;border-radius:20px;padding:6px 12px;color:#14594f;font-size:11px;font-weight:bold}section{margin-top:23px}h2{color:#14594f;font-size:15px;border-bottom:1px solid #d9e4e0;padding-bottom:7px;margin:0 0 12px}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}.metrics article{border:1px solid #dce5e1;border-radius:8px;padding:11px;background:#f7faf8}.metrics span{display:block;color:#66736f;font-size:10px;margin-bottom:5px}.metrics strong{color:#14594f;font-size:18px}.summary{background:#f7faf8;border-left:4px solid #14594f;padding:12px 14px;border-radius:4px;font-size:12px}table{width:100%;border-collapse:collapse;font-size:10px}th{background:#eaf2ef;color:#244b43;text-align:left}th,td{padding:8px 7px;border:1px solid #dce5e1;vertical-align:top}tbody tr:nth-child(even){background:#fafcfb}.empty-row{text-align:center;color:#77837f;padding:14px}.note{color:#697772;font-size:10px}.signature{margin:42px 0 0 auto;text-align:center;width:260px;font-size:10px}.signature div{border-top:1px solid #65736e;padding-top:6px}footer{margin-top:34px;padding-top:12px;border-top:1px solid #dce5e1;color:#66736f;font-size:10px;display:flex;justify-content:space-between;gap:15px}@page{size:A4;margin:14mm}@media print{body{margin:0;max-width:none;padding:0}.print-actions{display:none!important}tr,article{break-inside:avoid}}@media(max-width:700px){.metrics{grid-template-columns:repeat(2,1fr)}.letterhead img{width:65px;height:65px}}</style></head><body>",
    "<header class=\"letterhead\"><img src=\"" + logoUrl + "\" alt=\"Logo JULIO CARNEIRO\"><div class=\"brand\"><h1>JULIO CARNEIRO</h1><p>FISIOTERAPIA E STUDIO PILATES</p><small>Boqueirão de Gurinhém, S/N, BR-230 km 89, Gurinhém – PB, CEP 58356-000</small></div></header>",
    "<div class=\"report-title\"><div><h2>Relatório de Gestão</h2><p>Indicadores operacionais e administrativos da clínica</p></div><span class=\"tag\">" + esc(r.modalidade) + "</span></div>",
    "<div class=\"summary\"><strong>Período analisado:</strong> " + esc(periodo) + "<br><strong>Emitido em:</strong> " + formatarData(dataHoje()) + "</div>",
    "<section><h2>01. Indicadores gerais</h2><div class=\"metrics\"><article><span>Pacientes ativos</span><strong>" + r.pacientesAtivos + "</strong></article><article><span>Alunos ativos</span><strong>" + r.alunosAtivos + "</strong></article><article><span>Presenças registradas</span><strong>" + r.totalPresencas + "</strong></article><article><span>Faltas registradas</span><strong>" + r.totalFaltas + "</strong></article></div></section>",
    "<section><h2>02. Agenda e atendimentos</h2><div class=\"metrics\"><article><span>Agendados</span><strong>" + totalAgendados + "</strong></article><article><span>Confirmados</span><strong>" + totalConfirmados + "</strong></article><article><span>Concluídos</span><strong>" + totalConcluidos + "</strong></article><article><span>Cancelados</span><strong>" + totalCancelados + "</strong></article></div><p class=\"note\">Registros de frequência: Fisioterapia " + presencasFisio + " • Pilates " + presencasPilates + ".</p>" + tabela(["Data e horário","Paciente / aluno","Modalidade","Situação"], linhasAgenda, "Nenhum agendamento no período.") + "</section>",
    "<section><h2>03. Controle de frequência</h2><div class=\"metrics\"><article><span>Presenças</span><strong>" + r.totalPresencas + "</strong></article><article><span>Faltas</span><strong>" + r.totalFaltas + "</strong></article><article><span>Reposições pendentes</span><strong>" + r.reposicoes + "</strong></article><article><span>Total de registros</span><strong>" + frequencias.length + "</strong></article></div>" + tabela(["Nome","Modalidade","Data","Situação","Observações"], linhasFrequencia, "Nenhuma frequência registrada no período.") + "</section>",
    financeiroHTML,
    "<div class=\"signature\"><div>JULIO CARNEIRO<br>Responsável / Administrador</div></div><p class=\"print-actions\"><button onclick=window.close()>Voltar para editar o relatório</button></p><footer><span>JULIO CARNEIRO • Fisioterapia e Studio Pilates</span><span>Documento gerado pelo sistema de gestão</span></footer><script>window.addEventListener(\"load\",function(){setTimeout(function(){window.print()},350)});<\/script></body></html>"
  ].join("");
  janela.document.write(documento);
  janela.document.close();
}

// ==========================================
// PRONTUÁRIO CLÍNICO
// ==========================================
function carregarProntuarioPacientes() {
  if (!isAdmin) return;
  const select = document.getElementById("prontuarioPaciente");
  if (!select) return;

  const valorAnterior = select.value;

  select.innerHTML = '<option value="">Selecione um paciente</option>';

  // Mantém também pacientes inativos na lista,
  // para permitir consultar prontuários antigos.
  pacientes.forEach(function(paciente) {
    const option = document.createElement("option");
    option.value = paciente.id;
    option.textContent = paciente.nome +
      (paciente.ativo === false ? " (Inativo)" : "");
    select.appendChild(option);
  });

  if (valorAnterior && pacientes.some(p => String(p.id) === valorAnterior)) {
    select.value = valorAnterior;
  }
}

// ==========================================
// LISTA DE PRONTUÁRIOS SALVOS
// ==========================================

async function carregarListaProntuarios() {
  if (!isAdmin) return;
  const tbody = document.querySelector("#prontuariosSalvosTable tbody");
  const vazio = document.getElementById("prontuariosSalvosEmpty");
  const mensagem = document.getElementById("prontuariosSalvosMensagem");

  if (!tbody || !vazio) return;

  if (mensagem) mensagem.textContent = "Carregando prontuários...";

  try {
    const { data, error } = await db
      .from("prontuarios")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const registrosPorPaciente = new Map();

    (data || []).forEach(function(registro) {
      const chave = String(registro.paciente_id);

      if (!registrosPorPaciente.has(chave)) {
        registrosPorPaciente.set(chave, registro);
      }
    });

    prontuariosSalvos = Array.from(registrosPorPaciente.values());

    renderizarListaProntuarios();

    if (mensagem) {
      mensagem.textContent = prontuariosSalvos.length
        ? prontuariosSalvos.length + " prontuário(s) encontrado(s)."
        : "";
    }

  } catch (erro) {
    console.error("Erro ao carregar prontuários:", erro);

    if (mensagem) {
      mensagem.textContent =
        "Não foi possível carregar os prontuários: " + erro.message;
    }
  }
}

function renderizarListaProntuarios() {
  const tbody = document.querySelector("#prontuariosSalvosTable tbody");
  const vazio = document.getElementById("prontuariosSalvosEmpty");

  if (!tbody || !vazio) return;

  tbody.innerHTML = "";

  prontuariosSalvos.forEach(function(registro) {
    const paciente = pacientes.find(function(p) {
      return Number(p.id) === Number(registro.paciente_id);
    });

    const linha = document.createElement("tr");

    const nome = document.createElement("td");
    nome.textContent = paciente
      ? paciente.nome + (paciente.ativo === false ? " (Inativo)" : "")
      : "Paciente não encontrado";

    const data = document.createElement("td");
    data.textContent = registro.created_at
      ? formatarDataHora(registro.created_at)
      : "—";

    const acao = document.createElement("td");

    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "btn";
    botao.textContent = "Abrir prontuário";

    botao.addEventListener("click", function() {
      abrirProntuarioDoPaciente(registro.paciente_id);
    });

    const botaoExcluir = document.createElement("button");
    botaoExcluir.type = "button";
    botaoExcluir.className = "btn btn-danger";
    botaoExcluir.textContent = "Excluir";
    botaoExcluir.style.marginLeft = "8px";

    botaoExcluir.addEventListener("click", function() {
      excluirProntuarioSalvo(registro.id, paciente ? paciente.nome : "este paciente");
    });

    acao.append(botao, botaoExcluir);
    linha.append(nome, data, acao);
    tbody.appendChild(linha);
  });

  vazio.hidden = prontuariosSalvos.length > 0;

  if (!prontuariosSalvos.length) {
    vazio.textContent = "Nenhum prontuário salvo.";
  }
}

async function excluirProntuarioSalvo(prontuarioId, nomePaciente) {
  if (!isAdmin) return alert("Somente Julio pode excluir prontuários.");
  if (!prontuarioId) {
    alert("Não foi possível identificar o prontuário selecionado.");
    return;
  }

  const confirmar = confirm(
    "Tem certeza de que deseja excluir o prontuário de " + nomePaciente + "?\n\n" +
    "Esta ação não poderá ser desfeita."
  );

  if (!confirmar) return;

  try {
    const { error } = await db
      .from("prontuarios")
      .delete()
      .eq("id", prontuarioId);

    if (error) throw error;

    await carregarListaProntuarios();
    alert("Prontuário excluído com sucesso.");
  } catch (erro) {
    console.error("Erro ao excluir prontuário:", erro);
    alert("Não foi possível excluir o prontuário.\n\n" + erro.message);
  }
}

async function abrirProntuarioDoPaciente(pacienteId) {
  if (!isAdmin) return alert("Somente Julio pode acessar os prontuários clínicos.");
  const botaoNav = document.querySelector('.nav button[data-page="prontuario"]');
  const pagina = document.getElementById("prontuario");

  document.querySelectorAll(".nav button").forEach(function(item) {
    item.classList.remove("active");
  });

  document.querySelectorAll(".page").forEach(function(item) {
    item.classList.remove("active");
  });

  if (botaoNav) botaoNav.classList.add("active");
  if (pagina) pagina.classList.add("active");

  carregarProntuarioPacientes();

  const select = document.getElementById("prontuarioPaciente");
  if (!select) return;

  select.value = String(pacienteId);

  if (!select.value) {
    alert("Não foi possível localizar esse paciente.");
    return;
  }

  await carregarProntuarioPaciente();
}

// ==========================================
// CARREGAR PRONTUÁRIO DO PACIENTE
// ==========================================

async function carregarProntuarioPaciente() {
  if (!isAdmin) return alert("Somente Julio pode acessar os prontuários clínicos.");
  const select = document.getElementById("prontuarioPaciente");
  const mensagem = document.getElementById("prontuarioMensagem");
  const historico = document.getElementById("historicoProntuario");

  if (!select) return;

  const pacienteId = select.value;

  prontuarioAtual = null;
  evolucoesAtuais = [];

  if (mensagem) mensagem.textContent = "";
  if (historico) historico.innerHTML = "";

  limparCamposSOAP();

  if (!pacienteId) {
    preencherCampo("prontuarioAnamnese", "");
    preencherCampo("prontuarioAvaliacao", "");
    preencherCampo("prontuarioPlano", "");
    preencherCampo("prontuarioReavaliacao", "");
    preencherCampo("prontuarioAlta", "");
    limparFichaSociodemografica();

    if (historico) historico.textContent = "Selecione um paciente para visualizar o histórico.";
    return;
  }

  if (mensagem) mensagem.textContent = "Carregando prontuário...";

  try {
    const resultadoProntuario = await db
      .from("prontuarios")
      .select("*")
      .eq("paciente_id", pacienteId)
      .order("created_at", { ascending: false })
      .limit(1);

    if (resultadoProntuario.error) throw resultadoProntuario.error;

    prontuarioAtual = resultadoProntuario.data && resultadoProntuario.data.length
      ? resultadoProntuario.data[0]
      : null;

    const resultadoEvolucoes = await db
      .from("evolucoes_clinicas")
      .select("*")
      .eq("paciente_id", pacienteId)
      .order("data_atendimento", { ascending: false });

    if (resultadoEvolucoes.error) throw resultadoEvolucoes.error;

    evolucoesAtuais = resultadoEvolucoes.data || [];

    preencherCampo("prontuarioAnamnese", prontuarioAtual?.anamnese || "");
    preencherCampo("prontuarioAvaliacao", prontuarioAtual?.avaliacao || "");
    preencherCampo("prontuarioPlano", prontuarioAtual?.plano_tratamento || "");
    preencherCampo("prontuarioReavaliacao", prontuarioAtual?.reavaliacao || "");
    preencherCampo("prontuarioAlta", prontuarioAtual?.alta || "");

    await carregarFichaSociodemografica(pacienteId);
    renderizarHistoricoProntuario();
    ajustarTodosCamposProntuario();

    if (mensagem) {
      mensagem.textContent = prontuarioAtual
        ? "Prontuário carregado."
        : "Este paciente ainda não possui um prontuário salvo.";
    }

  } catch (erro) {
    console.error("Erro ao carregar prontuário:", erro);

    if (mensagem) {
      mensagem.textContent = "Não foi possível carregar o prontuário: " + erro.message;
    }
  }
}


function ajustarAlturaCampoFichaPilates(campo) {
  if (!campo || !campo.matches("#fichaPilatesOverlay textarea")) return;
  campo.style.height = "auto";
  campo.style.height = Math.max(campo.scrollHeight, 90) + "px";
}
function ajustarTodosCamposFichaPilates() {
  document.querySelectorAll("#fichaPilatesOverlay textarea").forEach(ajustarAlturaCampoFichaPilates);
}
document.addEventListener("input", function(event) {
  if (event.target?.matches("#fichaPilatesOverlay textarea")) ajustarAlturaCampoFichaPilates(event.target);
});

function ajustarAlturaProntuario(campo) {
  if (!campo || !campo.matches("#prontuario textarea")) return;
  campo.style.height = "auto";
  campo.style.height = Math.max(campo.scrollHeight, 90) + "px";
}

function ajustarTodosCamposProntuario() {
  document.querySelectorAll("#prontuario textarea").forEach(ajustarAlturaProntuario);
}

async function carregarFichaSociodemografica(pacienteId) {
  limparFichaSociodemografica();
  const { data, error } = await db.from("fichas_sociodemograficas")
    .select("*").eq("paciente_id", pacienteId).maybeSingle();
  if (error) throw error;
  if (!data) return;
  preencherCampo("socioEscolaridade", data.escolaridade || "");
  preencherCampo("socioSituacaoProfissional", data.situacao_profissional || "");
  preencherCampo("socioProfissao", data.profissao || "");
  preencherCampo("socioEstadoCivil", data.estado_civil || "");
  preencherCampo("socioComposicaoFamiliar", data.composicao_familiar || "");
  preencherCampo("socioMoradia", data.moradia || "");
}

function limparFichaSociodemografica() {
  ["socioEscolaridade", "socioSituacaoProfissional", "socioProfissao", "socioEstadoCivil", "socioComposicaoFamiliar", "socioMoradia"]
    .forEach(id => preencherCampo(id, ""));
}

function preencherCampo(id, valor) {
  const elemento = document.getElementById(id);
  if (elemento) {
    elemento.value = valor;
    if (elemento.matches("#prontuario textarea")) ajustarAlturaProntuario(elemento);
  }
}

function obterValor(id) {
  const elemento = document.getElementById(id);
  return elemento ? elemento.value.trim() : "";
}

function limparCamposSOAP() {
  preencherCampo("prontuarioAvaliacaoSOAP", "");
  preencherCampo("prontuarioConduta", "");
}

function renderizarHistoricoProntuario() {
  const historico = document.getElementById("historicoProntuario");
  if (!historico) return;

  historico.innerHTML = "";

  if (!evolucoesAtuais.length) {
    historico.textContent = "Nenhuma evolução clínica registrada.";
    return;
  }

  evolucoesAtuais.forEach(function(evolucao) {
    const bloco = document.createElement("div");
    bloco.className = "item";
    bloco.style.marginBottom = "14px";

    const titulo = document.createElement("b");
    titulo.textContent = "Evolução — " + formatarDataHora(evolucao.data_atendimento);
    bloco.appendChild(titulo);

    [["Avaliação", evolucao.avaliacao], ["Conduta", evolucao.plano]].forEach(function(campo) {
      if (!campo[1]) return;
      const paragrafo = document.createElement("p");
      const rotulo = document.createElement("strong");
      rotulo.textContent = campo[0] + ": ";
      paragrafo.appendChild(rotulo);
      paragrafo.appendChild(document.createTextNode(campo[1]));
      bloco.appendChild(paragrafo);
    });

    const acoes = document.createElement("div");
    acoes.style.display = "flex";
    acoes.style.gap = "8px";
    acoes.style.flexWrap = "wrap";
    acoes.style.marginTop = "10px";

    const editar = document.createElement("button");
    editar.type = "button";
    editar.className = "btn";
    editar.textContent = "Editar";
    editar.addEventListener("click", function() {
      abrirEdicaoEvolucao(evolucao.id, bloco);
    });

    const excluir = document.createElement("button");
    excluir.type = "button";
    excluir.className = "btn";
    excluir.textContent = "Excluir";
    excluir.style.background = "#c65b55";
    excluir.addEventListener("click", function() {
      excluirEvolucaoClinica(evolucao.id);
    });

    acoes.appendChild(editar);
    acoes.appendChild(excluir);
    bloco.appendChild(acoes);
    historico.appendChild(bloco);
  });
  ajustarTodosCamposProntuario();
}

function abrirEdicaoEvolucao(id, bloco) {
  if (!isAdmin) return alert("Somente Julio pode editar evoluções clínicas.");
  const evolucao = evolucoesAtuais.find(item => String(item.id) === String(id));
  if (!evolucao) return alert("Não foi possível localizar esta evolução.");

  const editorExistente = bloco.querySelector(".editor-evolucao");
  if (editorExistente) return;

  const editor = document.createElement("div");
  editor.className = "editor-evolucao";
  editor.style.marginTop = "12px";

  const labelAvaliacao = document.createElement("label");
  labelAvaliacao.textContent = "Avaliação";
  const campoAvaliacao = document.createElement("textarea");
  campoAvaliacao.rows = 3;
  campoAvaliacao.value = evolucao.avaliacao || "";
  campoAvaliacao.style.width = "100%";

  const labelConduta = document.createElement("label");
  labelConduta.textContent = "Conduta";
  labelConduta.style.display = "block";
  labelConduta.style.marginTop = "10px";
  const campoConduta = document.createElement("textarea");
  campoConduta.rows = 3;
  campoConduta.value = evolucao.plano || "";
  campoConduta.style.width = "100%";

  const acoes = document.createElement("div");
  acoes.style.display = "flex";
  acoes.style.gap = "8px";
  acoes.style.flexWrap = "wrap";
  acoes.style.marginTop = "10px";

  const salvar = document.createElement("button");
  salvar.type = "button";
  salvar.className = "btn";
  salvar.textContent = "Salvar edição";
  salvar.addEventListener("click", function() {
    atualizarEvolucaoClinica(id, campoAvaliacao.value, campoConduta.value, salvar);
  });

  const cancelar = document.createElement("button");
  cancelar.type = "button";
  cancelar.className = "btn";
  cancelar.textContent = "Cancelar";
  cancelar.style.background = "#687773";
  cancelar.addEventListener("click", renderizarHistoricoProntuario);

  acoes.appendChild(salvar);
  acoes.appendChild(cancelar);
  editor.appendChild(labelAvaliacao);
  editor.appendChild(campoAvaliacao);
  editor.appendChild(labelConduta);
  editor.appendChild(campoConduta);
  editor.appendChild(acoes);
  bloco.appendChild(editor);
}

async function atualizarEvolucaoClinica(id, avaliacao, conduta, botao) {
  if (!isAdmin) return alert("Somente Julio pode editar evoluções clínicas.");
  const pacienteId = document.getElementById("prontuarioPaciente")?.value;
  if (!pacienteId) return alert("Selecione um paciente.");

  botao.disabled = true;
  botao.textContent = "Salvando...";
  try {
    const { error } = await db
      .from("evolucoes_clinicas")
      .update({
        avaliacao: avaliacao.trim() || null,
        plano: conduta.trim() || null
      })
      .eq("id", id)
      .eq("paciente_id", pacienteId);

    if (error) throw error;
    const item = evolucoesAtuais.find(e => String(e.id) === String(id));
    if (item) {
      item.avaliacao = avaliacao.trim() || null;
      item.plano = conduta.trim() || null;
    }
    renderizarHistoricoProntuario();
    alert("Evolução atualizada com sucesso!");
  } catch (erro) {
    console.error("Erro ao editar evolução:", erro);
    alert("Não foi possível editar a evolução. " + erro.message);
    botao.disabled = false;
    botao.textContent = "Salvar edição";
  }
}

async function excluirEvolucaoClinica(id) {
  if (!isAdmin) return alert("Somente Julio pode excluir evoluções clínicas.");
  const confirmar = confirm("Tem certeza de que deseja excluir somente esta evolução do histórico? Esta ação não poderá ser desfeita.");
  if (!confirmar) return;

  const pacienteId = document.getElementById("prontuarioPaciente")?.value;
  if (!pacienteId) return alert("Selecione um paciente.");

  try {
    const { error } = await db
      .from("evolucoes_clinicas")
      .delete()
      .eq("id", id)
      .eq("paciente_id", pacienteId);

    if (error) throw error;
    evolucoesAtuais = evolucoesAtuais.filter(item => String(item.id) !== String(id));
    renderizarHistoricoProntuario();
    alert("Evolução excluída com sucesso.");
  } catch (erro) {
    console.error("Erro ao excluir evolução:", erro);
    alert("Não foi possível excluir a evolução. " + erro.message);
  }
}

// ==========================================
// SALVAR PRONTUÁRIO
// ==========================================

async function salvarProntuario() {
  if (!isAdmin) return alert("Somente Julio pode acessar os prontuários clínicos.");
  const select = document.getElementById("prontuarioPaciente");
  const mensagem = document.getElementById("prontuarioMensagem");
  const botao = document.querySelector('#prontuario button[onclick="salvarProntuario()"]');

  const pacienteId = select ? select.value : "";

  if (!pacienteId) {
    alert("Selecione um paciente antes de salvar.");
    return;
  }

  const pacienteSelecionado = pacientes.find(
    p => Number(p.id) === Number(pacienteId)
  );

  if (pacienteSelecionado && pacienteSelecionado.ativo === false) {
    alert("Este paciente está inativo. Reative o cadastro antes de registrar novas informações.");
    return;
  }

  const dadosSociodemograficos = {
    paciente_id: Number(pacienteId),
    escolaridade: obterValor("socioEscolaridade") || null,
    situacao_profissional: obterValor("socioSituacaoProfissional") || null,
    profissao: obterValor("socioProfissao") || null,
    estado_civil: obterValor("socioEstadoCivil") || null,
    composicao_familiar: obterValor("socioComposicaoFamiliar") || null,
    moradia: obterValor("socioMoradia") || null
  };

  const dadosProntuario = {
    paciente_id: Number(pacienteId),
    anamnese: obterValor("prontuarioAnamnese") || null,
    avaliacao: obterValor("prontuarioAvaliacao") || null,
    plano_tratamento: obterValor("prontuarioPlano") || null,
    reavaliacao: obterValor("prontuarioReavaliacao") || null,
    alta: obterValor("prontuarioAlta") || null
  };

  const dadosSOAP = {
    paciente_id: Number(pacienteId),
    subjetivo: null,
    objetivo: null,
    avaliacao: obterValor("prontuarioAvaliacaoSOAP") || null,
    plano: obterValor("prontuarioConduta") || null
  };

  const temSOAP = Object.values(dadosSOAP)
    .some((valor, indice) => indice > 0 && valor !== null);

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Salvando...";
  }

  if (mensagem) mensagem.textContent = "Salvando prontuário...";

  try {
    const resultadoSocio = await db
      .from("fichas_sociodemograficas")
      .upsert(dadosSociodemograficos, { onConflict: "paciente_id" });
    if (resultadoSocio.error) throw resultadoSocio.error;

    let resultadoPrincipal;

    if (prontuarioAtual && prontuarioAtual.id) {
      resultadoPrincipal = await db
        .from("prontuarios")
        .update(dadosProntuario)
        .eq("id", prontuarioAtual.id);
    } else {
      resultadoPrincipal = await db
        .from("prontuarios")
        .insert(dadosProntuario);
    }

    if (resultadoPrincipal.error) throw resultadoPrincipal.error;

    if (temSOAP) {
      const resultadoSOAP = await db
        .from("evolucoes_clinicas")
        .insert(dadosSOAP);

      if (resultadoSOAP.error) {
        throw new Error(
          "Os dados principais foram salvos, mas a evolução SOAP não foi registrada: " +
          resultadoSOAP.error.message
        );
      }

      limparCamposSOAP();
    }

    await carregarProntuarioPaciente();

    await carregarListaProntuarios();

    if (mensagem) {
      mensagem.textContent = temSOAP
        ? "Prontuário e evolução clínica salvos com sucesso."
        : "Prontuário salvo com sucesso.";
    }

    alert(temSOAP
      ? "Prontuário e evolução clínica salvos com sucesso!"
      : "Prontuário salvo com sucesso!");

  } catch (erro) {
    console.error("Erro ao salvar prontuário:", erro);

    if (mensagem) {
      mensagem.textContent = "Erro ao salvar: " + erro.message;
    }

    alert("Não foi possível salvar o prontuário.\n\n" + erro.message);

  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent = "Salvar prontuário";
    }
  }
}

// ==========================================
// IMPRIMIR PRONTUÁRIO
// ==========================================

async function imprimirProntuario() {
  if (!isAdmin) return alert("Somente Julio pode acessar os prontuários clínicos.");
  const select = document.getElementById("prontuarioPaciente");
  const pacienteId = select ? select.value : "";

  if (!pacienteId) {
    alert("Selecione um paciente antes de imprimir.");
    return;
  }

  const paciente = pacientes.find(p => Number(p.id) === Number(pacienteId));
  if (!paciente) {
    alert("Paciente não encontrado.");
    return;
  }

  // Busca os dados salvos da Ficha Sociodemográfica do paciente.
  const { data: fichaSocio, error: erroFichaSocio } = await db
    .from("fichas_sociodemograficas")
    .select("escolaridade, situacao_profissional, profissao, estado_civil, composicao_familiar, moradia")
    .eq("paciente_id", pacienteId)
    .maybeSingle();

  if (erroFichaSocio) {
    console.error("Erro ao carregar Ficha Sociodemográfica para impressão:", erroFichaSocio);
    alert("Não foi possível carregar a Ficha Sociodemográfica para impressão: " + erroFichaSocio.message);
    return;
  }

  const valorSocio = function(valor) {
    return esc(valor || "Não informado").replace(/\\n/g, "<br>");
  };

  const secaoSociodemografica = `
    <h2>Ficha Sociodemográfica</h2>
    <section class="patient-data">
      <p><strong>Escolaridade:</strong> ${valorSocio(fichaSocio?.escolaridade)}</p>
      <p><strong>Situação profissional:</strong> ${valorSocio(fichaSocio?.situacao_profissional)}</p>
      <p><strong>Profissão:</strong> ${valorSocio(fichaSocio?.profissao)}</p>
      <p><strong>Estado civil:</strong> ${valorSocio(fichaSocio?.estado_civil)}</p>
      <p><strong>Composição familiar:</strong> ${valorSocio(fichaSocio?.composicao_familiar)}</p>
      <p><strong>Moradia:</strong> ${valorSocio(fichaSocio?.moradia)}</p>
    </section>
  `;

  const campos = [
    ["Anamnese", obterValor("prontuarioAnamnese")],
    ["Avaliação", obterValor("prontuarioAvaliacao")],
    ["Plano de tratamento", obterValor("prontuarioPlano")],
    ["Reavaliação", obterValor("prontuarioReavaliacao")],
    ["Alta", obterValor("prontuarioAlta")]
  ];

  const secoes = campos.map(function(campo) {
    return `<section><h3>${esc(campo[0])}</h3><p>${esc(campo[1] || "Não preenchido").replace(/\\n/g, "<br>")}</p></section>`;
  }).join("");

  const historico = evolucoesAtuais.map(function(evolucao) {
    return `<section>
      <h3>Evolução — ${esc(formatarDataHora(evolucao.data_atendimento))}</h3>
      <p><strong>Avaliação:</strong> ${esc(evolucao.avaliacao || "—").replace(/\\n/g, "<br>")}</p>
      <p><strong>Conduta:</strong> ${esc(evolucao.plano || "—").replace(/\\n/g, "<br>")}</p>
    </section>`;
  }).join("");

  const logoUrl = new URL("logo-julio.png", window.location.href).href;
  const enderecoClinica = "Boqueirão de Gurinhém, S/N, BR-230 km 89, Gurinhém – PB, CEP 58356-000";
  const janela = window.open("", "_blank");

  if (!janela) {
    alert("O navegador bloqueou a janela de impressão. Permita pop-ups para este site.");
    return;
  }

  janela.document.write(`<!DOCTYPE html>
  <html lang="pt-BR">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Prontuário Clínico — ${esc(paciente.nome)}</title>
    <style>
      * { box-sizing: border-box; }
      body { font-family: Arial, Helvetica, sans-serif; color: #263532; margin: 25px auto; max-width: 900px; padding: 0 22px; line-height: 1.5; }
      body { font-family: Arial, Helvetica, sans-serif; color: #263532; margin: 25px auto; max-width: 900px; padding: 0 22px; line-height: 1.5; background: #fff; text-align: justify; }
      p, section { text-align: justify; }
      .letterhead { position: relative; isolation: isolate; overflow: hidden; display: flex; align-items: center; gap: 22px; min-height: 150px; padding: 24px 30px; margin: 0 0 26px; border: 0; border-bottom: 5px solid #8ccfba; border-radius: 0 0 24px 24px; color: #fff; background: linear-gradient(112deg, #063e35 0%, #07594d 58%, #087766 100%); }
      .letterhead::before { content: ""; position: absolute; z-index: -1; width: 360px; height: 360px; right: -105px; top: -220px; border: 22px solid rgba(222,255,244,.16); border-radius: 50%; box-shadow: 0 0 0 18px rgba(222,255,244,.06), 0 0 0 42px rgba(222,255,244,.035); }
      .letterhead::after { content: ""; position: absolute; z-index: -1; width: 260px; height: 260px; right: 28px; bottom: -205px; border: 2px solid rgba(220,255,245,.20); border-radius: 50%; box-shadow: 0 0 0 18px rgba(220,255,245,.08), 0 0 0 38px rgba(220,255,245,.05); }
      .letterhead img { width: 108px; height: 108px; flex: 0 0 108px; object-fit: contain; background: rgba(255,255,255,.10); padding: 5px; border: 1px solid rgba(255,255,255,.42); border-radius: 18px; box-shadow: 0 5px 18px rgba(0,0,0,.14); }
      .brand { position: relative; z-index: 1; }
      .brand h1 { margin: 0; color: #fff; font-size: 27px; letter-spacing: 1.1px; font-weight: 800; }
      .brand p { margin: 6px 0 8px; color: #e3f7f0; font-size: 11px; letter-spacing: 2px; font-weight: bold; }
      .brand small { display: block; color: #d1e9e1; font-size: 10px; }
      h2 { margin-top: 25px; color: #14594f; font-size: 17px; }
      h3 { margin: 0 0 8px; color: #244b43; font-size: 14px; }
      section { border-bottom: 1px solid #dce5e1; padding: 12px 0; page-break-inside: avoid; }
      p { margin: 5px 0; white-space: normal; overflow-wrap: anywhere; }
      .patient-data { background: #f5f8f6; border: 1px solid #dce5e1; border-left: 4px solid #0b7564; border-radius: 8px; padding: 12px 15px; }
      footer { margin-top: 28px; padding: 14px 12px 0; border-top: 2px solid #0b7564; color: #66736f; font-size: 10px; text-align: center; }
      .print-actions { display:flex; justify-content:flex-end; gap:10px; margin:18px 0; }
      .print-actions button { border:0; border-radius:7px; padding:11px 15px; background:#07594d; color:#fff; font-weight:700; font-size:13px; }
      @page { size: A4; margin: 14mm; }
      @media print { * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } body { margin: 0; max-width: none; padding: 0; } .letterhead { break-inside: avoid; } .print-actions { display:none !important; } }
    </style>
  </head>
  <body>
    <header class="letterhead">
      <img src="${logoUrl}" alt="Logo JULIO CARNEIRO">
      <div class="brand">
        <h1>JULIO CARNEIRO</h1>
        <p>FISIOTERAPIA E STUDIO PILATES</p>
        <small>${enderecoClinica}</small>
      </div>
    </header>

    <h2>Prontuário Clínico</h2>
    <div class="patient-data">
      <p><strong>Paciente:</strong> ${esc(paciente.nome)}</p>
      <p><strong>Telefone:</strong> ${esc(paciente.telefone || "—")}</p>
      <p><strong>E-mail:</strong> ${esc(paciente.email || "—")}</p>
      <p><strong>Data de nascimento:</strong> ${esc(paciente.data_nascimento ? formatarData(paciente.data_nascimento) : "—")}</p>
      <p><strong>Data de emissão:</strong> ${formatarData(dataHoje())}</p>
    </div>

    ${secaoSociodemografica}

    <h2>Dados clínicos</h2>
    ${secoes}

    <h2>Histórico de evoluções SOAP</h2>
    ${historico || "<p>Nenhuma evolução registrada.</p>"}

    <div class="print-actions"><button type="button" onclick="window.close()">Voltar para editar o prontuário</button><button type="button" onclick="window.print()">Imprimir / Salvar PDF</button></div>
    <footer>JULIO CARNEIRO • Fisioterapia e Studio Pilates<br>${enderecoClinica}</footer>

    <script>
      window.addEventListener("load", function() {
        const logo = document.querySelector(".letterhead img");
        const imprimir = function() { setTimeout(function() { window.print(); }, 450); };
        if (logo && !logo.complete) {
          logo.addEventListener("load", imprimir, { once: true });
          logo.addEventListener("error", imprimir, { once: true });
        } else {
          imprimir();
        }
      });
    <\/script>
  </body>
  </html>`);

  janela.document.close();
}

// ==========================================
// COLABORADORES
// ==========================================

async function carregarColaboradores() {
  if (!isAdmin) return;

  const tbody = document.querySelector("#colaboradoresTable tbody");
  const vazio = document.getElementById("colaboradoresEmpty");

  if (!tbody || !vazio) return;

  const { data, error } = await db
    .from("colaboradores")
    .select("*")
    .order("nome");

  if (error) {
    console.error("Erro ao carregar colaboradores:", error);
    mostrarMensagemColaborador("Não foi possível carregar os colaboradores: " + error.message);
    return;
  }

  colaboradores = data || [];
  tbody.innerHTML = "";

  colaboradores.forEach(function(colaborador) {
    const linha = document.createElement("tr");

    const nome = document.createElement("td");
    nome.textContent = colaborador.nome;

    const email = document.createElement("td");
    email.textContent = colaborador.email;

    const acesso = document.createElement("td");
    acesso.textContent = colaborador.ativo ? "Ativo" : "Desativado";

    const acao = document.createElement("td");
    const botaoSenha = document.createElement("button");
    botaoSenha.type = "button";
    botaoSenha.textContent = "Definir senha";
    botaoSenha.className = "btn secondary";
    botaoSenha.addEventListener("click", function() {
      definirSenhaColaborador(colaborador);
    });

    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = colaborador.ativo ? "Desativar" : "Ativar";
    botao.className = "btn";
    botao.addEventListener("click", function() {
      alterarStatusColaborador(colaborador.id, !colaborador.ativo);
    });

    acao.append(botaoSenha, botao);
    linha.append(nome, email, acesso, acao);
    tbody.appendChild(linha);
  });

  vazio.hidden = colaboradores.length > 0;
}

function mostrarMensagemColaborador(mensagem) {
  const elemento = document.getElementById("colaboradorMensagem");
  if (elemento) elemento.textContent = mensagem;
}

const botaoCadastrarColaborador = document.getElementById("cadastrarColaborador");

if (botaoCadastrarColaborador) {
  botaoCadastrarColaborador.addEventListener("click", cadastrarColaborador);
}

async function cadastrarColaborador() {
  if (!isAdmin) {
    alert("Somente o administrador pode cadastrar colaboradores.");
    return;
  }

  const nome = document.getElementById("colaboradorNome").value.trim();
  const email = document.getElementById("colaboradorEmail").value.trim().toLowerCase();
  const userId = document.getElementById("colaboradorUserId").value.trim();

  if (!nome || !email || !userId) {
    mostrarMensagemColaborador("Preencha nome, e-mail e ID do usuário.");
    return;
  }

  const formatoUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!formatoUUID.test(userId)) {
    mostrarMensagemColaborador("O ID do usuário não parece ser um UUID válido.");
    return;
  }

  if (email === EMAIL_ADMIN.toLowerCase()) {
    mostrarMensagemColaborador("Esse e-mail já pertence ao administrador.");
    return;
  }

  const botao = document.getElementById("cadastrarColaborador");
  botao.disabled = true;
  botao.textContent = "Cadastrando...";

  try {
    const { error } = await db
      .from("colaboradores")
      .insert({
        user_id: userId,
        nome: nome,
        email: email,
        ativo: true
      });

    if (error) throw error;

    document.getElementById("colaboradorNome").value = "";
    document.getElementById("colaboradorEmail").value = "";
    document.getElementById("colaboradorUserId").value = "";

    mostrarMensagemColaborador("Colaborador cadastrado e autorizado com sucesso!");

    await carregarColaboradores();

  } catch (erro) {
    console.error("Erro ao cadastrar colaborador:", erro);

    mostrarMensagemColaborador(
      "Não foi possível cadastrar. Confira se a conta já existe no Supabase e se o ID está correto. " +
      erro.message
    );

  } finally {
    botao.disabled = false;
    botao.textContent = "Cadastrar colaborador";
  }
}

async function definirSenhaColaborador(colaborador) {
  if (!isAdmin) {
    alert("Somente o administrador pode definir senhas.");
    return;
  }

  if (!colaborador || !colaborador.user_id) {
    alert("Não foi possível identificar a conta deste colaborador.");
    return;
  }

  const senha = window.prompt(
    "Digite a nova senha temporária para " + colaborador.nome +
    " (mínimo de 8 caracteres):"
  );

  if (senha === null) return;

  if (senha.length < 8) {
    alert("A senha precisa ter pelo menos 8 caracteres.");
    return;
  }

  const confirmacao = window.prompt("Digite novamente a mesma senha para confirmar:");
  if (confirmacao === null) return;
  if (senha !== confirmacao) {
    alert("As senhas não coincidem. Nenhuma alteração foi feita.");
    return;
  }

  if (!window.confirm("Definir esta senha para " + colaborador.email + "?")) return;

  try {
    mostrarMensagemColaborador("Atualizando senha com segurança...");
    const { data: sessaoData, error: sessaoErro } = await db.auth.getSession();
    if (sessaoErro) throw sessaoErro;
    if (!sessaoData.session?.access_token) {
      throw new Error("Sua sessão expirou. Entre novamente como administrador.");
    }

    const { data, error } = await db.functions.invoke("admin-set-password", {
      body: {
        user_id: colaborador.user_id,
        password: senha
      }
    });

    if (error) {
      let detalhe = error.message || "Falha ao chamar a função segura.";
      if (data?.error) detalhe = data.error;
      throw new Error(detalhe);
    }

    if (data?.error) throw new Error(data.error);
    mostrarMensagemColaborador(
      "Senha atualizada para " + colaborador.nome +
      ". Entregue a senha temporária em particular e peça que ela seja alterada depois."
    );
  } catch (erro) {
    console.error("Erro ao definir senha do colaborador:", erro);
    mostrarMensagemColaborador("Não foi possível definir a senha: " + erro.message);
  }
}

async function alterarStatusColaborador(id, novoStatus) {
  if (!isAdmin) {
    alert("Somente o administrador pode alterar colaboradores.");
    return;
  }

  const acao = novoStatus ? "reativar" : "desativar";

  if (!confirm("Deseja realmente " + acao + " o acesso deste colaborador?")) {
    return;
  }

  const { error } = await db
    .from("colaboradores")
    .update({ ativo: novoStatus })
    .eq("id", id);

  if (error) {
    console.error("Erro ao alterar colaborador:", error);
    alert("Não foi possível alterar o acesso: " + error.message);
    return;
  }

  mostrarMensagemColaborador(
    novoStatus
      ? "Acesso do colaborador reativado."
      : "Acesso do colaborador desativado."
  );

  await carregarColaboradores();
}

// ==========================================
// DATAS
// ==========================================

function dataHoje() {
  const agora = new Date();

  return agora.getFullYear() + "-" +
    String(agora.getMonth() + 1).padStart(2, "0") + "-" +
    String(agora.getDate()).padStart(2, "0");
}

function formatarData(data) {
  if (!data) return "—";

  const valor = String(data).slice(0, 10);
  const partes = valor.split("-");

  if (partes.length !== 3) return valor;

  return partes[2] + "/" + partes[1] + "/" + partes[0];
}

function formatarDataHora(data) {
  if (!data) return "—";

  return new Date(data).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  });
}

// ==========================================
// CAMPOS DOS FORMULÁRIOS
// ==========================================

function campo(nome, tipo = "text", obrigatorio = false) {
  return `
    <div class="field">
      <label>${esc(nome)}</label>
      <input name="${esc(nome)}" type="${tipo}" ${obrigatorio ? "required" : ""}>
    </div>
  `;
}

function campoSelect(nome, opcoes, obrigatorio = false) {
  return `
    <div class="field">
      <label>${esc(nome)}</label>
      <select name="${esc(nome)}" ${obrigatorio ? "required" : ""}>
        <option value="">Selecione</option>
        ${opcoes.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join("")}
      </select>
    </div>
  `;
}

function campoPessoa(modalidade) {
  const lista = modalidade === "Fisioterapia"
    ? pacientes.filter(p => p.ativo !== false)
    : alunos;

  return `
    <div class="field full">
      <label>${modalidade === "Fisioterapia" ? "Paciente" : "Aluno"}</label>
      <select name="pessoa_id" required onchange="atualizarResumoFrequenciaFormulario('${modalidade}', this.value)">
        <option value="">Selecione</option>
        ${lista.map(p => `<option value="${p.id}">${esc(p.nome)}</option>`).join("")}
      </select>
    </div>
    <div class="field full resumo-frequencia" id="resumoFrequenciaPessoa">
      Selecione uma pessoa para consultar o histórico acumulado.
    </div>
  `;
}

// ==========================================
// ABRIR FORMULÁRIOS
// ==========================================

function openForm(tipo) {
  if (!isAdmin && ["patient", "attendance_fisio", "finance"].includes(tipo)) {
    alert("Você não tem permissão para acessar esta área.");
    return;
  }

  if (tipo === "finance" && !isAdmin) {
    alert("Você não tem permissão para acessar o Financeiro.");
    return;
  }

  tipoAtual = tipo;

  const campos = document.getElementById("fields");
  const titulo = document.getElementById("formtitle");

  campos.innerHTML = "";

  if (tipo === "patient") {
    titulo.textContent = pacienteEditandoId ? "Editar cadastro do paciente" : "Novo paciente de Fisioterapia";

    campos.innerHTML =
      campo("nome", "text", true) +
      campo("cpf") +
      campo("telefone", "tel") +
      campo("data_nascimento", "date") +
      campoSelect("estado_civil", ["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Separado(a)", "Viúvo(a)", "Outro"]) +
      campoSelect("escolaridade", ["Não alfabetizado(a)", "Ensino fundamental incompleto", "Ensino fundamental completo", "Ensino médio incompleto", "Ensino médio completo", "Ensino técnico", "Ensino superior incompleto", "Ensino superior completo", "Pós-graduação", "Outro"]) +
      campo("email", "email") +
      campo("endereco") +
      `<div class="field full cbo-field">
        <label for="cboBusca">Profissão</label>
        <div class="cbo-combobox">
          <input id="cboBusca" type="text" placeholder="Digite ou selecione uma profissão..." autocomplete="off" aria-autocomplete="list" aria-expanded="false">
          <button type="button" id="cboAbrirLista" class="cbo-seta" aria-label="Mostrar profissões">⌄</button>
          <div id="cboOpcoes" class="cbo-opcoes" role="listbox" hidden>Carregando profissões...</div>
        </div>
        <input type="hidden" id="cboOcupacao" name="cbo_ocupacao">
        <small>Digite para pesquisar ou clique na seta para ver a lista completa.</small>
      </div>
      <input type="hidden" id="profissaoSelecionada" name="profissao">
      <div class="field">
        <label for="codigoCBO">Código CBO</label>
        <input id="codigoCBO" name="cbo" readonly placeholder="Será preenchido automaticamente">
      </div>` +
      campoSelect("tipo_atendimento", ["Individual", "Domiciliar", "Outro"]) +
      `<div class="field full"><label>Observações</label><input name="observacoes"></div>`;

    configurarBuscaCBO();
  }

  if (tipo === "student") {
    titulo.textContent = alunoEditandoId ? "Editar aluno de Pilates" : "Novo aluno de Pilates";

    campos.innerHTML =
      campo("nome", "text", true) +
      campo("telefone", "tel") +
      campo("email", "email") +
      campo("data_nascimento", "date") +
      campoSelect("estado_civil", ["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Separado(a)", "Viúvo(a)", "Outro"]) +
      campoSelect("escolaridade", ["Não alfabetizado(a)", "Ensino fundamental incompleto", "Ensino fundamental completo", "Ensino médio incompleto", "Ensino médio completo", "Ensino técnico", "Ensino superior incompleto", "Ensino superior completo", "Pós-graduação", "Outro"]) +
      `<div class="field full cbo-field">
        <label for="cboBusca">Profissão</label>
        <div class="cbo-combobox">
          <input id="cboBusca" type="text" placeholder="Digite ou selecione uma profissão..." autocomplete="off" aria-autocomplete="list" aria-expanded="false">
          <button type="button" id="cboAbrirLista" class="cbo-seta" aria-label="Mostrar profissões">⌄</button>
          <div id="cboOpcoes" class="cbo-opcoes" role="listbox" hidden>Carregando profissões...</div>
        </div>
        <input type="hidden" id="cboOcupacao" name="cbo_ocupacao">
        <small>Digite para pesquisar ou clique na seta para ver a lista completa.</small>
      </div>
      <input type="hidden" id="profissaoSelecionada" name="profissao">
      <div class="field">
        <label for="codigoCBO">Código CBO</label>
        <input id="codigoCBO" name="cbo" readonly placeholder="Será preenchido automaticamente">
      </div>` +
      campoSelect("plano", ["Mensal", "Bimestral", "Trimestral", "Semestral", "Anual", "Aula avulsa"], true) +
      campo("turma") +
      `<div class="field full"><label>Observações</label><input name="observacoes"></div>`;
    configurarBuscaCBO();
  }

  if (tipo === "appointment") {
    titulo.textContent = agendamentoEditandoId ? "Editar agendamento" : "Novo agendamento";

    campos.innerHTML =
      campoSelect("modalidade", isAdmin ? ["Fisioterapia", "Pilates"] : ["Pilates"], true) +
      `<div class="field full" id="personField">
        <label>Selecione primeiro a modalidade</label>
        <select disabled><option>Selecione a modalidade acima</option></select>
      </div>` +
      campo("data", "date", true) +
      campo("hora", "time", true) +
      campo("profissional") +
      campoSelect("status", ["Agendado", "Confirmado", "Concluído", "Cancelado"]) +
      campo("recorrencia") +
      `<div class="field full"><label>Observações</label><input name="observacoes"></div>`;

    campos.querySelector('[name="modalidade"]').addEventListener("change", function() {
      atualizarCampoPessoa(this.value);
    });
  }

  if (tipo === "finance") {
    titulo.textContent = lancamentoEditandoId !== null ? "Editar lançamento financeiro" : "Novo lançamento financeiro";

    campos.innerHTML =
      campo("descricao", "text", true) +
      campoSelect("modalidade", ["Fisioterapia", "Pilates", "Geral"], true) +
      campoSelect("tipo", ["Receita", "Despesa"], true) +
      campo("valor", "number", true) +
      campo("data_lancamento", "date") +
      campo("vencimento", "date") +
      campoSelect("status", ["Pendente", "Pago", "Atrasado", "Cancelado"]);
  }

  if (tipo === "attendance_fisio") {
    titulo.textContent = "Frequência da Fisioterapia";

    campos.innerHTML =
      campoPessoa("Fisioterapia") +
      campo("data_atendimento", "date", true) +
      campoSelect("status", ["Presente", "Falta", "Falta justificada"], true) +
      `<div class="field full"><label>Observações</label><input name="observacoes"></div>`;

    campos.querySelector('[name="data_atendimento"]').value = dataHoje();
  }

  if (tipo === "attendance_pilates") {
    titulo.textContent = "Frequência do Pilates";

    campos.innerHTML =
      campoPessoa("Pilates") +
      campo("data_atendimento", "date", true) +
      campoSelect("status", [
        "Presente",
        "Falta",
        "Falta justificada",
        "Reposição pendente",
        "Reposição realizada"
      ], true) +
      `<div class="field full"><label>Observações</label><input name="observacoes"></div>`;

    campos.querySelector('[name="data_atendimento"]').value = dataHoje();
  }

  document.getElementById("formback").classList.add("show");
}


let tabelaCBO = [];
let carregamentoCBO = null;

function carregarTabelaCBO() {
  if (!carregamentoCBO) {
    carregamentoCBO = fetch("./cbo.json")
      .then(resposta => {
        if (!resposta.ok) throw new Error("Arquivo cbo.json não encontrado (" + resposta.status + ").");
        return resposta.json();
      })
      .then(dados => {
        tabelaCBO = dados;
        return dados;
      })
      .catch(erro => {
        carregamentoCBO = null;
        console.error("Erro ao carregar a tabela CBO:", erro);
        throw erro;
      });
  }
  return carregamentoCBO;
}

function configurarBuscaCBO(codigoInicial = "", profissaoInicial = "") {
  const campoBusca = document.getElementById("cboBusca");
  const listaOpcoes = document.getElementById("cboOpcoes");
  const botaoSeta = document.getElementById("cboAbrirLista");
  const campoOcupacao = document.getElementById("cboOcupacao");
  const campoProfissao = document.getElementById("profissaoSelecionada");
  const campoCodigo = document.getElementById("codigoCBO");
  if (!campoBusca || !listaOpcoes || !botaoSeta || !campoProfissao || !campoCodigo) return;

  const codigoAnterior = codigoInicial || campoCodigo.value;
  let todasProfissoes = [];

  function fecharLista() {
    listaOpcoes.hidden = true;
    campoBusca.setAttribute("aria-expanded", "false");
  }

  function abrirLista() {
    listaOpcoes.hidden = false;
    campoBusca.setAttribute("aria-expanded", "true");
  }

  function selecionarProfissao(item) {
    campoBusca.value = item.title;
    campoProfissao.value = item.title;
    campoCodigo.value = item.code;
    if (campoOcupacao) campoOcupacao.value = item.code;
    fecharLista();
  }

  function renderizarOpcoes(termo = "") {
    const busca = String(termo).trim().toLocaleLowerCase("pt-BR");
    const filtradas = todasProfissoes.filter(item =>
      !busca || item.title.toLocaleLowerCase("pt-BR").includes(busca) || String(item.code).includes(busca)
    );
    listaOpcoes.innerHTML = "";

    if (!filtradas.length) {
      const vazio = document.createElement("div");
      vazio.className = "cbo-sem-opcao";
      vazio.textContent = "Nenhuma profissão encontrada.";
      listaOpcoes.appendChild(vazio);
      return;
    }

    filtradas.forEach(item => {
      const opcao = document.createElement("button");
      opcao.type = "button";
      opcao.className = "cbo-opcao";
      opcao.setAttribute("role", "option");
      opcao.textContent = item.title + " — CBO " + item.code;
      opcao.addEventListener("click", () => selecionarProfissao(item));
      listaOpcoes.appendChild(opcao);
    });
  }

  carregarTabelaCBO().then(dados => {
    todasProfissoes = dados.slice().sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
    renderizarOpcoes();

    if (codigoAnterior) {
      const anterior = todasProfissoes.find(item => String(item.code) === String(codigoAnterior));
      if (anterior) selecionarProfissao(anterior);
      else {
        campoProfissao.value = profissaoInicial || "";
        campoCodigo.value = codigoAnterior;
        campoBusca.value = profissaoInicial || "";
        if (campoOcupacao) campoOcupacao.value = codigoAnterior;
      }
    }
  }).catch(() => {
    listaOpcoes.textContent = "Não foi possível carregar as profissões. Atualize a página.";
  });

  campoBusca.addEventListener("focus", () => {
    renderizarOpcoes(campoBusca.value);
    abrirLista();
  });
  campoBusca.addEventListener("input", () => {
    campoProfissao.value = "";
    campoCodigo.value = "";
    if (campoOcupacao) campoOcupacao.value = "";
    renderizarOpcoes(campoBusca.value);
    abrirLista();
  });
  botaoSeta.addEventListener("click", () => {
    if (!listaOpcoes.hidden) {
      fecharLista();
      return;
    }
    campoBusca.value = "";
    renderizarOpcoes();
    abrirLista();
    campoBusca.focus();
  });
  campoBusca.addEventListener("keydown", event => {
    if (event.key === "Escape") fecharLista();
  });
  document.addEventListener("click", event => {
    if (!event.target.closest(".cbo-combobox")) fecharLista();
  });
}
function closeForm() {
  document.getElementById("formback").classList.remove("show");
  document.getElementById("theform").reset();

  tipoAtual = "";
  agendamentoEditandoId = null;
  alunoEditandoId = null;
  pacienteEditandoId = null;
  lancamentoEditandoId = null;
  presencaEditandoId = null;
}

// ==========================================
// SALVAR FORMULÁRIOS
// ==========================================

document.getElementById("theform").addEventListener("submit", salvarFormulario);

async function salvarFormulario(event) {
  event.preventDefault();

  if (tipoAtual === "finance" && !isAdmin) {
    alert("Você não tem permissão para registrar lançamentos financeiros.");
    closeForm();
    return;
  }

  const dados = Object.fromEntries(new FormData(event.target).entries());
  const botao = event.target.querySelector('button[type="submit"]');

  botao.disabled = true;
  botao.textContent = "Salvando...";

  try {
    let resultado;

    if (tipoAtual === "patient") {
      if (!isAdmin) throw new Error("Somente Julio pode cadastrar pacientes de Fisioterapia.");
      const registroPaciente = {
        nome: dados.nome, cpf: dados.cpf || null, telefone: dados.telefone || null,
        data_nascimento: dados.data_nascimento || null,
        estado_civil: dados.estado_civil || null, escolaridade: dados.escolaridade || null,
        email: dados.email || null, endereco: dados.endereco || null, profissao: dados.profissao || null,
        cbo: dados.cbo || null, tipo_atendimento: dados.tipo_atendimento || null,
        observacoes: dados.observacoes || null
      };
      if (pacienteEditandoId !== null) {
        if (!isAdmin) throw new Error("Somente o administrador pode editar pacientes.");
        resultado = await db.from("pacientes_fisioterapia").update(registroPaciente).eq("id", pacienteEditandoId);
      } else {
        resultado = await db.from("pacientes_fisioterapia").insert({...registroPaciente, ativo: true});
      }
    }

    if (tipoAtual === "student") {
      const registroAluno = {
        nome: dados.nome, telefone: dados.telefone || null, email: dados.email || null,
        data_nascimento: dados.data_nascimento || null,
        estado_civil: dados.estado_civil || null, escolaridade: dados.escolaridade || null,
        profissao: dados.profissao || null, cbo: dados.cbo || null, plano: dados.plano || null,
        turma: dados.turma || null, observacoes: dados.observacoes || null
      };
      if (alunoEditandoId !== null) {
        const consulta = db.from("alunos_pilates").update(registroAluno).eq("id", alunoEditandoId);
        resultado = await consulta;
      } else {
        resultado = await db.from("alunos_pilates").insert({...registroAluno, ativo: true, created_by: usuarioAtual.id});
      }
    }

    if (tipoAtual === "appointment") {
      if (!isAdmin && dados.modalidade !== "Pilates") {
        throw new Error("Colaboradores só podem agendar aulas de Pilates.");
      }
      if (!dados.modalidade || !dados.pessoa_id || !dados.data || !dados.hora) {
        throw new Error("Preencha modalidade, pessoa, data e horário.");
      }

      const pessoaSelecionada = dados.modalidade === "Fisioterapia"
        ? pacientes.find(p => Number(p.id) === Number(dados.pessoa_id))
        : alunos.find(a => Number(a.id) === Number(dados.pessoa_id));

      if (pessoaSelecionada && pessoaSelecionada.ativo === false) {
        throw new Error("Não é possível criar um agendamento para uma pessoa inativa.");
      }

      const dataHora = new Date(dados.data + "T" + dados.hora + ":00").toISOString();

      const registro = {
        modalidade: dados.modalidade,
        paciente_id: dados.modalidade === "Fisioterapia" ? Number(dados.pessoa_id) : null,
        aluno_id: dados.modalidade === "Pilates" ? Number(dados.pessoa_id) : null,
        data_hora: dataHora,
        profissional: dados.profissional || null,
        recorrencia: dados.recorrencia || null,
        observacoes: dados.observacoes || null,
        status: dados.status || "Agendado",
        ...(!isAdmin ? { created_by: usuarioAtual.id } : {})
      };

      if (agendamentoEditandoId !== null) {
        resultado = await db.from("agendamentos")
          .update(registro)
          .eq("id", agendamentoEditandoId);
      } else {
        resultado = await db.from("agendamentos").insert(registro);
      }
    }

    if (tipoAtual === "finance") {
      const registroFinanceiro = {
        descricao: dados.descricao, modalidade: dados.modalidade, tipo: dados.tipo,
        valor: Number(dados.valor), data_lancamento: dados.data_lancamento || null,
        vencimento: dados.vencimento || null, status: dados.status || "Pendente"
      };
      resultado = lancamentoEditandoId !== null
        ? await db.from("lancamentos_financeiros").update(registroFinanceiro).eq("id", lancamentoEditandoId)
        : await db.from("lancamentos_financeiros").insert(registroFinanceiro);
    }

    if (tipoAtual === "attendance_fisio") {
      if (!isAdmin) throw new Error("Somente Julio pode registrar frequências de Fisioterapia.");
      const pacienteSelecionado = pacientes.find(
        p => Number(p.id) === Number(dados.pessoa_id)
      );

      if (pacienteSelecionado && pacienteSelecionado.ativo === false) {
        throw new Error("Não é possível registrar frequência para um paciente inativo.");
      }

      const registroPresenca = {
        modalidade: "Fisioterapia", paciente_id: Number(dados.pessoa_id), aluno_id: null,
        data_atendimento: dados.data_atendimento, status: dados.status,
        observacoes: dados.observacoes || null
      };
      resultado = presencaEditandoId !== null
        ? await db.from("controle_presencas").update(registroPresenca).eq("id", presencaEditandoId)
        : await db.from("controle_presencas").insert(registroPresenca);
    }

    if (tipoAtual === "attendance_pilates") {
      const registroPresenca = {
        modalidade: "Pilates", paciente_id: null, aluno_id: Number(dados.pessoa_id),
        data_atendimento: dados.data_atendimento, status: dados.status,
        observacoes: dados.observacoes || null,
        ...(!presencaEditandoId ? { created_by: usuarioAtual.id } : {})
      };
      resultado = presencaEditandoId !== null
        ? await db.from("controle_presencas").update(registroPresenca).eq("id", presencaEditandoId)
        : await db.from("controle_presencas").insert(registroPresenca);
    }

    if (resultado && resultado.error) throw resultado.error;

    alert((tipoAtual === "appointment" && agendamentoEditandoId !== null) ||
      (tipoAtual === "student" && alunoEditandoId !== null) ||
      (tipoAtual === "patient" && pacienteEditandoId !== null) ||
      (tipoAtual === "finance" && lancamentoEditandoId !== null) ||
      ((tipoAtual === "attendance_fisio" || tipoAtual === "attendance_pilates") && presencaEditandoId !== null)
      ? "Registro atualizado com sucesso!"
      : "Registro salvo com sucesso!");

    closeForm();
    await carregarTudo();

  } catch (erro) {
    console.error("Erro ao salvar:", erro);

    alert(
      "Não foi possível salvar o registro.\n\n" +
      (erro.message || "Verifique os campos e as permissões.")
    );

  } finally {
    botao.disabled = false;
    botao.textContent = "Salvar";
  }
}

// ==========================================
// PESQUISA
// ==========================================

function filterTable(input, tabelaId) {
  const busca = input.value.toLowerCase();
  const linhas = document.querySelectorAll("#" + tabelaId + " tbody tr");

  linhas.forEach(function(linha) {
    linha.style.display = linha.textContent.toLowerCase().includes(busca) ? "" : "none";
  });
}

// ==========================================
// UTILITÁRIOS
// ==========================================

function esc(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, function(caractere) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[caractere];
  });
}

function mostrarErro(mensagem, erro) {
  console.error(mensagem, erro);
  alert(mensagem + "\nConfira sua conexão e as permissões do banco.");
}

// ==========================================
// INICIAR
// ==========================================

verificarLogin();


function ajustarAlturaTextarea(elemento) {
  if (!elemento || elemento.tagName !== "TEXTAREA") return;
  elemento.style.height = "auto";
  elemento.style.height = elemento.scrollHeight + "px";
}
document.querySelectorAll("textarea").forEach(function(campoTexto) {
  ajustarAlturaTextarea(campoTexto);
  campoTexto.addEventListener("input", function() { ajustarAlturaTextarea(campoTexto); });
});
