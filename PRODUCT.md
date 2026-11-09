# Portaria Local

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

HTML, CSS e JavaScript estáticos, com demonstração no GitHub Pages, seguindo a opção já confirmada pelo usuário para os projetos abertos. Node 22/24 executa testes e build; esbuild produz os bundles locais. qrcode e jsQR tratam códigos QR sem serviço externo.

## Users

Hipótese de implementação: recepcionistas e organizadores de pequenos encontros que trabalham com uma lista de participantes. A pergunta opcional sobre a prioridade entre busca e código foi apresentada; a hipótese inicial privilegia código/PNG QR, mantendo a busca disponível. Não houve pesquisa com usuários externos.

## Product Purpose

Continuar o objetivo autorizado de entregar projetos open source úteis e distintos no GitHub. Localizar uma pessoa, conferir sua identificação e confirmar presença uma única vez; corrigir registros com motivo, sem apagar a entrada original. A identidade depende do ID, permitindo homônimos.

## Positioning

Recepção local com códigos copiáveis e confirmação humana explícita. QR é um localizador do cadastro, não uma credencial de autenticação, ingresso ou prova de identidade. Difere do Mapa de Mesas, que organiza atribuições de lugares.

## Operating Context

Um encontro e um navegador por projeto. Lista CSV antes do início dos registros; backup JSON para guardar e reabrir o trabalho; relatórios CSV e PNG QR individuais. O relógio é o do dispositivo, armazenado em UTC e exibido no fuso local do navegador. Não há armazenamento automático nem sincronização entre dispositivos.

## Capabilities and Constraints

Contrato em CONTRACT.md: até 300 participantes e 5.000 eventos de histórico. Repetir uma presença não cria nova entrada nem altera seu horário. Anulação exige motivo e mantém o registro original; uma nova entrada depois da anulação é possível. Identificação por código estrito ou imagem PNG de até 2 MiB e 1.048.576 pixels. Sem câmera, microfone, conta, banco de dados, mensagens ou dispositivos de acesso.

O backup é editável por quem o possui; histórico não é um registro inviolável. Não se infere identidade civil, autorização de acesso, hora verificada ou localização a partir do QR.

## Brand Commitments

LOFRANO TECNOLOGIA, https://lofranotecnologia.com.br/, português, licença MIT. Preservar o README principal do perfil GitHub; divulgação somente em PROJETOS-ABERTOS.md e EVIDENCIAS.md. Não transportar dados privados ou credenciais de outros projetos.

## Evidence on Hand

Inventário público consultado em 09/11/2026: 249 repositórios públicos entre 280 repositórios próprios listados. Proposta comparada com projetos de eventos, etiquetas, escalas e Mapa de Mesas. Demo original fictícia com oito pessoas, dois homônimos e quatro eventos de histórico. 52 testes Node e sete Python passaram. Houve conferência real no Chrome de PNG QR nos dois sentidos, duplicata/correção/reentrada, relatórios conferidos por replay Python e reabertura JSON com bytes idênticos; detalhes em docs/VALIDACAO.md. Nenhum uso com pessoas reais é alegado. O estado público é conferido nas execuções do GitHub, não inferido da presença dos arquivos.

## Product Principles

- Localizar primeiro, conferir a pessoa e confirmar a entrada explicitamente.
- Preservar horário e contagem nas repetições.
- Corrigir por um novo registro com motivo.
- Validar integralmente arquivos antes de substituir o projeto.
- Guardar e transferir dados por arquivos explícitos.

## Accessibility & Inclusion

Decisão da implementação: busca e formulário acessíveis por teclado, controles rotulados, foco visível, status anunciado, motivo de correção associado à entrada e adaptação a telas pequenas. Nenhuma câmera ou gesto de arrastar é necessário. Não há certificação formal de acessibilidade.
