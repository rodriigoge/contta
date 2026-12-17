import {
  inferKind,
  institutionName,
  kindForCategory,
  matchRule,
  normalize,
  pickCategory,
  signedAmount,
  type CategoryRef,
} from '../mapping';

const categories: CategoryRef[] = [
  { id: 'moradia', name: 'Moradia', kind: 'expense' },
  { id: 'alimentacao', name: 'Alimentação', kind: 'expense' },
  { id: 'transporte', name: 'Transporte', kind: 'expense' },
  { id: 'compras', name: 'Compras', kind: 'expense' },
  { id: 'lazer', name: 'Lazer', kind: 'expense' },
  { id: 'saude', name: 'Saúde', kind: 'expense' },
  { id: 'outros', name: 'Outros', kind: 'expense' },
  { id: 'renda', name: 'Renda', kind: 'income' },
  { id: 'transf', name: 'Transferências', kind: 'transfer' },
];

describe('normalize', () => {
  it('drops accents and case', () => {
    expect(normalize('Pão de Açúcar ÔNIBUS')).toBe('pao de acucar onibus');
  });
});

describe('signedAmount', () => {
  it('follows DEBIT and CREDIT on bank accounts', () => {
    expect(signedAmount({ amount: 58.9, type: 'DEBIT' }, 'bank')).toBe(-58.9);
    expect(signedAmount({ amount: -58.9, type: 'DEBIT' }, 'bank')).toBe(-58.9);
    expect(signedAmount({ amount: 8900, type: 'CREDIT' }, 'bank')).toBe(8900);
    expect(signedAmount({ amount: -12.341, type: null }, 'bank')).toBe(-12.34);
  });

  it('turns card purchases negative and payments positive', () => {
    expect(signedAmount({ amount: 120, type: 'DEBIT' }, 'credit')).toBe(-120);
    expect(signedAmount({ amount: -500, type: 'CREDIT' }, 'credit')).toBe(500);
  });

  it('prefers the amount in the account currency', () => {
    expect(
      signedAmount(
        { amount: 10, amountInAccountCurrency: 55.2, type: 'DEBIT' },
        'credit',
      ),
    ).toBe(-55.2);
  });
});

describe('inferKind', () => {
  it('treats bill payments and investments as transfers', () => {
    expect(
      inferKind({ description: 'Pagamento de fatura' }, 'bank', -900),
    ).toBe('transfer');
    expect(inferKind({ description: 'Aplicação RDB' }, 'bank', -1000)).toBe(
      'transfer',
    );
    expect(
      inferKind(
        { description: 'Pix', category: 'Same person transfer' },
        'bank',
        50,
      ),
    ).toBe('transfer');
  });

  it('splits bank rows by sign', () => {
    expect(inferKind({ description: 'Salário' }, 'bank', 8900)).toBe('income');
    expect(inferKind({ description: 'iFood' }, 'bank', -58.9)).toBe('expense');
  });

  it('keeps card refunds as negative spending and payments as transfers', () => {
    expect(inferKind({ description: 'Estorno Amazon' }, 'credit', 80)).toBe(
      'expense',
    );
    expect(
      inferKind({ description: 'Pagamento recebido' }, 'credit', 2000),
    ).toBe('transfer');
    expect(inferKind({ description: 'Uber' }, 'credit', -23.4)).toBe('expense');
  });
});

describe('matchRule', () => {
  const rules = [
    { pattern: 'uber', categoryId: 'transporte' },
    { pattern: 'uber eats', categoryId: 'alimentacao' },
  ];
  it('picks the longest pattern found', () => {
    expect(matchRule('UBER EATS *PEDIDO', rules)).toBe('alimentacao');
    expect(matchRule('Uber *Trip', rules)).toBe('transporte');
    expect(matchRule('Padaria', rules)).toBeNull();
  });
});

describe('pickCategory', () => {
  it('uses a rule before anything else', () => {
    const rules = [{ pattern: 'feira', categoryId: 'lazer' }];
    expect(
      pickCategory(
        { description: 'Feira livre' },
        'expense',
        rules,
        categories,
      ),
    ).toBe('lazer');
  });

  it('maps transfers and income to their categories', () => {
    expect(
      pickCategory({ description: 'TED' }, 'transfer', [], categories),
    ).toBe('transf');
    expect(
      pickCategory({ description: 'Salário' }, 'income', [], categories),
    ).toBe('renda');
  });

  it('reads Pluggy categories and merchant names', () => {
    const pick = (description: string, category?: string) =>
      pickCategory({ description, category }, 'expense', [], categories);
    expect(pick('IFOOD *RESTAURANTE')).toBe('alimentacao');
    expect(pick('Supermercado Dia')).toBe('alimentacao');
    expect(pick('MERCADOLIVRE*LOJA')).toBe('compras');
    expect(pick('Mercado Livre')).toBe('compras');
    expect(pick('Posto Shell')).toBe('transporte');
    expect(pick('Drogasil')).toBe('saude');
    expect(pick('Netflix.com')).toBe('lazer');
    expect(pick('Conta', 'Electricity')).toBe('moradia');
  });

  it('does not match short keywords inside other words', () => {
    // "tim" inside "Timbre", "max" inside "Maxi", "rent" inside "parent".
    expect(
      pickCategory(
        { description: 'Timbre Café', category: null },
        'expense',
        [],
        categories,
      ),
    ).toBeNull();
    expect(
      pickCategory({ description: 'Maxi Loja' }, 'expense', [], categories),
    ).toBeNull();
    expect(
      pickCategory({ description: 'Parent co' }, 'expense', [], categories),
    ).toBeNull();
  });

  it('falls back to Outros only when Pluggy gave a category', () => {
    expect(
      pickCategory(
        { description: 'XPTO', category: 'Weird' },
        'expense',
        [],
        categories,
      ),
    ).toBe('outros');
    expect(
      pickCategory({ description: 'XPTO' }, 'expense', [], categories),
    ).toBeNull();
  });
});

describe('kindForCategory', () => {
  it('follows the category kind, else the fallback', () => {
    expect(kindForCategory('renda', 'expense', categories)).toBe('income');
    expect(kindForCategory(null, 'expense', categories)).toBe('expense');
    expect(kindForCategory('missing', 'transfer', categories)).toBe('transfer');
  });
});

describe('institutionName', () => {
  const bank = (name: string) => ({ type: 'BANK', name });
  const card = (name: string) => ({ type: 'CREDIT', name });

  it('keeps the name of a single-bank connector', () => {
    expect(institutionName('Nubank', [bank('Conta')])).toBe('Nubank');
  });

  it('finds a known bank behind MeuPluggy', () => {
    expect(
      institutionName('MeuPluggy', [
        card('platinum'),
        bank('Nu Pagamentos S.A. - Instituição de Pagamento (Conta Pré-paga)'),
      ]),
    ).toBe('Nubank');
    expect(
      institutionName('MeuPluggy', [
        bank('BANCO DO BRASIL S/A'),
        card('OUROCARD VISA INTERNATIONAL'),
      ]),
    ).toBe('Banco do Brasil');
    expect(
      institutionName('MeuPluggy', [
        bank('CAIXA'),
        card('CAIXA SIM VISA INTERN CREDITO'),
      ]),
    ).toBe('Caixa');
  });

  it('tidies an unknown bank name', () => {
    expect(institutionName('MeuPluggy', [bank('BANCO EXEMPLO S/A')])).toBe(
      'Banco Exemplo',
    );
  });

  it('falls back to the connector with no accounts', () => {
    expect(institutionName('MeuPluggy', [])).toBe('MeuPluggy');
  });
});
