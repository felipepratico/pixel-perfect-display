import type { AssinaturaEfiDados } from "./efi";

/** Dados opcionais vazios não devem ser enviados à Efí. */
export function montarPayloadAssinatura(data: AssinaturaEfiDados, nomeCadastro: string) {
  const address = {
    street: data.endereco,
    number: data.numeroEndereco,
    neighborhood: data.bairro,
    zipcode: data.cep,
    city: data.cidade,
    state: data.uf,
  };
  // O endereço é opcional como um conjunto; não enviar um bloco incompleto.
  const enderecoCompleto = Object.values(address).every((value) => value.length > 0);
  const nome = (data.tipoPessoa === "FISICA" ? data.nome : data.razaoSocial) || nomeCadastro;
  const customer = {
    ...(data.tipoPessoa === "FISICA"
      ? { name: nome, cpf: data.cpf }
      : { juridical_person: { corporate_name: nome, cnpj: data.cnpj } }),
    email: data.email,
    phone_number: data.telefone,
    ...(enderecoCompleto ? { address } : {}),
  };
  return {
    items: [{ name: data.itemName, value: Math.round(data.valor * 100), amount: 1 }],
    payment: {
      banking_billet: {
        customer,
        expire_at: data.vencimento,
        ...(data.mensagem ? { message: data.mensagem } : {}),
      },
    },
  };
}