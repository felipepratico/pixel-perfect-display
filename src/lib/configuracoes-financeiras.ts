import { supabase } from "@/integrations/supabase/client";

const sb = supabase as any;

export type ConfiguracoesFinanceiras = {
  id: string;
  percentual_repasse_francisco: number;
  multa_atraso_percentual: number;
  juros_diario_percentual: number;
  custo_boleto_padrao: number;
  updated_at: string;
  updated_by: string | null;
};

export type ConfiguracoesFinanceirasInput = {
  percentual_repasse_francisco?: number;
  multa_atraso_percentual?: number;
  juros_diario_percentual?: number;
  custo_boleto_padrao?: number;
  updated_by?: string;
};

const TABLE = "configuracoes_financeiras";

export async function buscarConfiguracaoFinanceira(): Promise<ConfiguracoesFinanceiras | null> {
  const { data, error } = await sb
    .from(TABLE)
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("Erro ao buscar configuração financeira:", error);
    return null;
  }

  return (data ?? null) as ConfiguracoesFinanceiras | null;
}

export async function salvarConfiguracaoFinanceira(
  valores: ConfiguracoesFinanceirasInput,
): Promise<ConfiguracoesFinanceiras | null> {
  // Garante que a linha pertence ao usuário autenticado (necessário com RLS ativo).
  const { data: authData } = await sb.auth.getUser();
  const userId = authData?.user?.id ?? null;

  const payload: Record<string, unknown> = {
    ...valores,
    updated_at: new Date().toISOString(),
  };
  if (userId) payload["user_id"] = userId;

  // Upsert garante insert ou update conforme o usuário (evita falhas por RLS/linhas órfãs).
  let data: any = null;
  let error: any = null;
  if (userId) {
    const res = await sb.from(TABLE).upsert(payload, { onConflict: "user_id" }).select().single();
    data = res.data;
    error = res.error;
  } else {
    const res = await sb.from(TABLE).insert(payload).select().single();
    data = res.data;
    error = res.error;
  }

  if (error) {
    console.error("Erro ao salvar configuração financeira:", error);
    // Fallback: tenta update por id existente.
    const existente = await buscarConfiguracaoFinanceira();
    if (existente) {
      const { data: d2, error: e2 } = await sb
        .from(TABLE)
        .update(payload)
        .eq("id", existente.id)
        .select()
        .single();
      if (e2) {
        console.error("Erro ao atualizar configuração financeira:", e2);
        return null;
      }
      return d2 as ConfiguracoesFinanceiras;
    }
    // Fallback: insert simples.
    const { data: d3, error: e3 } = await sb.from(TABLE).insert(payload).select().single();
    if (e3) {
      console.error("Erro ao inserir configuração financeira:", e3);
      return null;
    }
    return d3 as ConfiguracoesFinanceiras;
  }

  return data as ConfiguracoesFinanceiras;
}

/**
 * Calcula os encargos de um título vencido com base nas configurações globais.
 * - Multa: percentual sobre o valor nominal.
 * - Juros: percentual diário sobre o valor nominal * dias de atraso.
 * - Repasse Francisco: percentual sobre o valor nominal (ignora juros/multa).
 * - Lucro Felipe: valor_total - repasse - custo boleto.
 */
export function calcularEncargosTitulo({
  valorNominal,
  diasAtraso,
  config,
}: {
  valorNominal: number;
  diasAtraso: number;
  config: ConfiguracoesFinanceiras;
}) {
  // Juros e multa só incidem se o valor do boleto for >= R$ 10,00 e houver atraso.
  const temEncargos = valorNominal >= 10 && diasAtraso > 0;
  const multa = temEncargos
    ? (valorNominal * config.multa_atraso_percentual) / 100
    : 0;
  // Juros simples diário: valor_boleto * (percentual ao dia) * dias de atraso.
  const juros = temEncargos
    ? valorNominal * (config.juros_diario_percentual / 100) * diasAtraso
    : 0;
  const moeda = (valor: number) => Math.round(valor * 100 + 1e-8) / 100;
  // Round the combined charges before adding them to the nominal value.
  const encargos = moeda(multa + juros);
  const multaArredondada = moeda(multa);
  const jurosArredondados = moeda(encargos - multaArredondada);
  const valorTotal = moeda(valorNominal + encargos);
  const repasseFrancisco = moeda((valorNominal * config.percentual_repasse_francisco) / 100);
  const lucroLiquidoFelipe = moeda(valorTotal - repasseFrancisco - config.custo_boleto_padrao);

  return {
    valorNominal,
    valorMulta: multaArredondada,
    valorJuros: jurosArredondados,
    valorTotal,
    percentualFranciscoAplicado: config.percentual_repasse_francisco,
    valorRepasseFrancisco: repasseFrancisco,
    lucroLiquidoFelipe,
  };
}
