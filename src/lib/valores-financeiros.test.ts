import { describe, expect, it, vi } from "vitest";
import { computeRow, roundCurrency, type Titulo } from "./fincontrol";
import { calcularEncargosTitulo, type ConfiguracoesFinanceiras } from "./configuracoes-financeiras";
import { calcularTotais } from "./totais";

const config: ConfiguracoesFinanceiras = {
  id: "test", percentual_repasse_francisco: 10, multa_atraso_percentual: 5,
  juros_diario_percentual: 0.33, custo_boleto_padrao: 3.45, updated_at: "", updated_by: null,
};
const base: Titulo = {
  id: "test", cliente_id: null, cliente: "Teste", cnpj: "", telefone: "", nome_contato: null,
  mensal_site: 150, mensal_real: 0, custo_boleto: 3.45, francisco_pct: 10,
  vencimento: 5, mes_ano: "12/2026", tipo_cobranca: "RECORRENTE", status_assinatura: "ATIVO",
  situacao: "ABERTO", deleted_at: null, pago_em: null, forma_pagamento: null, dias_atraso: null,
  efi_status: "", efi_link_pagamento: "", efi_linha_digitavel: "", valor_repasse_francisco: 0,
};

describe("fechamento financeiro", () => {
  it("AF Comercial desconta 15 reais de Francisco e 3,45 de taxa, sem repasse congelado em zero", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 11, 28, 12));
      const calc = computeRow(base, config);
      expect(calc.lucroFrancisco).toBe(15);
      expect(calc.valorTotal).toBe(168.89);
      expect(calc.lucroFelipe).toBe(150.44);
      expect(roundCurrency(calc.valorTotal - calc.mensalSite)).toBe(18.89);
    } finally { vi.useRealTimers(); }
  });
  it("B M J desconta 15 reais sem incidir repasse sobre juros", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 11, 28, 12));
      const calc = computeRow({ ...base, vencimento: 16 }, config);
      expect(calc.valorTotal).toBe(163.44);
      expect(calc.lucroFrancisco).toBe(15);
      expect(calc.lucroFelipe).toBe(144.99);
    } finally { vi.useRealTimers(); }
  });
  it("pago mostra o mesmo repasse salvo que é descontado do lucro", () => {
    const calc = computeRow({ ...base, situacao: "PAGO", mensal_site: 100, francisco_pct: 0,
      valor_repasse_francisco: 10, valor_total: 100 });
    expect(calc.lucroFrancisco).toBe(10);
    expect(calc.lucroFelipe).toBe(86.55);
  });
  it("zero explícito em título pago não é substituído pelo percentual", () => {
    const calc = computeRow({ ...base, situacao: "PAGO", valor_repasse_francisco: 0, valor_total: 150 });
    expect(calc.lucroFrancisco).toBe(0);
    expect(calc.lucroFelipe).toBe(146.55);
  });
  it("preserva percentual e taxa explicitamente zerados nos abertos", () => {
    const calc = computeRow({ ...base, francisco_pct: 0, custo_boleto: 0 }, config);
    expect(calc.lucroFrancisco).toBe(0);
    expect(calc.custoBoleto).toBe(0);
    expect(calc.lucroFelipe).toBe(calc.valorTotal);
  });
  it("pagamento confirmado não muda com a configuração de juros", () => {
    const calc = computeRow({ ...base, situacao: "PAGO", valor_total: 178.61, valor_repasse_francisco: 15 }, config);
    expect(calc.valorTotal).toBe(178.61);
    expect(calc.lucroFelipe).toBe(160.16);
  });
  it("aberto não reutiliza dados de pagamento da parcela anterior", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 11, 28, 12));
      const calc = computeRow({ ...base, mensal_site: 200, vencimento: 20, valor_total: 235.74,
        valor_repasse_francisco: 99, pago_em: "2026-11-28T13:37:09Z", dias_atraso: 90 }, config);
      expect(calc.valorTotal).toBe(215.28);
      expect(calc.lucroFrancisco).toBe(20);
      expect(calc.lucroFelipe).toBe(191.83);
    } finally { vi.useRealTimers(); }
  });
  it("multa e juros arredondados fecham com o total", () => {
    const enc = calcularEncargosTitulo({ valorNominal: 150, diasAtraso: 23, config });
    expect(roundCurrency(enc.valorNominal + enc.valorMulta + enc.valorJuros)).toBe(enc.valorTotal);
    expect(enc.valorTotal).toBe(168.89);
  });
  it("totais usam o mesmo repasse e lucro das linhas abertas e pagas", () => {
    const titulos = [base, { ...base, id: "paid", situacao: "PAGO" as const, valor_total: 100,
      mensal_site: 100, francisco_pct: 0, valor_repasse_francisco: 10 }];
    const totais = calcularTotais(titulos, titulos, [], config);
    const linhas = titulos.map((t) => computeRow(t, config));
    expect(totais.lucroFrancisco).toBe(25);
    expect(totais.lucroFelipe).toBe(linhas.reduce((s, c) => s + c.lucroFelipe, 0));
    expect(roundCurrency(totais.lucroFelipe + totais.lucroFrancisco + totais.custoBoleto)).toBe(roundCurrency(totais.valorTotal));
  });
});