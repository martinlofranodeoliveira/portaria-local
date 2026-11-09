# Contribuindo com Portaria Local

Contribuições devem ajudar uma recepção pequena a localizar o cadastro, confirmar uma entrada e corrigir registros com clareza. O escopo é uma aplicação estática e local, em português. Antes de alterar comportamento, leia [PRODUCT.md](PRODUCT.md), [CONTRACT.md](CONTRACT.md) e o [formato dos arquivos](docs/FORMATO.md).

## Preparar o ambiente

Use Node.js 22 ou 24 e npm:

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run dev
```

Abra o endereço indicado pelo servidor de desenvolvimento. A pasta `dist/` é a saída estática do build. Mudanças na interface precisam ser verificadas também no navegador, com teclado e em largura pequena; testes de Node não demonstram o comportamento visual ou a interoperabilidade real da leitura de QR.

## Preservar as regras do produto

- Mantenha IDs estáveis, homônimos permitidos e vínculos pelo ID, nunca pelo nome.
- Confirme entradas explicitamente depois de localizar o cadastro. Um resultado de QR não pode registrar presença sozinho.
- Preserve a entrada ativa e seu horário nas repetições. Corrija por anulação com motivo, mantendo o registro original.
- Receba o relógio explicitamente no núcleo. A interface usa o relógio local; não apresente os horários como verificados.
- Valide o projeto inteiro e mantenha operações atômicas. Não aplique parte de uma importação inválida.
- Preserve os textos no JSON; a proteção de fórmulas por apóstrofo pertence à apresentação dos CSVs.
- Mantenha os dados na memória e os salvamentos explícitos. Armazenamento automático, rede, contas e sincronização mudam o escopo e precisam ser discutidos antes da implementação.
- Use conteúdo recebido como texto e mantenha os recursos da interface na distribuição local.

## Enviar uma mudança

Abra uma issue ou proposta com um caso concreto: o que a pessoa fez, o resultado esperado e o resultado observado. Use IDs e nomes fictícios. Para um bug de arquivo, reduza o exemplo até conter apenas os dados necessários para reproduzi-lo.

No pull request, explique o problema e o comportamento final, descreva as verificações executadas e informe limitações conhecidas. Acrescente testes quando houver regra ou falha de comportamento a proteger. Alterações no esquema precisam atualizar a documentação, os testes e a estratégia de compatibilidade; não aceite campos extras silenciosamente.

Para mudanças de QR, verifique tanto o PNG gerado por um leitor independente quanto a leitura, no navegador, de um PNG produzido por outro encoder. Diferencie o que foi testado em Node do que foi observado no navegador. Preserve os avisos e as licenças das dependências incluídas no build.

Não inclua listas reais, backups de usuários, credenciais, caminhos privados ou capturas com dados pessoais. Consulte [SECURITY.md](SECURITY.md) antes de relatar uma vulnerabilidade. As contribuições integram um projeto distribuído sob a [licença MIT](LICENSE).
