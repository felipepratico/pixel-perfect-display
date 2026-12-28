export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      atendimentos: {
        Row: {
          aberto_em: string
          assunto: string
          cliente_id: string
          concluido_em: string | null
          created_at: string
          deleted_at: string | null
          descricao: string
          id: string
          prioridade: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aberto_em?: string
          assunto: string
          cliente_id: string
          concluido_em?: string | null
          created_at?: string
          deleted_at?: string | null
          descricao?: string
          id?: string
          prioridade?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          aberto_em?: string
          assunto?: string
          cliente_id?: string
          concluido_em?: string | null
          created_at?: string
          deleted_at?: string | null
          descricao?: string
          id?: string
          prioridade?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "atendimentos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      auditoria: {
        Row: {
          acao: string
          created_at: string
          dados_anteriores: Json | null
          dados_novos: Json | null
          id: string
          registro_id: string
          resumo: string
          tabela: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acao: string
          created_at?: string
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          id?: string
          registro_id: string
          resumo?: string
          tabela: string
          user_id: string
        }
        Update: {
          acao?: string
          created_at?: string
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          id?: string
          registro_id?: string
          resumo?: string
          tabela?: string
          user_id?: string
        }
        Relationships: []
      }
      cliente_aliases_bancarios: {
        Row: {
          cliente_id: string | null
          created_at: string | null
          id: string
          nome_extrato: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          created_at?: string | null
          id?: string
          nome_extrato: string
          user_id?: string
        }
        Update: {
          cliente_id?: string | null
          created_at?: string | null
          id?: string
          nome_extrato?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cliente_aliases_bancarios_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      cliente_aliases_cnpj: {
        Row: {
          cliente_id: string
          cnpj: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cliente_id: string
          cnpj: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          cliente_id?: string
          cnpj?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cliente_aliases_cnpj_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      cliente_cnpj_aliases: {
        Row: {
          cliente_id: string
          cnpj: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cliente_id: string
          cnpj: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          cliente_id?: string
          cnpj?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cliente_cnpj_aliases_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      cliente_vinculos_cnpj: {
        Row: {
          cliente_id: string
          cnpj: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cliente_id: string
          cnpj: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          cliente_id?: string
          cnpj?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cliente_vinculos_cnpj_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes: {
        Row: {
          bairro: string
          cep: string
          chave_pix: string
          cidade: string
          cnpj: string
          codigo_site: string
          created_at: string
          data_ultima_atualizacao: string | null
          deleted_at: string | null
          email: string
          endereco: string
          grupo_id: string | null
          id: string
          mensagem_sistema: string
          modulos: string[]
          nao_gerar_assinatura: boolean
          nome_contato: string | null
          nome_fantasia: string
          numero_endereco: string
          observacoes: string
          plano: string
          quantidade_computadores: number
          razao_social: string
          rede_vpn: string
          status: string
          telefone: string
          tipo_certificado: string
          uf: string
          ultimo_backup: string | null
          updated_at: string
          user_id: string
          validade_certificado: string | null
          valor_base: number
          valor_boleto: number
          valor_computador_adicional: number
          valor_pratico: number
          valor_proprio: number
          vencimento: number
          versao_instalada: string
        }
        ComputedFields: never
        Insert: {
          bairro?: string
          cep?: string
          chave_pix?: string
          cidade?: string
          cnpj?: string
          codigo_site?: string
          created_at?: string
          data_ultima_atualizacao?: string | null
          deleted_at?: string | null
          email?: string
          endereco?: string
          grupo_id?: string | null
          id?: string
          mensagem_sistema?: string
          modulos?: string[]
          nao_gerar_assinatura?: boolean
          nome_contato?: string | null
          nome_fantasia?: string
          numero_endereco?: string
          observacoes?: string
          plano?: string
          quantidade_computadores?: number
          razao_social: string
          rede_vpn?: string
          status?: string
          telefone?: string
          tipo_certificado?: string
          uf?: string
          ultimo_backup?: string | null
          updated_at?: string
          user_id: string
          validade_certificado?: string | null
          valor_base?: number
          valor_boleto?: number
          valor_computador_adicional?: number
          valor_pratico?: number
          valor_proprio?: number
          vencimento?: number
          versao_instalada?: string
        }
        Update: {
          bairro?: string
          cep?: string
          chave_pix?: string
          cidade?: string
          cnpj?: string
          codigo_site?: string
          created_at?: string
          data_ultima_atualizacao?: string | null
          deleted_at?: string | null
          email?: string
          endereco?: string
          grupo_id?: string | null
          id?: string
          mensagem_sistema?: string
          modulos?: string[]
          nao_gerar_assinatura?: boolean
          nome_contato?: string | null
          nome_fantasia?: string
          numero_endereco?: string
          observacoes?: string
          plano?: string
          quantidade_computadores?: number
          razao_social?: string
          rede_vpn?: string
          status?: string
          telefone?: string
          tipo_certificado?: string
          uf?: string
          ultimo_backup?: string | null
          updated_at?: string
          user_id?: string
          validade_certificado?: string | null
          valor_base?: number
          valor_boleto?: number
          valor_computador_adicional?: number
          valor_pratico?: number
          valor_proprio?: number
          vencimento?: number
          versao_instalada?: string
        }
        Relationships: [
          {
            foreignKeyName: "clientes_grupo_id_fkey"
            columns: ["grupo_id"]
            isOneToOne: false
            referencedRelation: "grupos_clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      cobrancas_efi: {
        Row: {
          cliente_id: string
          created_at: string
          deleted_at: string | null
          efi_charge_id: number | null
          efi_subscription_id: number | null
          id: string
          idempotency_key: string
          linha_digitavel: string
          link_pagamento: string
          pago_em: string | null
          payload_referencia: NonNullable<Json>
          pix_copia_cola: string
          status: string
          titulo_id: string | null
          ultimo_erro: string
          updated_at: string
          user_id: string
          valor: number
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          cliente_id: string
          created_at?: string
          deleted_at?: string | null
          efi_charge_id?: number | null
          efi_subscription_id?: number | null
          id?: string
          idempotency_key: string
          linha_digitavel?: string
          link_pagamento?: string
          pago_em?: string | null
          payload_referencia?: NonNullable<Json>
          pix_copia_cola?: string
          status?: string
          titulo_id?: string | null
          ultimo_erro?: string
          updated_at?: string
          user_id: string
          valor: number
          vencimento: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          deleted_at?: string | null
          efi_charge_id?: number | null
          efi_subscription_id?: number | null
          id?: string
          idempotency_key?: string
          linha_digitavel?: string
          link_pagamento?: string
          pago_em?: string | null
          payload_referencia?: NonNullable<Json>
          pix_copia_cola?: string
          status?: string
          titulo_id?: string | null
          ultimo_erro?: string
          updated_at?: string
          user_id?: string
          valor?: number
          vencimento?: string
        }
        Relationships: [
          {
            foreignKeyName: "cobrancas_efi_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cobrancas_efi_titulo_id_fkey"
            columns: ["titulo_id"]
            isOneToOne: false
            referencedRelation: "titulos"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracoes_financeiras: {
        Row: {
          custo_boleto_padrao: number
          id: string
          juros_diario_percentual: number
          multa_atraso_percentual: number
          percentual_repasse_francisco: number
          updated_at: string
          updated_by: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          custo_boleto_padrao?: number
          id?: string
          juros_diario_percentual?: number
          multa_atraso_percentual?: number
          percentual_repasse_francisco?: number
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
        }
        Update: {
          custo_boleto_padrao?: number
          id?: string
          juros_diario_percentual?: number
          multa_atraso_percentual?: number
          percentual_repasse_francisco?: number
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      configuracoes_usuario: {
        Row: {
          created_at: string
          dias_alerta_backup: number
          dias_alerta_certificado: number
          efi_ambiente: string
          updated_at: string
          user_id: string
          versao_atual: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dias_alerta_backup?: number
          dias_alerta_certificado?: number
          efi_ambiente?: string
          updated_at?: string
          user_id: string
          versao_atual?: string
        }
        Update: {
          created_at?: string
          dias_alerta_backup?: number
          dias_alerta_certificado?: number
          efi_ambiente?: string
          updated_at?: string
          user_id?: string
          versao_atual?: string
        }
        Relationships: []
      }
      efi_credenciais: {
        Row: {
          ambiente: string
          client_id: string
          client_secret_cifrado: string
          created_at: string
          updated_at: string
          user_id: string
          webhook_token_cifrado: string
        }
        ComputedFields: never
        Insert: {
          ambiente?: string
          client_id?: string
          client_secret_cifrado?: string
          created_at?: string
          updated_at?: string
          user_id: string
          webhook_token_cifrado?: string
        }
        Update: {
          ambiente?: string
          client_id?: string
          client_secret_cifrado?: string
          created_at?: string
          updated_at?: string
          user_id?: string
          webhook_token_cifrado?: string
        }
        Relationships: []
      }
      efi_webhook_eventos: {
        Row: {
          chave: string
          created_at: string
          efi_charge_id: number | null
          efi_subscription_id: number | null
          erro: string
          evento: string
          id: string
          payload: NonNullable<Json>
          processado: boolean
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          chave: string
          created_at?: string
          efi_charge_id?: number | null
          efi_subscription_id?: number | null
          erro?: string
          evento?: string
          id?: string
          payload?: NonNullable<Json>
          processado?: boolean
          status?: string
          user_id?: string | null
        }
        Update: {
          chave?: string
          created_at?: string
          efi_charge_id?: number | null
          efi_subscription_id?: number | null
          erro?: string
          evento?: string
          id?: string
          payload?: NonNullable<Json>
          processado?: boolean
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      grupos_clientes: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          nome: string
          observacoes: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          nome: string
          observacoes?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          nome?: string
          observacoes?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      titulos: {
        Row: {
          cliente: string
          cliente_id: string | null
          cnpj: string
          created_at: string
          custo_boleto: number
          deleted_at: string | null
          dias_atraso: number | null
          efi_linha_digitavel: string
          efi_link_pagamento: string
          efi_status: string
          forma_pagamento: string | null
          francisco_pct: number
          id: string
          lucro_liquido_felipe: number | null
          mensal_real: number
          mensal_site: number
          mes_ano: string
          nome_contato: string | null
          pago_em: string | null
          percentual_francisco_aplicado: number | null
          situacao: string
          status_assinatura: string
          telefone: string
          tipo_cobranca: string
          updated_at: string
          user_id: string
          valor_juros: number | null
          valor_multa: number | null
          valor_nominal: number | null
          valor_repasse_francisco: number | null
          valor_total: number | null
          vencimento: number
        }
        ComputedFields: never
        Insert: {
          cliente: string
          cliente_id?: string | null
          cnpj?: string
          created_at?: string
          custo_boleto?: number
          deleted_at?: string | null
          dias_atraso?: number | null
          efi_linha_digitavel?: string
          efi_link_pagamento?: string
          efi_status?: string
          forma_pagamento?: string | null
          francisco_pct?: number
          id?: string
          lucro_liquido_felipe?: number | null
          mensal_real?: number
          mensal_site?: number
          mes_ano?: string
          nome_contato?: string | null
          pago_em?: string | null
          percentual_francisco_aplicado?: number | null
          situacao?: string
          status_assinatura?: string
          telefone?: string
          tipo_cobranca?: string
          updated_at?: string
          user_id: string
          valor_juros?: number | null
          valor_multa?: number | null
          valor_nominal?: number | null
          valor_repasse_francisco?: number | null
          valor_total?: number | null
          vencimento?: number
        }
        Update: {
          cliente?: string
          cliente_id?: string | null
          cnpj?: string
          created_at?: string
          custo_boleto?: number
          deleted_at?: string | null
          dias_atraso?: number | null
          efi_linha_digitavel?: string
          efi_link_pagamento?: string
          efi_status?: string
          forma_pagamento?: string | null
          francisco_pct?: number
          id?: string
          lucro_liquido_felipe?: number | null
          mensal_real?: number
          mensal_site?: number
          mes_ano?: string
          nome_contato?: string | null
          pago_em?: string | null
          percentual_francisco_aplicado?: number | null
          situacao?: string
          status_assinatura?: string
          telefone?: string
          tipo_cobranca?: string
          updated_at?: string
          user_id?: string
          valor_juros?: number | null
          valor_multa?: number | null
          valor_nominal?: number | null
          valor_repasse_francisco?: number | null
          valor_total?: number | null
          vencimento?: number
        }
        Relationships: [
          {
            foreignKeyName: "titulos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
