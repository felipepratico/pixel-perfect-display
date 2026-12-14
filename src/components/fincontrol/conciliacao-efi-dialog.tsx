import {
  AlertCircle,
  ArrowRight,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  FileCode,
  FileSpreadsheet,
  HelpCircle,
  Link2,
  RefreshCw,
  Search,
  Sparkles,
  UploadCloud,
  UserCheck,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  calcularValoresBaixaTitulo,
  conciliarItensExtrato,
  lerArquivoEfi,
  emailsDoArquivoPorCliente,
  normalizarNomeParaComparacao,
  resolverClientePrincipalPorCnpj,
  ROTULO_STATUS_EFI,
  salvarAliasBancario,
  type ClienteAliasBancario,
  type ItemExtratoProcessado,
  type MatchConciliacao,
} from "@/lib/conciliacao-efi";
import type { ConfiguracoesFinanceiras } from "@/lib/configuracoes-financeiras";
import { formatCurrency, parseNumber, type ClienteRef, type Titulo } from "@/lib/fincontrol";
import { useTituloMutations } from "@/lib/use-titulos";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";

export function ConciliacaoEfiDialog({
  open,
  titulosAbertos,
  titulosPagos = [],
  clientesCadastrados,
  aliasesBancarios,
  aliasesCnpj,
  configFinanceira,
  initialJsonData,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  titulosAbertos: Titulo[];
  titulosPagos?: Titulo[];
  clientesCadastrados: ClienteRef[];
  aliasesBancarios: ClienteAliasBancario[];
  aliasesCnpj?: any[];
  configFinanceira: ConfiguracoesFinanceiras | null;
  initialJsonData?: unknown[] | null;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}) {
  const { patchMany, saveTitulo, insertMany } = useTituloMutations();
  const queryClient = useQueryClient();
  const [lancando, setLancando] = useState<string | null>(null);
  const [subFiltroNaoEncontrados, setSubFiltroNaoEncontrados] = useState<
    "todos" | "identificados" | "nao-cadastrados"
  >("todos");
  const [confirmarLancarTodosOpen, setConfirmarLancarTodosOpen] = useState(false);
  const [lancandoTodos, setLancandoTodos] = useState(false);

  async function atualizarEmails(itens: Parameters<typeof emailsDoArquivoPorCliente>[0]) {
    const lista = emailsDoArquivoPorCliente(itens, clientesCadastrados, aliasesCnpj ?? []);
    let ok = 0;
    for (const { clienteId, email } of lista) {
      const { error } = await supabase.from("clientes").update({ email }).eq("id", clienteId);
      if (!error) ok++;
    }
    if (ok > 0) {
      toast.success(`E-mail atualizado no cadastro de ${ok} cliente(s).`);
      queryClient.invalidateQueries({ queryKey: ["clientes"] });
    }
  }

  type ClienteMatchInfo = ClienteRef & {
    telefone?: string;
    nome_contato?: string | null;
    valor_pratico?: number;
    valor_base?: number;
    vencimento?: number;
  };

  function clienteDoItem(doc: string | null): ClienteMatchInfo | null {
    if (!doc) return null;
    const exato = clientesCadastrados.find((c) => (c.cnpj ?? "").replace(/\D/g, "") === doc);
    const id = exato?.id ?? resolverClientePrincipalPorCnpj(doc, aliasesCnpj ?? [], clientesCadastrados);
    return (clientesCadastrados.find((c) => c.id === id) ?? null) as ClienteMatchInfo | null;
  }

  function clienteDoMatch(m: MatchConciliacao): ClienteMatchInfo | null {
    const porDoc = clienteDoItem(m.extrato.documento);
    if (porDoc) return porDoc;

    const nomeNorm = normalizarNomeParaComparacao(m.extrato.nomePagador);
    if (!nomeNorm) return null;

    const alias = aliasesBancarios.find(
      (a) => a.cliente_id && normalizarNomeParaComparacao(a.nome_extrato) === nomeNorm,
    );
    if (alias?.cliente_id) {
      const porAlias = clientesCadastrados.find((c) => c.id === alias.cliente_id);
      if (porAlias) return porAlias as ClienteMatchInfo;
    }

    const porNome = clientesCadastrados.find(
      (c) => normalizarNomeParaComparacao(c.razao_social) === nomeNorm,
    );
    return (porNome as ClienteMatchInfo) ?? null;
  }

  /** Título em aberto já existente do mesmo cliente no mês de referência. */
  function tituloAbertoExistente(cliId: string, mesAno: string): Titulo | null {
    return (
      titulosAbertos.find(
        (t) => t.cliente_id === cliId && t.mes_ano === mesAno && !t.deleted_at,
      ) ?? null
    );
  }

  function montarPayloadTituloPago(m: MatchConciliacao, cli: ClienteMatchInfo) {
    const venc = m.extrato.vencimentoOriginal; // DD/MM/AAAA
    const nominal =
      m.extrato.valorOriginal ??
      (parseNumber(cli.valor_base) > 0 ? parseNumber(cli.valor_base) : m.extrato.valor);
    const base: Titulo = {
      id: "",
      cliente_id: cli.id,
      cliente: cli.razao_social,
      cnpj: cli.cnpj ?? "",
      telefone: cli.telefone ?? "",
      nome_contato: cli.nome_contato ?? null,
      mensal_site: nominal,
      mensal_real: Number(cli.valor_pratico) || 0,
      custo_boleto: m.extrato.taxaEfi ?? configFinanceira?.custo_boleto_padrao ?? 3.45,
      francisco_pct: configFinanceira?.percentual_repasse_francisco ?? 5,
      vencimento: venc ? Number(venc.slice(0, 2)) : Number(cli.vencimento) || 5,
      mes_ano: m.extrato.mesVencimento ?? m.extrato.dataOriginal.slice(3, 10),
      tipo_cobranca: "RECORRENTE",
      status_assinatura: "ATIVO",
      situacao: "ABERTO",
      deleted_at: null,
      pago_em: null,
      forma_pagamento: null,
      dias_atraso: null,
      efi_status: "",
      efi_link_pagamento: "",
      efi_linha_digitavel: "",
    };
    const valores = calcularValoresBaixaTitulo({
      titulo: base,
      valorPago: m.extrato.valor,
      dataPagamentoIso: m.extrato.dataIso,
      config: configFinanceira,
    });
    const {
      id: _id,
      deleted_at: _d,
      efi_status: _e1,
      efi_link_pagamento: _e2,
      efi_linha_digitavel: _e3,
      ...input
    } = base;
    return { base, payload: { ...input, ...valores, situacao: "PAGO" } };
  }

  // Cria o lançamento do mês (que ainda não existe) já baixado como PAGO
  async function lancarComoPago(m: MatchConciliacao) {
    const cli = clienteDoMatch(m);
    if (!cli) return;
    setLancando(m.extrato.id);
    try {
      const { base, payload } = montarPayloadTituloPago(m, cli);
      const existente = tituloAbertoExistente(cli.id, base.mes_ano);
      if (existente) {
        const valores = calcularValoresBaixaTitulo({
          titulo: existente,
          valorPago: m.extrato.valor,
          dataPagamentoIso: m.extrato.dataIso,
          config: configFinanceira,
        });
        await patchMany.mutateAsync({ ids: [existente.id], values: valores });
      } else {
        await saveTitulo.mutateAsync({ values: payload as any });
      }
      if (m.salvarVinculo && m.extrato.nomePagador) {
        const existeAlias = aliasesBancarios.some(
          (a) =>
            normalizarNomeParaComparacao(a.nome_extrato) ===
            normalizarNomeParaComparacao(m.extrato.nomePagador),
        );
        if (!existeAlias) {
          await salvarAliasBancario(cli.id, m.extrato.nomePagador);
        }
      }
      setMatches((prev) =>
        prev.map((x) =>
          x.extrato.id === m.extrato.id
            ? { ...x, tituloJaPago: { ...base, ...payload } as Titulo }
            : x,
        ),
      );
      toast.success(`Lançado e baixado: ${cli.razao_social} (${base.mes_ano}).`);
      if (onSuccess) onSuccess();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível lançar.");
    } finally {
      setLancando(null);
    }
  }

  const [cadastrando, setCadastrando] = useState<string | null>(null);

  // Cadastra o cliente que não existe no sistema com os dados da Efí e lança o pagamento
  async function cadastrarELancar(m: MatchConciliacao) {
    setCadastrando(m.extrato.id);
    try {
      const raw = m.extrato.raw as { customer?: { name?: string | null; email?: string | null; phone_number?: string | null } | null };
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sessão expirada. Entre novamente.");
      const venc = m.extrato.vencimentoOriginal;
      const valorBase = m.extrato.valorOriginal ?? m.extrato.valor;
      const { data, error } = await supabase
        .from("clientes")
        .insert({
          user_id: auth.user.id,
          razao_social: (m.extrato.nomePagador || "CLIENTE EFÍ").toUpperCase(),
          cnpj: m.extrato.documento ?? "",
          email: raw.customer?.email ?? "",
          telefone: String(raw.customer?.phone_number ?? "").replace(/\D/g, ""),
          valor_base: valorBase,
          vencimento: venc ? Number(venc.slice(0, 2)) : 5,
          status: "ATIVO",
        } as any)
        .select("*")
        .single();
      if (error) throw error;
      const cli = data as unknown as ClienteMatchInfo;
      const { base, payload } = montarPayloadTituloPago(m, cli);
      await saveTitulo.mutateAsync({ values: payload as any });
      setMatches((prev) =>
        prev.map((x) =>
          x.extrato.id === m.extrato.id
            ? { ...x, tituloJaPago: { ...base, ...payload } as Titulo }
            : x,
        ),
      );
      queryClient.invalidateQueries({ queryKey: ["clientes"] });
      toast.success(`Cliente cadastrado e pagamento lançado: ${cli.razao_social} (${base.mes_ano}).`);
      if (onSuccess) onSuccess();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível cadastrar o cliente.");
    } finally {
      setCadastrando(null);
    }
  }

  const [matches, setMatches] = useState<MatchConciliacao[]>([]);
  const [activeTab, setActiveTab] = useState<"encontrados" | "ja-baixados" | "nao-encontrados">("encontrados");
  const [carregandoArquivo, setCarregandoArquivo] = useState(false);
  const [erroArquivo, setErroArquivo] = useState<string | null>(null);
  const [salvandoBaixa, setSalvandoBaixa] = useState(false);
  const [filtroBusca, setFiltroBusca] = useState("");

  const [ignorados, setIgnorados] = useState<Record<string, number>>({});
  const [formatoArquivo, setFormatoArquivo] = useState<"relatorio" | "extrato" | null>(null);

  // Lê o conteúdo JSON (relatório de cobranças ou extrato) e concilia com os títulos abertos
  function conciliarConteudo(conteudo: unknown): boolean {
    const leitura = lerArquivoEfi(conteudo);
    setIgnorados(leitura.ignorados);
    setFormatoArquivo(leitura.formato);

    if (leitura.itens.length === 0) {
      const totalIgnorados = Object.values(leitura.ignorados).reduce((a, b) => a + b, 0);
      setErroArquivo(
        totalIgnorados > 0
          ? `O arquivo tem ${totalIgnorados} cobrança(s), mas nenhuma está paga.`
          : "Não encontramos pagamentos neste arquivo. Use o relatório de cobranças ou o extrato JSON da Efí.",
      );
      return false;
    }

    const resultado = conciliarItensExtrato({
      itens: leitura.itens,
      titulosAbertos,
      aliases: aliasesBancarios,
      aliasesCnpj: aliasesCnpj ?? [],
      clientesCadastrados,
      titulosPagos,
    });
    setMatches(resultado);
    void atualizarEmails(leitura.itens);

    const encontradosCount = resultado.filter((m) => m.titulo !== null).length;
    const jaBaixadosCount = resultado.filter((m) => m.titulo === null && m.tituloJaPago).length;
    const naoEncontradosCount = resultado.length - encontradosCount - jaBaixadosCount;
    toast.success(
      `${resultado.length} pagamento(s) lido(s): ${encontradosCount} para baixar, ${jaBaixadosCount} já baixado(s) e ${naoEncontradosCount} não encontrado(s).`,
    );
    setActiveTab(
      encontradosCount > 0
        ? "encontrados"
        : naoEncontradosCount > 0
          ? "nao-encontrados"
          : "ja-baixados",
    );
    return true;
  }

  // Processa arquivo JSON carregado pelo usuário
  async function processarArquivoJson(file: File) {
    setCarregandoArquivo(true);
    setErroArquivo(null);
    try {
      const text = await file.text();
      conciliarConteudo(JSON.parse(text));
    } catch (err) {
      console.error("Erro ao ler JSON da Efí:", err);
      setErroArquivo(
        "Não foi possível processar o arquivo. Verifique se o formato é um JSON válido da Efí.",
      );
    } finally {
      setCarregandoArquivo(false);
    }
  }

  // Se já veio com dados iniciais (ex: arquivo escolhido na tela de importação)
  useEffect(() => {
    if (open && initialJsonData && initialJsonData.length > 0 && matches.length === 0) {
      setErroArquivo(null);
      conciliarConteudo(initialJsonData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialJsonData]);

  const encontrados = useMemo(
    () => matches.filter((m) => m.titulo !== null),
    [matches],
  );

  const naoEncontrados = useMemo(
    () => matches.filter((m) => m.titulo === null && !m.tituloJaPago),
    [matches],
  );

  const jaBaixados = useMemo(
    () => matches.filter((m) => m.titulo === null && m.tituloJaPago),
    [matches],
  );

  const identificadosSemLancamento = useMemo(
    () => naoEncontrados.filter((m) => clienteDoMatch(m) !== null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [naoEncontrados, clientesCadastrados, aliasesBancarios, aliasesCnpj],
  );

  const naoCadastradosSemVinculo = useMemo(
    () => naoEncontrados.filter((m) => clienteDoMatch(m) === null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [naoEncontrados, clientesCadastrados, aliasesBancarios, aliasesCnpj],
  );

  const naoEncontradosFiltrados = useMemo(() => {
    if (subFiltroNaoEncontrados === "identificados") return identificadosSemLancamento;
    if (subFiltroNaoEncontrados === "nao-cadastrados") return naoCadastradosSemVinculo;
    return naoEncontrados;
  }, [
    subFiltroNaoEncontrados,
    naoEncontrados,
    identificadosSemLancamento,
    naoCadastradosSemVinculo,
  ]);

  const selecionadosBaixa = useMemo(
    () => encontrados.filter((m) => m.selecionadoParaBaixa),
    [encontrados],
  );

  const totalValorSelecionado = useMemo(
    () => selecionadosBaixa.reduce((acc, m) => acc + m.extrato.valor, 0),
    [selecionadosBaixa],
  );

  const totalEncontrados = useMemo(
    () => encontrados.reduce((acc, m) => acc + m.extrato.valor, 0),
    [encontrados],
  );

  const totalNaoEncontradosFiltrados = useMemo(
    () => naoEncontradosFiltrados.reduce((acc, m) => acc + m.extrato.valor, 0),
    [naoEncontradosFiltrados],
  );

  const totalJaBaixados = useMemo(
    () => jaBaixados.reduce((acc, m) => acc + m.extrato.valor, 0),
    [jaBaixados],
  );

  const totalIdentificadosSemLancamento = useMemo(
    () => identificadosSemLancamento.reduce((acc, m) => acc + m.extrato.valor, 0),
    [identificadosSemLancamento],
  );

  function renderDetalhesEncargos(extrato: ItemExtratoProcessado) {
    const partes: string[] = [];
    if (extrato.valorOriginal != null) {
      partes.push(`Original: ${formatCurrency(extrato.valorOriginal)}`);
    }
    if (extrato.jurosMulta != null) {
      partes.push(`Juros/Multa: ${formatCurrency(extrato.jurosMulta)}`);
    }
    if (extrato.taxaEfi != null) {
      partes.push(`Taxa Efí: ${formatCurrency(extrato.taxaEfi)}`);
    }
    if (partes.length === 0) return null;

    return (
      <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
        {partes.join(" • ")}
      </div>
    );
  }

  async function executarLancarTodosIdentificados() {
    if (identificadosSemLancamento.length === 0) return;

    setLancandoTodos(true);
    try {
      const itensComCliente = identificadosSemLancamento
        .map((m) => ({ match: m, cli: clienteDoMatch(m) }))
        .filter((item): item is { match: MatchConciliacao; cli: ClienteMatchInfo } => item.cli !== null);

      const criados = itensComCliente.map(({ match, cli }) => ({
        extratoId: match.extrato.id,
        match,
        cli,
        ...montarPayloadTituloPago(match, cli),
      }));

      const paraInserir: typeof criados = [];
      for (const c of criados) {
        const existente = tituloAbertoExistente(c.cli.id, c.base.mes_ano);
        if (existente) {
          const valores = calcularValoresBaixaTitulo({
            titulo: existente,
            valorPago: c.match.extrato.valor,
            dataPagamentoIso: c.match.extrato.dataIso,
            config: configFinanceira,
          });
          await patchMany.mutateAsync({ ids: [existente.id], values: valores });
        } else {
          paraInserir.push(c);
        }
      }
      if (paraInserir.length > 0) {
        await insertMany.mutateAsync(paraInserir.map((c) => c.payload as any));
      }

      const aliasesExistentes = new Set(
        aliasesBancarios.map((a) => normalizarNomeParaComparacao(a.nome_extrato)),
      );
      let aliasesSalvosCount = 0;

      for (const { match, cli } of itensComCliente) {
        if (!match.salvarVinculo || !match.extrato.nomePagador) continue;
        const nomeNorm = normalizarNomeParaComparacao(match.extrato.nomePagador);
        if (!nomeNorm || aliasesExistentes.has(nomeNorm)) continue;
        const salvo = await salvarAliasBancario(cli.id, match.extrato.nomePagador);
        if (salvo) {
          aliasesExistentes.add(nomeNorm);
          aliasesSalvosCount++;
        }
      }

      const mapaCriados = new Map(criados.map((c) => [c.extratoId, c]));
      setMatches((prev) =>
        prev.map((m) => {
          const criado = mapaCriados.get(m.extrato.id);
          if (!criado) return m;
          return {
            ...m,
            tituloJaPago: { ...criado.base, ...criado.payload } as Titulo,
          };
        }),
      );

      toast.success(
        `${criados.length} lançamento(s) criado(s) e baixado(s) como PAGO!${aliasesSalvosCount > 0 ? ` (${aliasesSalvosCount} novo(s) vínculo(s) salvo(s))` : ""
        }`,
      );
      setConfirmarLancarTodosOpen(false);
      if (onSuccess) onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Não foi possível lançar e baixar os itens identificados.",
      );
    } finally {
      setLancandoTodos(false);
    }
  }

  // Marcar/Desmarcar seleção de um encontrado
  function toggleSelecao(idExtrato: string) {
    setMatches((prev) =>
      prev.map((m) =>
        m.extrato.id === idExtrato
          ? { ...m, selecionadoParaBaixa: !m.selecionadoParaBaixa }
          : m,
      ),
    );
  }

  // Marcar/Desmarcar todos os encontrados
  function toggleTodosEncontrados(marcar: boolean) {
    setMatches((prev) =>
      prev.map((m) =>
        m.titulo !== null ? { ...m, selecionadoParaBaixa: marcar } : m,
      ),
    );
  }

  // Vincular manualmente um item da aba "Não Encontrados" com um lançamento aberto
  function vincularManualmente(idExtrato: string, tituloId: string, salvarAlias: boolean) {
    const tituloAlvo = titulosAbertos.find((t) => t.id === tituloId);
    if (!tituloAlvo) return;

    setMatches((prev) =>
      prev.map((m) => {
        if (m.extrato.id !== idExtrato) return m;
        return {
          ...m,
          titulo: tituloAlvo,
          clienteNome: tituloAlvo.cliente,
          metodo: "manual",
          confianca: "alta",
          salvarVinculo: salvarAlias,
          selecionadoParaBaixa: true,
        };
      }),
    );

    toast.info(`Lançamento de "${tituloAlvo.cliente}" vinculado.`);
  }

  // Alterar checkbox de salvar vínculo
  function toggleSalvarVinculo(idExtrato: string) {
    setMatches((prev) =>
      prev.map((m) =>
        m.extrato.id === idExtrato
          ? { ...m, salvarVinculo: !m.salvarVinculo }
          : m,
      ),
    );
  }

  // Desvincular um item e devolver para "Não Encontrados"
  function desvincular(idExtrato: string) {
    setMatches((prev) =>
      prev.map((m) =>
        m.extrato.id === idExtrato
          ? {
            ...m,
            titulo: null,
            clienteNome: "",
            metodo: null,
            confianca: "nenhuma",
            selecionadoParaBaixa: false,
          }
          : m,
      ),
    );
  }

  // Executar a baixa em lote de todos os selecionados
  async function executarBaixaLote() {
    if (selecionadosBaixa.length === 0) {
      toast.error("Nenhum lançamento selecionado para confirmação de baixa.");
      return;
    }

    setSalvandoBaixa(true);
    let baixadosCount = 0;
    let aliasesSalvosCount = 0;

    try {
      for (const match of selecionadosBaixa) {
        if (!match.titulo) continue;

        const valoresAtualizados = calcularValoresBaixaTitulo({
          titulo: match.titulo,
          valorPago: match.extrato.valor,
          dataPagamentoIso: match.extrato.dataIso,
          config: configFinanceira,
        });

        // Atualiza o título no Supabase
        await patchMany.mutateAsync({
          ids: [match.titulo.id],
          values: valoresAtualizados,
        });
        baixadosCount++;

        // Se o usuário optou por salvar o vínculo para o futuro
        if (match.salvarVinculo && match.extrato.nomePagador) {
          const clienteId =
            match.titulo.cliente_id ||
            clientesCadastrados.find((c) => c.razao_social === match.titulo?.cliente)?.id;

          if (clienteId) {
            const aliasSalvo = await salvarAliasBancario(clienteId, match.extrato.nomePagador);
            if (aliasSalvo) aliasesSalvosCount++;
          }
        }
      }

      toast.success(
        `${baixadosCount} lançamento(s) baixado(s) como PAGO com sucesso!${aliasesSalvosCount > 0 ? ` (${aliasesSalvosCount} novo(s) vínculo(s) salvo(s))` : ""
        }`,
      );

      // Remove os baixados da lista
      const idsBaixados = new Set(selecionadosBaixa.map((m) => m.extrato.id));
      setMatches((prev) => prev.filter((m) => !idsBaixados.has(m.extrato.id)));

      if (onSuccess) onSuccess();

      if (matches.length === selecionadosBaixa.length) {
        onOpenChange(false);
      }
    } catch (err) {
      console.error("Erro ao processar baixa em lote:", err);
      toast.error("Ocorreu um erro ao baixar os lançamentos. Verifique o console.");
    } finally {
      setSalvandoBaixa(false);
    }
  }

  function badgeMetodo(metodo: MatchConciliacao["metodo"]) {
    switch (metodo) {
      case "cnpj":
        return (
          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 gap-1 text-[10px]">
            <CheckCircle2 className="size-3" />
            CNPJ/CPF
          </Badge>
        );
      case "alias":
        return (
          <Badge className="bg-purple-100 text-purple-800 border-purple-200 gap-1 text-[10px]">
            <BookmarkCheck className="size-3" />
            Vínculo Salvo
          </Badge>
        );
      case "nome_exato":
        return (
          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 gap-1 text-[10px]">
            <CheckCircle2 className="size-3" />
            Nome Exato
          </Badge>
        );
      case "nome_similar":
        return (
          <Badge className="bg-blue-100 text-blue-800 border-blue-200 gap-1 text-[10px]">
            <Sparkles className="size-3" />
            Similaridade
          </Badge>
        );
      case "manual":
        return (
          <Badge className="bg-amber-100 text-amber-800 border-amber-200 gap-1 text-[10px]">
            <Link2 className="size-3" />
            Manual
          </Badge>
        );
      default:
        return null;
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-4xl flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-4 border-b bg-slate-50/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-orange-500/10 text-orange-600">
                <FileCode className="size-5" />
              </span>
              <div>
                <DialogTitle className="text-base font-bold text-slate-900">
                  Conciliação de Extrato Efí (JSON)
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  Importe o relatório de cobranças recebidas e dê baixa automática com cálculo de
                  encargos e repasse.
                </DialogDescription>
              </div>
            </div>
            {matches.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMatches([]);
                  setIgnorados({});
                  setFormatoArquivo(null);
                }}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Trocar arquivo
              </Button>
            )}
          </div>
        </DialogHeader>

        {matches.length === 0 ? (
          /* Área de Upload / Dropzone para o arquivo JSON */
          <div className="p-8 space-y-4">
            <label className="group flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/50 p-10 text-center transition hover:border-orange-500 hover:bg-orange-50/20">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 group-hover:scale-105 transition-transform">
                <UploadCloud className="size-7" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-800">
                  Selecione ou arraste seu extrato JSON da Efí
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Aceita o <strong>Relatório de cobranças</strong> da Efí (.json) e o extrato JSON
                  simples.
                </p>
              </div>
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                disabled={carregandoArquivo}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void processarArquivoJson(file);
                }}
              />
            </label>

            {carregandoArquivo && (
              <div className="flex items-center justify-center gap-2 py-4 text-xs font-semibold text-slate-600">
                <RefreshCw className="size-4 animate-spin text-orange-600" />
                Processando e conciliando lançamentos...
              </div>
            )}

            {erroArquivo && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                <AlertCircle className="size-4 shrink-0 text-red-600" />
                <span>{erroArquivo}</span>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 text-xs text-slate-600">
              <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-orange-500" />
                Como a conciliação inteligente funciona:
              </p>
              <ul className="list-disc pl-4 space-y-1 text-slate-500">
                <li>
                  Considera só cobranças pagas; abertas e canceladas aparecem apenas no resumo.
                </li>
                <li>
                  Encontra o cliente pelo CNPJ/CPF (incluindo CNPJs vinculados à matriz), depois
                  por vínculos salvos e por nome e valor.
                </li>
                <li>Usa a data e o horário exatos do pagamento e o valor pago com juros.</li>
                <li>
                  Ao confirmar, os juros/multas ficam 100% com você e o repasse é calculado apenas
                  sobre o valor nominal.
                </li>
              </ul>
            </div>
          </div>
        ) : (
          /* Visualizador de Conciliação em 2 Abas */
          <div className="flex-1 overflow-hidden flex flex-col p-6 space-y-4">
            {formatoArquivo === "relatorio" && Object.keys(ignorados).length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-[11px] text-slate-600">
                <span className="font-semibold text-slate-800">Fora da baixa:</span>
                {Object.entries(ignorados).map(([status, qtd]) => (
                  <Badge key={status} variant="outline" className="text-[10px]">
                    {ROTULO_STATUS_EFI[status] ?? status}: {qtd}
                  </Badge>
                ))}
              </div>
            )}
            <Tabs
              value={activeTab}
              onValueChange={(v) => setActiveTab(v as any)}
              className="flex-1 flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between pb-2 border-b">
                <TabsList className="grid grid-cols-3 w-[26rem] max-w-full">
                  <TabsTrigger value="encontrados" className="text-xs font-semibold">
                    Para baixar ({encontrados.length})
                  </TabsTrigger>
                  <TabsTrigger value="ja-baixados" className="text-xs font-semibold">
                    Já baixados ({jaBaixados.length})
                  </TabsTrigger>
                  <TabsTrigger value="nao-encontrados" className="text-xs font-semibold">
                    Não Encontrados ({naoEncontrados.length})
                  </TabsTrigger>
                </TabsList>

                {activeTab === "encontrados" && encontrados.length > 0 && (
                  <div className="flex items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-600 select-none">
                      <Checkbox
                        checked={
                          selecionadosBaixa.length === encontrados.length &&
                          encontrados.length > 0
                        }
                        onCheckedChange={(checked) => toggleTodosEncontrados(checked === true)}
                      />
                      <span>Selecionar todos ({encontrados.length})</span>
                    </label>
                  </div>
                )}
              </div>

              {/* ABA 1: ENCONTRADOS */}
              <TabsContent
                value="encontrados"
                className="flex-1 overflow-y-auto scroll-slim space-y-2.5 mt-3 pr-1"
              >
                {encontrados.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 space-y-2">
                    <HelpCircle className="size-8 mx-auto text-slate-400 stroke-1" />
                    <p className="text-sm font-semibold">Nenhum lançamento foi conciliado automaticamente.</p>
                    <p className="text-xs text-slate-400">
                      Acesse a aba <strong>Não Encontrados</strong> para vincular manualmente os
                      clientes com os lançamentos em aberto.
                    </p>
                  </div>
                ) : (
                  encontrados.map((m) => {
                    const t = m.titulo!;
                    const valorOriginal = m.extrato.valorOriginal ?? m.extrato.valor;
                    const mesmoValor = Math.abs(parseNumber(t.mensal_site) - valorOriginal) < 0.05;
                    const encargos = Number((m.extrato.valor - valorOriginal).toFixed(2));

                    return (
                      <div
                        key={m.extrato.id}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border transition-all ${m.selecionadoParaBaixa
                            ? "bg-slate-50/80 border-slate-300"
                            : "bg-white border-slate-200 opacity-60"
                          }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <Checkbox
                            checked={m.selecionadoParaBaixa}
                            onCheckedChange={() => toggleSelecao(m.extrato.id)}
                            className="mt-1"
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-slate-900 truncate">
                                {m.extrato.nomePagador}
                              </span>
                              {badgeMetodo(m.metodo)}
                              {m.extrato.cobrancaId && (
                                <span className="text-[10px] text-slate-400 font-mono">
                                  ID: {m.extrato.cobrancaId}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              <span className="text-slate-400">Título no sistema:</span>
                              <strong className="text-slate-800 font-semibold">{t.cliente}</strong>
                              <span>• Mês {t.mes_ano}</span>
                              <span>• Vencimento dia {t.vencimento}</span>
                            </div>
                            {(m.extrato.documento || m.extrato.vencimentoOriginal) && (
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                                {m.extrato.documento && <span>Doc. {m.extrato.documento}</span>}
                                {m.extrato.vencimentoOriginal && (
                                  <span>• Boleto vencia em {m.extrato.vencimentoOriginal}</span>
                                )}
                              </div>
                            )}

                            {m.salvarVinculo && (
                              <label className="flex items-center gap-1.5 text-[11px] text-purple-700 font-medium cursor-pointer pt-0.5 select-none">
                                <Checkbox
                                  checked={m.salvarVinculo}
                                  onCheckedChange={() => toggleSalvarVinculo(m.extrato.id)}
                                  className="size-3.5"
                                />
                                <span>Salvar vínculo para próximas importações</span>
                              </label>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0">
                          <div className="text-right">
                            <div className="text-sm font-extrabold text-emerald-600 tabular-nums">
                              {formatCurrency(m.extrato.valor)}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Pago em {m.extrato.dataOriginal}
                            </div>
                            {encargos > 0.004 && (
                              <div className="text-[10px] text-amber-600 font-medium">
                                Boleto {formatCurrency(valorOriginal)} + juros {formatCurrency(encargos)}
                              </div>
                            )}
                            {!mesmoValor && (
                              <div className="text-[10px] text-amber-600 font-medium">
                                Nominal: {formatCurrency(parseNumber(t.mensal_site))}
                              </div>
                            )}
                          </div>

                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => desvincular(m.extrato.id)}
                            title="Desvincular e mover para Não Encontrados"
                            className="size-8 text-slate-400 hover:text-red-600"
                          >
                            <X className="size-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </TabsContent>

              {/* ABA: JÁ BAIXADOS NO SISTEMA */}
              <TabsContent
                value="ja-baixados"
                className="flex-1 overflow-y-auto scroll-slim space-y-2 mt-3 pr-1"
              >
                {jaBaixados.length === 0 ? (
                  <div className="py-12 text-center text-sm text-slate-500">
                    Nenhum pagamento deste arquivo já estava baixado no sistema.
                  </div>
                ) : (
                  <>
                    <p className="text-[11px] text-slate-500">
                      Estes pagamentos já estão como PAGO no sistema para o mesmo cliente e mês. Nada
                      será alterado neles.
                    </p>
                    {jaBaixados.map((m) => {
                      const t = m.tituloJaPago!;
                      const pagoSistema = t.pago_em ? new Date(t.pago_em) : null;
                      const dataSistema = pagoSistema
                        ? pagoSistema.toLocaleDateString("pt-BR")
                        : "sem data";
                      const horaSistema = pagoSistema
                        ? pagoSistema.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
                        : "";
                      const dataEfi = m.extrato.dataOriginal.slice(0, 10);
                      const valorSistema = parseNumber(t.valor_total ?? t.mensal_site);
                      const dataDiferente = dataSistema !== dataEfi;
                      const valorDiferente = Math.abs(valorSistema - m.extrato.valor) >= 0.05;
                      return (
                        <div
                          key={m.extrato.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-white"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-slate-900 truncate">
                                {t.cliente}
                              </span>
                              {dataDiferente || valorDiferente ? (
                                <Badge className="bg-amber-100 text-amber-800 border-amber-200 text-[10px]">
                                  {dataDiferente && valorDiferente
                                    ? "Data e valor diferentes"
                                    : dataDiferente
                                      ? "Data diferente"
                                      : "Valor diferente"}
                                </Badge>
                              ) : (
                                <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 gap-1 text-[10px]">
                                  <Check className="size-3" />
                                  Confere
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400">
                              Mês {t.mes_ano} · Efí: {m.extrato.nomePagador}
                              {m.extrato.documento ? ` · Doc. ${m.extrato.documento}` : ""}
                            </p>
                          </div>
                          <div className="text-right text-[11px] shrink-0 space-y-0.5">
                            <div className="text-slate-600">
                              Efí: <strong className="tabular-nums">{formatCurrency(m.extrato.valor)}</strong>{" "}
                              em {m.extrato.dataOriginal}
                            </div>
                            <div className={dataDiferente || valorDiferente ? "text-amber-600" : "text-slate-400"}>
                              Sistema: <span className="tabular-nums">{formatCurrency(valorSistema)}</span> em{" "}
                              {dataSistema} {horaSistema}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </TabsContent>

              {/* ABA 2: NÃO ENCONTRADOS */}
              <TabsContent
                value="nao-encontrados"
                className="flex-1 overflow-y-auto scroll-slim space-y-3 mt-3 pr-1"
              >
                {naoEncontrados.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 space-y-2">
                    <CheckCircle2 className="size-8 mx-auto text-emerald-500" />
                    <p className="text-sm font-semibold">
                      Nenhum pagamento ficou sem cliente identificado.
                    </p>
                    <p className="text-xs text-slate-400">
                      Volte para a aba <strong>Encontrados</strong> para confirmar a baixa em lote.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Barra de Ação em Lote + Sub-filtros rápidos */}
                    <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSubFiltroNaoEncontrados("todos")}
                            className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer border ${subFiltroNaoEncontrados === "todos"
                                ? "bg-slate-900 text-white border-slate-900"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                              }`}
                          >
                            Todos ({naoEncontrados.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setSubFiltroNaoEncontrados("identificados")}
                            className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer border ${subFiltroNaoEncontrados === "identificados"
                                ? "bg-sky-600 text-white border-sky-600"
                                : "bg-white text-sky-700 border-sky-200 hover:bg-sky-50"
                              }`}
                          >
                            Cliente identificado / Sem lançamento ({identificadosSemLancamento.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setSubFiltroNaoEncontrados("nao-cadastrados")}
                            className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer border ${subFiltroNaoEncontrados === "nao-cadastrados"
                                ? "bg-amber-600 text-white border-amber-600"
                                : "bg-white text-amber-700 border-amber-200 hover:bg-amber-50"
                              }`}
                          >
                            Não cadastrados / Sem vínculo ({naoCadastradosSemVinculo.length})
                          </button>
                        </div>

                        <Button
                          type="button"
                          size="sm"
                          disabled={identificadosSemLancamento.length === 0 || lancandoTodos}
                          onClick={() => setConfirmarLancarTodosOpen(true)}
                          className="shrink-0 text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white gap-1.5 shadow-sm"
                        >
                          {lancandoTodos ? (
                            <>
                              <RefreshCw className="size-3.5 animate-spin" />
                              Lançando...
                            </>
                          ) : (
                            <>
                              <UserCheck className="size-3.5" />
                              Lançar todos identificados ({identificadosSemLancamento.length})
                            </>
                          )}
                        </Button>
                      </div>
                    </div>

                    {naoEncontradosFiltrados.length === 0 ? (
                      <div className="py-10 text-center text-slate-500 text-xs">
                        Nenhum item corresponde ao sub-filtro selecionado.
                      </div>
                    ) : (
                      naoEncontradosFiltrados.map((m) => {
                        const cli = clienteDoMatch(m);
                        // Ordena títulos abertos destacando os que possuem o mesmo valor do extrato
                        const titulosOrdenados = [...titulosAbertos].sort((a, b) => {
                          const ref = m.extrato.valorOriginal ?? m.extrato.valor;
                          const diffA = Math.abs(parseNumber(a.mensal_site) - ref);
                          const diffB = Math.abs(parseNumber(b.mensal_site) - ref);
                          return diffA - diffB;
                        });

                        return (
                          <div
                            key={m.extrato.id}
                            className="p-4 rounded-xl border border-slate-200 bg-white space-y-3"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2.5">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-sm text-slate-900">
                                    {m.extrato.nomePagador}
                                  </span>
                                  {cli ? (
                                    <Badge
                                      variant="outline"
                                      className="text-[10px] text-sky-700 bg-sky-50 border-sky-200 gap-1"
                                    >
                                      <UserCheck className="size-3" />
                                      Sem Lançamento
                                    </Badge>
                                  ) : (
                                    <Badge
                                      variant="outline"
                                      className="text-[10px] text-amber-700 bg-amber-50 border-amber-200"
                                    >
                                      Não Identificado
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-xs text-slate-400 mt-0.5">
                                  {m.extrato.cobrancaId ? `Cobrança • ${m.extrato.cobrancaId}` : ""}
                                  {m.extrato.documento
                                    ? ` · Doc. ${m.extrato.documento}`
                                    : ` · Protocolo: ${m.extrato.protocolo}`}
                                  {m.extrato.vencimentoOriginal
                                    ? ` · Venc. ${m.extrato.vencimentoOriginal}`
                                    : ""}
                                </p>
                              </div>
                              <div className="text-right">
                                <span className="text-sm font-extrabold text-emerald-600 tabular-nums">
                                  {formatCurrency(m.extrato.valor)}
                                </span>
                                {renderDetalhesEncargos(m.extrato)}
                                <span className="block text-[11px] text-slate-400">
                                  Data: {m.extrato.dataOriginal}
                                </span>
                              </div>
                            </div>

                            {cli && (
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-sky-200 bg-sky-50/70 p-2.5">
                                <span className="text-xs text-sky-900">
                                  Cliente encontrado: <strong>{cli.razao_social}</strong> — sem lançamento de{" "}
                                  {m.extrato.mesVencimento ?? m.extrato.dataOriginal.slice(3, 10)} no sistema.
                                </span>
                                <Button
                                  size="sm"
                                  disabled={lancando === m.extrato.id || lancandoTodos}
                                  onClick={() => lancarComoPago(m)}
                                >
                                  {lancando === m.extrato.id ? "Lançando..." : "Lançar como pago"}
                                </Button>
                              </div>
                            )}

                            {!cli && !m.tituloJaPago && (
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5">
                                <span className="text-xs text-amber-900">
                                  Cliente não cadastrado no sistema. Cadastre com os dados da Efí (nome, CPF/CNPJ, e-mail, telefone) e lance o pagamento.
                                </span>
                                <Button
                                  size="sm"
                                  className="bg-amber-600 hover:bg-amber-700 text-white"
                                  disabled={cadastrando === m.extrato.id || lancandoTodos}
                                  onClick={() => cadastrarELancar(m)}
                                >
                                  {cadastrando === m.extrato.id ? "Cadastrando..." : "Cadastrar cliente e lançar como pago"}
                                </Button>
                              </div>
                            )}
                            {m.tituloJaPago && !cli && (
                              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                                Cliente cadastrado e pagamento lançado como PAGO.
                              </div>
                            )}

                            {/* Combobox de Lançamentos em Aberto com destaque de mesmo valor */}
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                                <span>Vincular ao lançamento em aberto:</span>
                                <span className="text-[11px] font-normal text-slate-400">
                                  {titulosAbertos.length} lançamentos abertos disponíveis
                                </span>
                              </label>

                              <Select
                                onValueChange={(tituloId) => {
                                  vincularManualmente(m.extrato.id, tituloId, m.salvarVinculo);
                                }}
                              >
                                <SelectTrigger className="w-full text-xs h-9 bg-slate-50 border-slate-200 font-medium">
                                  <SelectValue placeholder="Selecione o lançamento correspondente..." />
                                </SelectTrigger>
                                <SelectContent className="max-h-60">
                                  {titulosOrdenados.map((t) => {
                                    const mesmoValor =
                                      Math.abs(
                                        parseNumber(t.mensal_site) -
                                        (m.extrato.valorOriginal ?? m.extrato.valor),
                                      ) < 0.05;

                                    return (
                                      <SelectItem key={t.id} value={t.id} className="text-xs py-2">
                                        <div className="flex items-center justify-between gap-4 w-full">
                                          <span className="font-semibold text-slate-800">
                                            {t.cliente}{" "}
                                            <span className="text-slate-400 font-normal">
                                              ({t.mes_ano})
                                            </span>
                                          </span>
                                          <div className="flex items-center gap-1.5">
                                            {mesmoValor ? (
                                              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px] py-0 px-1.5">
                                                ⭐ Mesmo valor ({formatCurrency(parseNumber(t.mensal_site))})
                                              </Badge>
                                            ) : (
                                              <span className="text-slate-500 tabular-nums font-mono text-[11px]">
                                                {formatCurrency(parseNumber(t.mensal_site))}
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      </SelectItem>
                                    );
                                  })}
                                </SelectContent>
                              </Select>
                            </div>

                            <label className="flex items-center gap-2 text-xs text-purple-800 font-medium cursor-pointer pt-1 select-none">
                              <Checkbox
                                checked={m.salvarVinculo}
                                onCheckedChange={() => toggleSalvarVinculo(m.extrato.id)}
                              />
                              <span>
                                Salvar vínculo para próximas importações (gravar na tabela de aliases)
                              </span>
                            </label>
                          </div>
                        );
                      })
                    )}
                  </>
                )}
              </TabsContent>
            </Tabs>
          </div>
        )}

        <DialogFooter className="p-4 border-t bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
            {matches.length > 0 && activeTab === "encontrados" && (
              <>
                <span className="font-semibold text-slate-800">
                  {encontrados.length} item(ns) nesta aba • Total:{" "}
                  {formatCurrency(totalEncontrados)}
                </span>
                {selecionadosBaixa.length !== encontrados.length && (
                  <>
                    <span>•</span>
                    <span>
                      Selecionados: {selecionadosBaixa.length} (
                      {formatCurrency(totalValorSelecionado)})
                    </span>
                  </>
                )}
              </>
            )}
            {matches.length > 0 && activeTab === "nao-encontrados" && (
              <span className="font-semibold text-slate-800">
                {naoEncontradosFiltrados.length} item(ns) nesta aba • Total:{" "}
                {formatCurrency(totalNaoEncontradosFiltrados)}
              </span>
            )}
            {matches.length > 0 && activeTab === "ja-baixados" && (
              <span className="font-semibold text-slate-800">
                {jaBaixados.length} item(ns) nesta aba • Total: {formatCurrency(totalJaBaixados)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="w-full sm:w-auto text-xs"
            >
              Fechar
            </Button>

            {matches.length > 0 && activeTab === "encontrados" && (
              <Button
                type="button"
                disabled={salvandoBaixa || selecionadosBaixa.length === 0}
                onClick={executarBaixaLote}
                className="w-full sm:w-auto text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5 shadow-sm"
              >
                {salvandoBaixa ? (
                  <>
                    <RefreshCw className="size-3.5 animate-spin" />
                    Processando baixa...
                  </>
                ) : (
                  <>
                    <CreditCard className="size-3.5" />
                    Confirmar baixa ({selecionadosBaixa.length})
                  </>
                )}
              </Button>
            )}
          </div>
        </DialogFooter>

        <AlertDialog open={confirmarLancarTodosOpen} onOpenChange={setConfirmarLancarTodosOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Lançar todos identificados</AlertDialogTitle>
              <AlertDialogDescription>
                Será criado um lançamento no mês correspondente já marcado como{" "}
                <strong>PAGO</strong> para{" "}
                <strong>{identificadosSemLancamento.length}</strong> cliente(s) identificado(s),
                totalizando <strong>{formatCurrency(totalIdentificadosSemLancamento)}</strong>.
                Os vínculos marcados serão salvos para as próximas importações.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={lancandoTodos}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                disabled={lancandoTodos}
                onClick={(e) => {
                  e.preventDefault();
                  void executarLancarTodosIdentificados();
                }}
              >
                {lancandoTodos ? "Lançando..." : "Confirmar e baixar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}

