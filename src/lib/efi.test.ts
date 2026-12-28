import { describe, expect, test } from "vitest";
import { assinaturaEfiSchema } from "./efi";
import { montarPayloadAssinatura } from "./efi-assinatura";

const base = {
  clienteId: "00000000-0000-4000-8000-000000000001",
  planId: 123,
  itemName: "ASSINATURA PRÁTICO SISTEMAS",
  valor: 80,
  vencimento: "2026-12-28",
  email: "cliente@example.com",
  telefone: "11999999999",
  cpf: "",
  cnpj: "",
};

describe.each([
  { tipoPessoa: "FISICA" as const, cpf: "12345678901", cnpj: "", documento: "cpf" },
  { tipoPessoa: "JURIDICA" as const, cpf: "", cnpj: "12345678000199", documento: "cnpj" },
])("emissão $tipoPessoa", ({ tipoPessoa, cpf, cnpj, documento }) => {
  const input = { ...base, tipoPessoa, cpf, cnpj };

  test("aceita dados adicionais omitidos e usa o nome do cadastro", () => {
    const dados = assinaturaEfiSchema.parse(input);
    const boleto = montarPayloadAssinatura(dados, "Cliente cadastrado").payment.banking_billet;
    expect(boleto.customer).not.toHaveProperty("address");
    expect(boleto).not.toHaveProperty("message");
    expect(boleto.customer).toMatchObject(tipoPessoa === "FISICA"
      ? { name: "Cliente cadastrado", cpf }
      : { juridical_person: { corporate_name: "Cliente cadastrado", cnpj } });
  });

  test("aceita campos adicionais em branco", () => {
    expect(assinaturaEfiSchema.safeParse({ ...input, nome: "", razaoSocial: "", endereco: "",
      numeroEndereco: "", bairro: "", cep: "", cidade: "", uf: "", mensagem: "" }).success).toBe(true);
  });

  test.each([documento, "email", "telefone", "vencimento"])("exige %s", (campo) => {
    const resultado = assinaturaEfiSchema.safeParse({ ...input, [campo]: "" });
    expect(resultado.success).toBe(false);
    if (!resultado.success) expect(resultado.error.issues.some((issue) => issue.path[0] === campo)).toBe(true);
  });

  test("envia dados opcionais completos e preserva nome informado", () => {
    const dados = assinaturaEfiSchema.parse({ ...input, nome: "Nome informado", razaoSocial: "Empresa informada",
      endereco: "Rua Um", numeroEndereco: "10", bairro: "Centro", cep: "12345678",
      cidade: "Cidade", uf: "sp", mensagem: "Pague em dia" });
    const boleto = montarPayloadAssinatura(dados, "Cadastro").payment.banking_billet;
    expect(boleto.customer).toHaveProperty("address.state", "SP");
    expect(boleto.message).toBe("Pague em dia");
    expect(boleto.customer).toMatchObject(tipoPessoa === "FISICA"
      ? { name: "Nome informado" } : { juridical_person: { corporate_name: "Empresa informada" } });
  });

  test("endereço parcial não bloqueia a emissão nem envia bloco incompleto", () => {
    const dados = assinaturaEfiSchema.parse({ ...input, endereco: "Rua Um" });
    expect(montarPayloadAssinatura(dados, "Cadastro").payment.banking_billet.customer).not.toHaveProperty("address");
  });
});