# Contta

App pessoal de finanças para Android. Reúne saldo, entradas, saídas por categoria, cartões de crédito, orçamento e patrimônio num só lugar, com os dados dos bancos chegando pelo Open Finance via [MeuPluggy](https://meu.pluggy.ai/).

É um projeto de uso próprio: não é publicado em loja e é instalado direto por APK.

<table>
  <tr>
    <td><img src="docs/screenshots/inicio.png" alt="Tela inicial" width="240"></td>
    <td><img src="docs/screenshots/extrato.png" alt="Extrato" width="240"></td>
    <td><img src="docs/screenshots/analise.png" alt="Análise por categoria" width="240"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/cartoes.png" alt="Cartões e faturas" width="240"></td>
    <td><img src="docs/screenshots/orcamento.png" alt="Orçamento" width="240"></td>
    <td><img src="docs/screenshots/patrimonio.png" alt="Patrimônio" width="240"></td>
  </tr>
</table>

<sub>Telas do protótipo de layout, com dados fictícios.</sub>

## O que o app faz

- **Início:** saldo em contas, entradas e saídas do mês, para onde foi o dinheiro e últimas transações.
- **Extrato:** transações por mês, agrupadas por dia, com filtro por categoria e busca.
- **Análise:** gastos ou entradas por categoria, por mês, trimestre ou ano, comparando com o período anterior.
- **Cartões:** fatura atual, limite, compras por categoria e parcelas futuras.
- **Orçamento:** limite mensal por categoria, com alerta quando o gasto passa do ritmo do mês.
- **Patrimônio:** contas e investimentos, com a evolução ao longo dos meses.
- **Lançamentos manuais** para gastos em dinheiro.
- **Categorias com regras:** ao recategorizar uma transação, o app aprende e aplica às próximas parecidas.
- **Privacidade:** desbloqueio por biometria ou PIN do celular, e um botão para ocultar os valores.

## Tecnologias

| Parte        | Tecnologia                                                 |
| ------------ | ---------------------------------------------------------- |
| App          | React Native, Expo e expo-router, em TypeScript            |
| Dados        | Supabase (Postgres com Row Level Security e Edge Function) |
| Open Finance | Pluggy, acessada apenas pelo servidor                      |
| Acesso       | Login com Google ou e-mail, depois biometria/PIN           |
| Build        | EAS Build (APK) e EAS Update                               |
| Testes       | Jest e React Native Testing Library                        |

## Como funciona

```text
Bancos ──Open Finance──> MeuPluggy ──> Pluggy API
                                          │
App ──(sessão do usuário)──> Edge Function ┘──> Supabase (dados por usuário) ──> App
```

As credenciais da Pluggy ficam só no servidor, nunca no app. Cada usuário enxerga apenas os próprios dados, garantido pelas políticas de segurança do banco.

## Rodando o projeto

Copie `.env.example` para `.env` e preencha com os dados do seu projeto Supabase e do login com Google. As credenciais da Pluggy são configuradas como secrets da Edge Function, não no `.env`.

O login com Google usa código nativo, então o app não roda no Expo Go: é preciso um development build do EAS.

| Comando                  | O que faz                               |
| ------------------------ | --------------------------------------- |
| `npm start`              | Inicia o Metro para o development build |
| `npm run build:preview`  | Gera o APK no EAS                       |
| `npm run update:preview` | Publica uma atualização pelo ar         |
| `npm run typecheck`      | Verifica os tipos                       |
| `npm run lint`           | ESLint                                  |
| `npm test`               | Testes                                  |
| `npm run format`         | Prettier                                |

## Organização

```text
app/                         Rotas: login, abas e telas de detalhe
src/design-system/           Cores, tipografia, ícones, componentes e gráficos
src/features/                Login, bloqueio, privacidade e dados financeiros
src/shared/                  Datas, dinheiro e cliente do Supabase
supabase/migrations/         Estrutura do banco
supabase/functions/          Sincronização com a Pluggy e regras de categorização
```
