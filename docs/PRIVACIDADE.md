# Privacidade e armazenamento

Portaria Local trabalha com um encontro na memória da aba. O responsável escolhe quais participantes cadastrar, quais arquivos abrir e quais arquivos baixar. O repositório inclui apenas demonstrações fictícias.

## O que a aplicação processa

O projeto contém nome e data do encontro, IDs, nomes e grupos de participantes, entradas, horários e motivos de anulação. Esses dados podem identificar pessoas quando usados em um encontro real. Preencha apenas o necessário para a recepção e evite colocar documentos, contatos ou outros dados sensíveis nos campos de texto.

O processamento do JSON, CSV e PNG escolhido ocorre no navegador. Fontes, estilos e bibliotecas fazem parte da distribuição; a aplicação não possui serviço de participantes, conta, telemetria, upload de listas, envio de mensagens ou sincronização entre dispositivos. Não solicita câmera ou microfone para ler QR: a entrada é uma imagem PNG escolhida pelo usuário.

Visitar uma página hospedada ainda envolve requisições normais ao host para receber HTML, JavaScript, fontes e demais arquivos estáticos. O host pode tratar metadados de acesso conforme suas próprias políticas. Extensões do navegador, configurações do dispositivo e ferramentas externas estão fora do controle da aplicação. Servir os arquivos localmente permite usar o produto sem recorrer a um host público durante a operação.

## O que fica salvo

Não há autosave, `localStorage`, IndexedDB nem armazenamento implícito do projeto. Fechar ou recarregar a aba perde o trabalho que não foi salvo. Para continuar depois, baixe o projeto JSON e abra esse arquivo em uma nova sessão.

Os arquivos baixados permanecem na pasta escolhida pelo navegador. Uma pasta sincronizada, compartilhada ou com backup pode copiar esses arquivos por meios externos à aplicação. A exclusão de um participante na interface não remove cópias de JSON, CSV ou QR já salvas em outros lugares.

O JSON é o backup completo do projeto, incluindo motivos de correção. Os relatórios CSV contêm nomes e horários. A proteção de fórmulas com apóstrofo é uma medida de apresentação dos relatórios, não criptografia ou anonimização. Os arquivos não recebem senha nem criptografia da aplicação.

Cabe ao responsável pelo encontro decidir onde guardar, com quem compartilhar e quando excluir os arquivos, de acordo com a finalidade e as regras aplicáveis à sua operação. Este documento descreve o funcionamento técnico do produto e não estabelece uma política de retenção para o organizador.

## O que um QR revela e permite

O QR contém o identificador do encontro e do participante, no formato `PORTARIA:1:<encontro>:<participante>`. Ele não inclui nome ou grupo, mas pode ser associado à pessoa por alguém que possua a lista. O código pode ser copiado, fotografado ou compartilhado.

O QR localiza um cadastro. Ele não autentica a pessoa, não comprova identidade, não é assinatura ou ingresso e não aciona equipamentos de acesso. O recepcionista confere o resultado e confirma a entrada. O leitor não abre URLs e não registra presença automaticamente.

## Horários e histórico

Os horários são obtidos do relógio do dispositivo, guardados em UTC e apresentados no fuso local do navegador. Não existe consulta a uma fonte externa para verificar a hora. Se houver retrocesso observado entre registros consecutivos, a aplicação informa a inversão e mantém a sequência original.

Uma anulação acrescenta um registro com motivo; a entrada original permanece no histórico. O backup JSON pode ser editado por quem o possui. A validação exige estrutura e vínculos coerentes, mas não prova autoria, integridade histórica ou identidade civil.

Para detalhes dos campos e limites, consulte [FORMATO.md](FORMATO.md). Para um problema de segurança, use as orientações de [SECURITY.md](../SECURITY.md), sem publicar listas reais ou arquivos privados.
