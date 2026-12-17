// Pure rules that turn Pluggy data into Contta rows. No Deno or Node APIs
// here: the Edge Function imports this file and the Jest tests do too.

export type Kind = 'expense' | 'income' | 'transfer';
export type AccountType = 'bank' | 'credit';

export type PluggyTransaction = {
  id: string;
  accountId: string;
  date: string;
  description?: string | null;
  descriptionRaw?: string | null;
  amount: number;
  amountInAccountCurrency?: number | null;
  type?: 'DEBIT' | 'CREDIT' | string | null;
  category?: string | null;
  status?: string | null;
  creditCardMetadata?: {
    installmentNumber?: number | null;
    totalInstallments?: number | null;
    billId?: string | null;
  } | null;
};

export type Rule = { pattern: string; categoryId: string };
export type CategoryRef = { id: string; name: string; kind: Kind };

/** Lower case without accents, for keyword matching only. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Amount from the user's point of view: positive money in, negative out.
 * Bank accounts follow Pluggy's sign and type. On credit cards Pluggy sends
 * purchases as positive and payments or refunds as negative, so the sign
 * flips.
 */
export function signedAmount(
  tx: Pick<PluggyTransaction, 'amount' | 'amountInAccountCurrency' | 'type'>,
  accountType: AccountType,
): number {
  const raw = tx.amountInAccountCurrency ?? tx.amount;
  const value = Math.abs(raw);
  if (accountType === 'credit') return round(raw > 0 ? -value : value);
  if (tx.type === 'DEBIT') return round(-value);
  if (tx.type === 'CREDIT') return round(value);
  return round(raw);
}

const TRANSFER_PATTERNS = [
  /pagamento (de |da )?fatura/,
  /pgto\.? (de )?fatura/,
  /pag fatura/,
  /fatura (do )?cartao/,
  /credit card payment/,
  /same person transfer/,
  /transferencia (entre contas|mesma titularidade)/,
  /aplicacao|resgate|investments?\b/,
];

const REFUND_PATTERN = /estorno|reembolso|refund|cashback/;

/** Whether a row counts as spending, income or a transfer between own money. */
export function inferKind(
  tx: Pick<PluggyTransaction, 'description' | 'descriptionRaw' | 'category'>,
  accountType: AccountType,
  amount: number,
): Kind {
  const text = normalize(
    [tx.description, tx.descriptionRaw, tx.category].filter(Boolean).join(' '),
  );
  if (TRANSFER_PATTERNS.some((pattern) => pattern.test(text))) {
    return 'transfer';
  }
  if (accountType === 'credit') {
    // Money coming back to the card: a refund lowers spending, anything
    // else is the bill being paid from another account.
    if (amount > 0) return REFUND_PATTERN.test(text) ? 'expense' : 'transfer';
    return 'expense';
  }
  return amount >= 0 ? 'income' : 'expense';
}

/** The longest saved pattern found in the description wins. */
export function matchRule(description: string, rules: Rule[]): string | null {
  const text = description.toLowerCase();
  let best: Rule | null = null;
  for (const rule of rules) {
    if (!text.includes(rule.pattern)) continue;
    if (!best || rule.pattern.length > best.pattern.length) best = rule;
  }
  return best?.categoryId ?? null;
}

// Keywords from Pluggy's category names (English) and common Brazilian
// merchants, mapped to the default category names.
const CATEGORY_KEYWORDS: [string, RegExp][] = [
  [
    'Alimentação',
    /food|grocer|supermarket|restaurant|eating|bakery|delivery|ifood|rappi|supermercado|mercado(?! ?livre| pago)|padaria|restaurante|lanchonete|acougue|hortifruti|zedelivery/,
  ],
  [
    'Transporte',
    /transport|taxi|\bride|fuel|gas station|parking|toll|vehicle|uber|99app|99 pop|cabify|posto|combustivel|estacionamento|pedagio|sem parar|metro|onibus|bilhete unico/,
  ],
  [
    'Moradia',
    /housing|\brent\b|utilities|electricity|water|internet|telecom|condo|mortgage|aluguel|condominio|\benel\b|\blight\b|sabesp|comgas|\bvivo\b|\bclaro\b|\btim\b|energia/,
  ],
  [
    'Saúde',
    /health|pharmac|drugstore|doctor|hospital|dental|clinic|wellness|farmacia|drogaria|droga raia|drogasil|pague menos|laboratorio|unimed|amil|sulamerica/,
  ],
  [
    'Lazer',
    /leisure|entertainment|streaming|travel|ticket|game|gym|sport|music|video|subscription|netflix|spotify|disney|hbo|\bmax\b|prime video|youtube|cinema|ingresso|smartfit|steam|playstation/,
  ],
  [
    'Compras',
    /shopping|clothing|electronic|department|bookstore|\bpet\b|amazon|mercado livre|mercadolivre|shopee|magalu|magazine luiza|americanas|shein|aliexpress|renner|riachuelo|c&a/,
  ],
];

/**
 * Picks a category for a row nobody categorized by hand: a saved rule
 * first, then Pluggy's category and the description, then "Outros" when
 * Pluggy had a category we could not place. Null means "Sem categoria".
 */
export function pickCategory(
  tx: Pick<PluggyTransaction, 'description' | 'descriptionRaw' | 'category'>,
  kind: Kind,
  rules: Rule[],
  categories: CategoryRef[],
): string | null {
  const description = tx.description ?? tx.descriptionRaw ?? '';
  const fromRule = matchRule(description, rules);
  if (fromRule) return fromRule;

  const byName = (name: string) =>
    categories.find((category) => category.name === name)?.id ?? null;

  if (kind === 'transfer') return byName('Transferências');
  if (kind === 'income') return byName('Renda');

  const text = normalize(`${tx.category ?? ''} ${description}`);
  for (const [name, pattern] of CATEGORY_KEYWORDS) {
    if (pattern.test(text)) return byName(name);
  }
  return tx.category ? byName('Outros') : null;
}

/** Kind follows the category when one is set: a category decides the bucket. */
export function kindForCategory(
  categoryId: string | null,
  fallback: Kind,
  categories: CategoryRef[],
): Kind {
  if (!categoryId) return fallback;
  return categories.find((c) => c.id === categoryId)?.kind ?? fallback;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

// Short names for banks whose account names come long or in capitals.
const KNOWN_BANKS: [RegExp, string][] = [
  [/\bnu pagamentos\b|\bnubank\b|\bnu financeira\b/, 'Nubank'],
  [/\bbanco do brasil\b/, 'Banco do Brasil'],
  [/\bcaixa\b/, 'Caixa'],
  [/\bitau\b/, 'Itaú'],
  [/\bbradesco\b/, 'Bradesco'],
  [/\bsantander\b/, 'Santander'],
  [/\bbanco inter\b|^inter\b/, 'Inter'],
  [/\bc6\b/, 'C6 Bank'],
  [/\bpicpay\b/, 'PicPay'],
  [/\bmercado pago\b/, 'Mercado Pago'],
  [/\bbtg\b/, 'BTG Pactual'],
  [/\bxp\b/, 'XP'],
  [/\bsicoob\b/, 'Sicoob'],
  [/\bsicredi\b/, 'Sicredi'],
  [/\bpagbank\b|\bpagseguro\b/, 'PagBank'],
  [/\bneon\b/, 'Neon'],
  [/\bbanco pan\b/, 'Banco Pan'],
];

const AGGREGATOR = /^meu ?pluggy$/;

function knownBank(text: string): string | null {
  const plain = normalize(text);
  return KNOWN_BANKS.find(([pattern]) => pattern.test(plain))?.[1] ?? null;
}

/** "BANCO XYZ S/A - Conta" → "Banco Xyz". */
function tidyName(text: string): string {
  const base = text
    .split(/\s[-–(]/)[0]
    .replace(/\bs\.?\/?a\.?$/i, '')
    .trim();
  if (base !== base.toUpperCase()) return base;
  return base.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

/**
 * The bank behind a connection. Connectors of a single bank already carry
 * its name; aggregators such as MeuPluggy carry their own, so the bank comes
 * from the account names: a known bank in any of them, else the tidied name
 * of the first bank account.
 */
export function institutionName(
  connectorName: string | null | undefined,
  accounts: { type: string; name: string }[],
): string | null {
  const connector = connectorName?.trim() || null;
  if (connector && !AGGREGATOR.test(normalize(connector))) return connector;
  const banks = accounts.filter((a) => a.type !== 'CREDIT');
  for (const account of [...banks, ...accounts]) {
    const known = knownBank(account.name);
    if (known) return known;
  }
  const first = banks[0]?.name.trim();
  return first ? tidyName(first) : connector;
}
