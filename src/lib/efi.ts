import { z } from "zod";

export const assinaturaEfiSchema = z
  .object({
    clienteId: z.string().uuid("Selecione um cliente válido."),
    tipoPessoa: z.enum(["FISICA", "JURIDICA"]),
    planId: z.coerce.number().int().positive("Informe o ID do plano Efí."),
    itemName: z.string().trim().min(3, "Informe o nome do serviço.").max(255),
    valor: z.coerce.number().positive("O valor deve ser maior que zero.").max(999999.99),
    vencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data de vencimento."),
    mensagem: z.string().trim().max(255).default(""),
    nome: z.string().trim().max(255).default(""),
    cpf: z
      .string()
      .transform((value) => value.replace(/\D/g, ""))
      .pipe(z.string().max(11)),
    razaoSocial: z.string().trim().max(255).default(""),
    cnpj: z
      .string()
      .transform((value) => value.replace(/\D/g, ""))
      .pipe(z.string().max(14)),
    email: z.string().trim().email("Informe um e-mail válido.").max(255),
    telefone: z
      .string()
      .transform((value) => value.replace(/\D/g, ""))
      .pipe(z.string().min(10, "Informe um telefone válido.").max(15)),
    endereco: z.string().trim().max(255).default(""),
    numeroEndereco: z.string().trim().max(30).default(""),
    bairro: z.string().trim().max(120).default(""),
    cep: z
      .string()
      .transform((value) => value.replace(/\D/g, ""))
      .pipe(z.string().regex(/^(?:\d{8})?$/, "O CEP deve ter 8 dígitos."))
      .default(""),
    cidade: z.string().trim().max(120).default(""),
    uf: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^(?:[A-Z]{2})?$/, "Informe a UF com 2 letras.")
      .default(""),
  })
  .superRefine((data, context) => {
    if (data.tipoPessoa === "FISICA") {
      if (data.cpf.length !== 11)
        context.addIssue({ code: "custom", path: ["cpf"], message: "O CPF deve ter 11 dígitos." });
      return;
    }
    if (data.cnpj.length !== 14)
      context.addIssue({ code: "custom", path: ["cnpj"], message: "O CNPJ deve ter 14 dígitos." });
  });

export type AssinaturaEfiInput = z.input<typeof assinaturaEfiSchema>;
export type AssinaturaEfiDados = z.output<typeof assinaturaEfiSchema>;

/**
 * Credenciais cadastradas na própria tela de Cobranças Efí.
 * Campos vazios/omitidos preservam o valor já salvo no servidor.
 */
export const credenciaisEfiSchema = z.object({
  ambiente: z.enum(["HOMOLOGACAO", "PRODUCAO"]),
  clientId: z.string().trim().max(255).optional(),
  clientSecret: z.string().trim().max(500).optional(),
  webhookToken: z.string().trim().max(500).optional(),
});

export type CredenciaisEfiInput = z.input<typeof credenciaisEfiSchema>;

/** Ambiente da API Cobranças do Efí. */
export type EfiAmbiente = "HOMOLOGACAO" | "PRODUCAO";

/** Situação da configuração da integração Efí, exibida na interface. */
export type EfiDiagnostico = {
  ambiente: EfiAmbiente;
  sandbox: boolean;
  baseUrl: string;
  credenciaisConfiguradas: boolean;
  certificadoConfigurado: boolean;
  faltando: string[];
  /** Token do webhook de notificações configurado no servidor. */
  webhookConfigurado: boolean;
  /** Caminho do endpoint que recebe as notificações da Efí. */
  webhookPath: string;
  /** De onde vêm as credenciais em uso. */
  origemCredenciais: "SISTEMA" | "AMBIENTE" | "NENHUMA";
  /** Client ID mascarado (nunca o valor completo). */
  clientIdMascarado: string;
  /** Indica se há Client Secret salvo (o valor nunca é devolvido). */
  clientSecretConfigurado: boolean;
};

/** Resultado do teste de conexão (autenticação OAuth2) com a Efí. */
export type ResultadoTesteEfi = {
  ok: boolean;
  ambiente: EfiAmbiente;
  baseUrl: string;
  certificado: boolean;
  mensagem: string;
  origem: "SISTEMA" | "AMBIENTE" | "NENHUMA";
};

/** Dados normalizados devolvidos pela Efí ao criar uma assinatura. */
export type ResultadoAssinaturaEfi = {
  status: string;
  subscriptionId: number | null;
  chargeId: number | null;
  link: string;
  linhaDigitavel: string;
  pixCopiaECola: string;
};

export type CobrancaEfi = {
  id: string;
  cliente_id: string;
  titulo_id: string | null;
  efi_charge_id: number | null;
  efi_subscription_id: number | null;
  status: string;
  vencimento: string;
  valor: number;
  link_pagamento: string;
  linha_digitavel: string;
  pix_copia_cola: string;
  ultimo_erro: string;
  created_at: string;
  cliente: { razao_social: string; telefone: string } | null;
};
