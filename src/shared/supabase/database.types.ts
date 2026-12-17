// Generated from the Supabase project (contta_* tables only) and trimmed by
// hand. Regenerate with the Supabase CLI or MCP after changing migrations.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Required extends keyof Row> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type ItemRow = {
  connector_color: string | null;
  connector_image_url: string | null;
  connector_name: string | null;
  created_at: string;
  display_name: string | null;
  id: string;
  institution_name: string | null;
  last_sync_error: string | null;
  last_synced_at: string | null;
  pluggy_updated_at: string | null;
  status: string | null;
  user_id: string;
};

export type CategoryRow = {
  color: string;
  created_at: string;
  icon: string;
  id: string;
  kind: string;
  name: string;
  position: number;
  user_id: string;
};

export type AccountRow = {
  available_credit_limit: number | null;
  balance: number;
  bill_close_date: string | null;
  bill_due_date: string | null;
  credit_limit: number | null;
  currency: string;
  id: string;
  institution: string | null;
  item_id: string | null;
  name: string;
  number: string | null;
  subtype: string | null;
  type: string;
  updated_at: string;
  user_id: string;
};

export type TransactionRow = {
  account_id: string;
  amount: number;
  bill_id: string | null;
  category_id: string | null;
  category_locked: boolean;
  created_at: string;
  date: string;
  description: string;
  id: string;
  installment_number: number | null;
  kind: string;
  pluggy_category: string | null;
  source: string;
  status: string | null;
  total_installments: number | null;
  updated_at: string;
  user_id: string;
};

export type BillRow = {
  account_id: string;
  close_date: string | null;
  due_date: string;
  id: string;
  minimum_payment: number | null;
  total_amount: number;
  updated_at: string;
  user_id: string;
};

export type InvestmentRow = {
  balance: number;
  id: string;
  institution: string | null;
  issuer: string | null;
  item_id: string;
  name: string;
  subtype: string | null;
  type: string | null;
  updated_at: string;
  user_id: string;
};

export type BudgetRow = {
  category_id: string;
  monthly_limit: number;
  updated_at: string;
  user_id: string;
};

export type RuleRow = {
  category_id: string;
  created_at: string;
  id: string;
  pattern: string;
  user_id: string;
};

export type Database = {
  __InternalSupabase: { PostgrestVersion: '14.18' };
  public: {
    Tables: {
      contta_items: Table<ItemRow, 'id'>;
      contta_categories: Table<CategoryRow, 'name' | 'color' | 'kind'>;
      contta_accounts: Table<AccountRow, 'id' | 'name' | 'type'>;
      contta_transactions: Table<
        TransactionRow,
        'account_id' | 'amount' | 'date' | 'description' | 'kind' | 'source'
      >;
      contta_bills: Table<
        BillRow,
        'id' | 'account_id' | 'due_date' | 'total_amount'
      >;
      contta_investments: Table<InvestmentRow, 'id' | 'item_id' | 'name'>;
      contta_budgets: Table<BudgetRow, 'category_id' | 'monthly_limit'>;
      contta_rules: Table<RuleRow, 'category_id' | 'pattern'>;
    };
    Views: { [_ in never]: never };
    Functions: {
      contta_apply_rule: {
        Args: { p_category: string; p_pattern: string };
        Returns: number;
      };
      contta_ensure_defaults: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
