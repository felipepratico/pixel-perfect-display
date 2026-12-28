import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Building2,
  CheckCircle2,
  Clipboard,
  CloudCheck,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MessageCircle,
  QrCode,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { cloneElement, isValidElement, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  EfiCredenciaisDialog,
  type CredenciaisEfiValues,
} from "@/components/fincontrol/efi-credenciais-dialog";
import { valorContrato, valorBoletoCliente as valorBoleto } from "@/lib/clientes";
import {
  CnpjError,
  consultarCnpj as consultarCnpjApi,
  isCnpjZerado,
  isValidCnpj,
  onlyDigits,
} from "@/lib/cnpj";
import {
  emitirAssinaturaEfi,
  removerCredenciaisEfi,
  salvarCredenciaisEfi,
  statusEfi,
  testarConexaoEfi,
} from "@/lib/efi.functions";
import { assinaturaEfiSchema, type CobrancaEfi } from "@/lib/efi";
import { formatCurrency, normalizePhone } from "@/lib/fincontrol";
import { useClientes } from "@/lib/use-clientes";
import { COBRANCAS_EFI_KEY, useCobrancasEfi } from "@/lib/use-cobrancas-efi";

export const Route = createFileRoute("/_authenticated/cobrancas-efi")({
  head: () => ({
    meta: [
      { title: "Cobranças Efí — FinControl Cloud" },
      {
        name: "description",
        content: "Acompanhamento das cobranças recorrentes emitidas pelo Efí Bank.",
      },
      { property: "og:title", content: "Cobranças Efí — FinControl Cloud" },
      {
        property: "og:description",
        content: "Acompanhamento das cobranças recorrentes emitidas pelo Efí Bank.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CobrancasEfi,
});

function CobrancasEfi() {
  const { data: clientes = [], isLoading: loadingClientes } = useClientes();
  const { data: cobrancas = [], isLoading: loadingCobrancas } = useCobrancasEfi();
  const emitir = useServerFn(emitirAssinaturaEfi);
  const obterStatusEfi = useServerFn(statusEfi);
  const testarEfi = useServerFn(testarConexaoEfi);
  const salvarCredenciaisFn = useServerFn(salvarCredenciaisEfi);
  const removerCredenciaisFn = useServerFn(removerCredenciaisEfi);
  const queryClient = useQueryClient();
  const { data: efiStatus } = useQuery({
    queryKey: ["efi-status"],
    queryFn: () => obterStatusEfi(),
    retry: false,
  });
  const producao = efiStatus?.ambiente === "PRODUCAO";
  const [clienteId, setClienteId] = useState("");
  const [planId, setPlanId] = useState("");
  const [itemName, setItemName] = useState("ASSINATURA PRÁTICO SISTEMAS");
  const [valor, setValor] = useState("");
  const [vencimento, setVencimento] = useState("");
  const [mensagem, setMensagem] = useState("Pague sua mensalidade em dia e evite transtornos.");
  const [tipoPessoa, setTipoPessoa] = useState<"FISICA" | "JURIDICA">("JURIDICA");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [razaoSocial, setRazaoSocial] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [endereco, setEndereco] = useState("");
  const [numeroEndereco, setNumeroEndereco] = useState("");
  const [bairro, setBairro] = useState("");
  const [cep, setCep] = useState("");
  const [cidade, setCidade] = useState("");
  const [uf, setUf] = useState("");
  const [busca, setBusca] = useState("");
  const [valoresVisiveis, setValoresVisiveis] = useState(false);
  const [consultando, setConsultando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [testando, setTestando] = useState(false);
  const [credOpen, setCredOpen] = useState(false);
  const [salvandoCred, setSalvandoCred] = useState(false);
  const [removendoCred, setRemovendoCred] = useState(false);
  const cnpjConsultado = useRef("");

  const cliente = clientes.find((item) => item.id === clienteId);
  const filtradas = useMemo(() => {
    const termo = busca.trim().toLocaleUpperCase("pt-BR");
    if (!termo) return [];
    return cobrancas.filter((item) =>
      `${item.cliente?.razao_social ?? ""} ${item.status} ${item.efi_charge_id ?? ""} ${item.efi_subscription_id ?? ""}`
        .toLocaleUpperCase("pt-BR")
        .includes(termo),
    );
  }, [busca, cobrancas]);

  function escolherCliente(id: string) {
    setClienteId(id);
    const selected = clientes.find((item) => item.id === id);
    if (!selected) return;
    const documento = selected.cnpj.replace(/\D/g, "");
    const pessoaFisica = documento.length === 11;
    setTipoPessoa(pessoaFisica ? "FISICA" : "JURIDICA");
    setNome(pessoaFisica ? selected.razao_social : "");
    setCpf(pessoaFisica ? documento : "");
    setRazaoSocial(selected.razao_social);
    setCnpj(pessoaFisica ? "" : selected.cnpj);
    cnpjConsultado.current = pessoaFisica ? "" : onlyDigits(selected.cnpj);
    setEmail(selected.email);
    setTelefone(selected.telefone);
    setEndereco(selected.endereco);
    setNumeroEndereco(selected.numero_endereco);
    setBairro(selected.bairro);
    setCep(selected.cep);
    setCidade(selected.cidade);
    setUf(selected.uf);
    setValor(valorBoleto(selected).toFixed(2));
    setVencimento(proximoVencimento(selected.vencimento));
  }

  async function consultarCnpj() {
    const numero = onlyDigits(cnpj);
    // CNPJ só de zeros: placeholder aceito, preenchimento manual e sem consulta externa.
    if (isCnpjZerado(numero)) return;
    if (numero.length !== 14) {
      toast.warning("Informe um CNPJ com 14 dígitos.");
      return;
    }
    setConsultando(true);
    try {
      const data = await consultarCnpjApi(cnpj);
      if (!data) return;
      cnpjConsultado.current = data.cnpj;
      setRazaoSocial(data.razao_social || data.nome_fantasia || razaoSocial);
      if (data.telefone) setTelefone(data.telefone);
      if (data.email) setEmail(data.email);
      if (data.endereco) setEndereco(data.endereco);
      if (data.numero_endereco) setNumeroEndereco(data.numero_endereco);
      if (data.bairro) setBairro(data.bairro);
      if (data.cep) setCep(data.cep);
      if (data.cidade) setCidade(data.cidade);
      if (data.uf) setUf(data.uf);
      toast.success("CNPJ encontrado. Confira os dados antes de emitir.");
    } catch (error) {
      const mensagem =
        error instanceof Error ? error.message : "Não foi possível consultar esse CNPJ.";
      if (error instanceof CnpjError && error.kind === "validacao") {
        toast.warning(mensagem);
      } else {
        // Provedores indisponíveis ou CNPJ ausente: aviso suave, sem bloquear nem
        // limpar os campos — o formulário permanece editável para preenchimento manual.
        toast.info(`${mensagem} Você pode preencher os dados manualmente.`);
      }
    } finally {
      setConsultando(false);
    }
  }

  async function salvarCredenciaisEfiAction(values: CredenciaisEfiValues) {
    setSalvandoCred(true);
    try {
      await salvarCredenciaisFn({ data: values });
      toast.success("Credenciais Efí salvas com segurança no servidor.");
      await queryClient.invalidateQueries({ queryKey: ["efi-status"] });
      setCredOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível salvar as credenciais Efí.",
      );
    } finally {
      setSalvandoCred(false);
    }
  }

  async function removerCredenciaisEfiAction() {
    setRemovendoCred(true);
    try {
      await removerCredenciaisFn();
      toast.success("Credenciais removidas. A integração volta a usar o ambiente do servidor.");
      await queryClient.invalidateQueries({ queryKey: ["efi-status"] });
      setCredOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível remover as credenciais Efí.",
      );
    } finally {
      setRemovendoCred(false);
    }
  }

  async function testarConexao() {
    setTestando(true);
    try {
      const resultado = await testarEfi();
      if (resultado.ok) {
        toast.success(resultado.mensagem);
      } else {
        toast.error(resultado.mensagem);
      }
      await queryClient.invalidateQueries({ queryKey: ["efi-status"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível testar a conexão.");
    } finally {
      setTestando(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const input = {
      clienteId,
      tipoPessoa,
      planId,
      itemName,
      valor,
      vencimento,
      mensagem,
      nome,
      cpf,
      razaoSocial,
      cnpj,
      email,
      telefone,
      endereco,
      numeroEndereco,
      bairro,
      cep,
      cidade,
      uf,
    };
    const parsed = assinaturaEfiSchema.safeParse(input);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Confira os dados informados.");
      return;
    }
    setEnviando(true);
    try {
      const result = await emitir({ data: parsed.data });
      toast.success(
        result.duplicate
          ? "Essa assinatura já havia sido emitida; nenhum boleto foi duplicado."
          : `Assinatura e primeiro boleto emitidos em ${result.ambiente === "PRODUCAO" ? "produção" : "homologação"}.`,
      );
      await queryClient.invalidateQueries({ queryKey: COBRANCAS_EFI_KEY });
      setBusca((tipoPessoa === "FISICA" ? nome : razaoSocial) || cliente?.razao_social || "");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível emitir a assinatura.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <main className="w-full space-y-6 px-3 py-6 sm:px-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-5">
          <div className="flex items-center gap-3">
            <span className="rounded-md bg-brand-soft p-2 text-brand">
              <CloudCheck className="size-5" />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold">Cobranças Efí</h1>
              <p className="text-sm text-muted-foreground">
                {producao
                  ? "Assinaturas recorrentes e boletos em ambiente de produção."
                  : "Assinaturas recorrentes e boletos em ambiente de homologação."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className={
                producao
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500"
                  : "border-warning-border bg-warning-soft text-warning"
              }
            >
              <ShieldCheck className="mr-1 size-3.5" />
              {producao ? "Produção" : "Homologação"}
            </Badge>
            <Button variant="outline" onClick={() => setCredOpen(true)}>
              <KeyRound className="size-4" />
              Credenciais
            </Button>
            <Button variant="outline" onClick={testarConexao} disabled={testando}>
              {testando ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CloudCheck className="size-4" />
              )}
              {testando ? "Testando..." : "Testar conexão"}
            </Button>
            <Button variant="outline" onClick={() => setValoresVisiveis((value) => !value)}>
              {valoresVisiveis ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              {valoresVisiveis ? "Ocultar valores" : "Mostrar valores"}
            </Button>
          </div>
        </div>

        {efiStatus && !efiStatus.credenciaisConfiguradas ? (
          <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <span>
              A integração Efí não está configurada em {producao ? "produção" : "homologação"}.
              Clique em <strong>Credenciais</strong> e informe o Client ID e o Client Secret, ou
              defina {efiStatus.faltando.join(" e ")} no ambiente do servidor.
            </span>
          </div>
        ) : null}

        {efiStatus ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <ShieldCheck className="size-4 shrink-0 text-emerald-500" />
              Webhook de notificações:{" "}
              <code className="rounded bg-background px-1.5 py-0.5 font-semibold text-foreground">
                {efiStatus.webhookPath}?token=…
              </code>
            </span>
            <Badge
              variant="outline"
              className={
                efiStatus.webhookConfigurado
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500"
                  : "border-warning-border bg-warning-soft text-warning"
              }
            >
              {efiStatus.webhookConfigurado
                ? "Token do webhook configurado"
                : "Cadastre o token em Credenciais"}
            </Badge>
          </div>
        ) : null}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
          <form onSubmit={submit} className="space-y-5 rounded-md border bg-card p-5">
            <div>
              <h2 className="font-bold">Gerar assinatura e boleto</h2>
              <p className="text-xs text-muted-foreground">
                Informe CPF ou CNPJ, e-mail, telefone e vencimento. Os demais dados do cliente são opcionais.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Tipo de pessoa</Label>
              <div className="grid grid-cols-2 gap-1 rounded-md border bg-muted p-1">
                <Button
                  type="button"
                  variant={tipoPessoa === "FISICA" ? "default" : "ghost"}
                  onClick={() => setTipoPessoa("FISICA")}
                >
                  <UserRound className="size-4" />
                  Pessoa física
                </Button>
                <Button
                  type="button"
                  variant={tipoPessoa === "JURIDICA" ? "default" : "ghost"}
                  onClick={() => setTipoPessoa("JURIDICA")}
                >
                  <Building2 className="size-4" />
                  Pessoa jurídica
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Cliente</Label>
              <Select value={clienteId} onValueChange={escolherCliente}>
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      loadingClientes ? "Carregando clientes..." : "Selecione um cliente ativo"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {clientes
                    .filter((item) => item.status === "ATIVO")
                    .map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.razao_social}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ID do plano Efí" required>
                <Input
                  inputMode="numeric"
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value.replace(/\D/g, ""))}
                  placeholder="Ex: 54380"
                />
              </Field>
              <Field label="Valor mensal" required>
                <Input
                  type="number"
                  min="0.01"
                  max="999999.99"
                  step="0.01"
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  placeholder="0,00"
                />
              </Field>
            </div>
            <Field label="Nome do serviço">
              <Input
                maxLength={255}
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
              />
            </Field>
            {tipoPessoa === "FISICA" ? (
              <>
                <Field label="Nome completo" optional>
                  <Input
                    maxLength={255}
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Nome da pessoa"
                  />
                </Field>
                <Field label="CPF" required>
                  <Input
                    inputMode="numeric"
                    maxLength={14}
                    value={cpf}
                    onChange={(e) => setCpf(e.target.value)}
                    placeholder="000.000.000-00"
                  />
                </Field>
              </>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
                  <Field label="CNPJ" required>
                    <Input
                      inputMode="numeric"
                      maxLength={18}
                      value={cnpj}
                      onChange={(e) => setCnpj(e.target.value)}
                      onBlur={() => {
                        const digitos = onlyDigits(cnpj);
                        if (
                          !isCnpjZerado(digitos) &&
                          isValidCnpj(digitos) &&
                          digitos !== cnpjConsultado.current &&
                          !consultando
                        ) {
                          void consultarCnpj();
                        }
                      }}
                      placeholder="00.000.000/0000-00"
                    />
                  </Field>
                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={consultando}
                      onClick={consultarCnpj}
                    >
                      {consultando ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Search className="size-4" />
                      )}
                      Consultar
                    </Button>
                  </div>
                </div>
                <Field label="Razão social" optional>
                  <Input
                    maxLength={255}
                    value={razaoSocial}
                    onChange={(e) => setRazaoSocial(e.target.value)}
                  />
                </Field>
              </>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="E-mail" required>
                <Input
                  type="email"
                  maxLength={255}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Field label="Telefone / WhatsApp" required>
                <Input
                  maxLength={20}
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
              <Field label="Endereço" optional>
                <Input
                  maxLength={255}
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                />
              </Field>
              <Field label="Número" optional>
                <Input
                  maxLength={30}
                  value={numeroEndereco}
                  onChange={(e) => setNumeroEndereco(e.target.value)}
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Bairro" optional>
                <Input maxLength={120} value={bairro} onChange={(e) => setBairro(e.target.value)} />
              </Field>
              <Field label="CEP" optional>
                <Input maxLength={10} value={cep} onChange={(e) => setCep(e.target.value)} />
              </Field>
              <Field label="Cidade" optional>
                <Input maxLength={120} value={cidade} onChange={(e) => setCidade(e.target.value)} />
              </Field>
              <Field label="UF" optional>
                <Input
                  maxLength={2}
                  value={uf}
                  onChange={(e) => setUf(e.target.value.toUpperCase())}
                />
              </Field>
            </div>
            <Field label="Vencimento do primeiro boleto / dia da assinatura" required>
              <Input
                type="date"
                value={vencimento}
                onChange={(e) => setVencimento(e.target.value)}
              />
            </Field>
            <Field label="Instruções no boleto" optional>
              <Textarea
                maxLength={255}
                value={mensagem}
                onChange={(e) => setMensagem(e.target.value)}
              />
            </Field>
            <p className="text-xs text-muted-foreground">
              Nome ou razão social em branco usa o cadastro do cliente. O endereço só é enviado
              quando completo. O primeiro vencimento define o dia da assinatura, sujeito aos ajustes da Efí.
            </p>
            <div className="flex items-start gap-2 rounded-md border border-brand-border bg-brand-soft p-3 text-xs text-brand">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              <span>
                As credenciais ficam protegidas no servidor.{" "}
                {producao
                  ? "Esta emissão gera cobranças reais na conta de produção."
                  : "Esta emissão não gera cobrança real enquanto estiver em homologação."}
              </span>
            </div>
            <Button className="w-full" type="submit" disabled={enviando || !cliente}>
              {enviando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              {enviando ? "Emitindo na Efí..." : "Gerar assinatura e primeiro boleto"}
            </Button>
          </form>

          <section className="space-y-4 lg:sticky lg:top-4">
            <div className="rounded-md border bg-card p-5">
              <div className="mb-4 flex items-center gap-2">
                <Building2 className="size-4 text-primary" />
                <h2 className="font-bold">Resumo da emissão</h2>
              </div>
              {cliente ? (
                <dl className="space-y-3 text-sm">
                  <Summary
                    label="Tipo"
                    value={tipoPessoa === "FISICA" ? "Pessoa física" : "Pessoa jurídica"}
                  />
                  <Summary
                    label="Cliente"
                    value={(tipoPessoa === "FISICA" ? nome : razaoSocial) || cliente.razao_social}
                  />
                  <Summary
                    label="Documento"
                    value={tipoPessoa === "FISICA" ? cpf || "—" : cnpj || "—"}
                  />
                  <Summary label="Plano do cadastro" value={cliente.plano} />
                  <Summary
                    label="Módulos"
                    value={cliente.modulos.join(" · ") || "Não informados"}
                  />
                  <Summary
                    label="Valor"
                    value={valoresVisiveis ? formatCurrency(Number(valor || 0)) : "R$ ••••••"}
                  />
                  <Summary label="Primeiro vencimento" value={formatDate(vencimento)} />
                </dl>
              ) : (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  Selecione um cliente para preencher e revisar a assinatura.
                </p>
              )}
            </div>
            <div className="rounded-md border bg-card p-5">
              <h2 className="font-bold">Histórico de emissões</h2>
              <p className="mb-4 text-xs text-muted-foreground">
                Busque um cliente, situação ou identificador para liberar a lista.
              </p>
              <div className="relative">
                <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar cobrança"
                />
              </div>
            </div>
          </section>
        </div>

        <section className="overflow-hidden rounded-md border bg-card">
          {!busca.trim() ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              <ShieldCheck className="mx-auto mb-2 size-6" />
              As cobranças ficam protegidas até você realizar uma busca.
            </div>
          ) : loadingCobrancas ? (
            <div className="flex justify-center p-10">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : filtradas.length ? (
            <div className="scroll-slim overflow-x-auto">
              <table className="w-full whitespace-nowrap text-left text-sm">
                <thead className="bg-muted text-xs uppercase">
                  <tr>
                    <th className="p-3">Cliente</th>
                    <th className="p-3">Efí</th>
                    <th className="p-3">Vencimento</th>
                    <th className="p-3 text-right">Valor</th>
                    <th className="p-3 text-center">Situação</th>
                    <th className="p-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtradas.map((item) => (
                    <CobrancaRow key={item.id} item={item} valoresVisiveis={valoresVisiveis} />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-10 text-center text-sm text-muted-foreground">
              Nenhuma cobrança encontrada.
            </p>
          )}
        </section>
      </main>

      <EfiCredenciaisDialog
        open={credOpen}
        diagnostico={efiStatus}
        saving={salvandoCred}
        removendo={removendoCred}
        testando={testando}
        onOpenChange={setCredOpen}
        onSalvar={salvarCredenciaisEfiAction}
        onRemover={removerCredenciaisEfiAction}
        onTestar={testarConexao}
      />
    </div>
  );
}

function Field({ label, children, required = false, optional = false }: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
  optional?: boolean;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}{required ? " *" : optional ? " (opcional)" : ""}
      </Label>
      {isValidElement<{ id?: string; required?: boolean }>(children)
        ? cloneElement(children, { id, required })
        : children}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b pb-3 last:border-0 last:pb-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="max-w-[65%] text-right font-semibold whitespace-normal">{value}</dd>
    </div>
  );
}

function CobrancaRow({ item, valoresVisiveis }: { item: CobrancaEfi; valoresVisiveis: boolean }) {
  const copiar = async (value: string, label: string) => {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copiada.`);
  };
  const message = `Olá, ${item.cliente?.razao_social ?? ""}! Segue sua cobrança Efí com vencimento em ${formatDate(item.vencimento)} no valor de ${formatCurrency(item.valor)}.${item.link_pagamento ? `\nLink: ${item.link_pagamento}` : ""}${item.linha_digitavel ? `\nLinha digitável: ${item.linha_digitavel}` : ""}${item.pix_copia_cola ? `\nPix copia e cola: ${item.pix_copia_cola}` : ""}`;
  const phone = normalizePhone(item.cliente?.telefone ?? "");
  const temCobranca = Boolean(item.link_pagamento || item.linha_digitavel || item.pix_copia_cola);
  return (
    <tr className="hover:bg-muted/50">
      <td className="p-3 font-semibold">{item.cliente?.razao_social ?? "Cliente"}</td>
      <td className="p-3 text-xs text-muted-foreground">
        <p>Assinatura {item.efi_subscription_id ?? "—"}</p>
        <p>Cobrança {item.efi_charge_id ?? "—"}</p>
      </td>
      <td className="p-3">{formatDate(item.vencimento)}</td>
      <td className="p-3 text-right font-bold text-brand">
        {valoresVisiveis ? formatCurrency(item.valor) : "R$ ••••••"}
      </td>
      <td className="p-3 text-center">
        <Badge
          variant={
            item.status === "ERRO"
              ? "destructive"
              : item.status === "PROCESSANDO" || item.status === "VERIFICAR"
                ? "secondary"
                : "default"
          }
        >
          {item.status}
        </Badge>
      </td>
      <td className="p-3">
        <div className="flex justify-end gap-1">
          {item.link_pagamento ? (
            <Button
              size="icon"
              variant="ghost"
              title="Copiar link"
              onClick={() => copiar(item.link_pagamento, "Link")}
            >
              <Clipboard className="size-4" />
            </Button>
          ) : null}
          {item.linha_digitavel ? (
            <Button
              size="icon"
              variant="ghost"
              title="Copiar linha digitável"
              onClick={() => copiar(item.linha_digitavel, "Linha digitável")}
            >
              <CloudCheck className="size-4" />
            </Button>
          ) : null}
          {item.pix_copia_cola ? (
            <Button
              size="icon"
              variant="ghost"
              title="Copiar Pix copia e cola"
              onClick={() => copiar(item.pix_copia_cola, "Pix copia e cola")}
            >
              <QrCode className="size-4" />
            </Button>
          ) : null}
          <Button
            size="icon"
            variant="ghost"
            title="Enviar pelo WhatsApp"
            disabled={!phone || !temCobranca}
            asChild={Boolean(phone && temCobranca)}
          >
            {phone && temCobranca ? (
              <a
                href={`https://wa.me/55${phone}?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle className="size-4" />
              </a>
            ) : (
              <span>
                <MessageCircle className="size-4" />
              </span>
            )}
          </Button>
        </div>
      </td>
    </tr>
  );
}

function proximoVencimento(day: number): string {
  const today = new Date();
  const target = new Date(today.getFullYear(), today.getMonth(), Math.min(Math.max(day, 1), 28));
  if (target <= today) target.setMonth(target.getMonth() + 1);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-${String(target.getDate()).padStart(2, "0")}`;
}

function formatDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "—";
  return new Intl.DateTimeFormat("pt-BR").format(new Date(`${value}T12:00:00`));
}
