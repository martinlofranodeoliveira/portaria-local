# Segurança

Portaria Local é uma aplicação estática de recepção. Seu QR é um localizador copiável de cadastro; não é autenticação, ingresso, assinatura ou prova de identidade. Os horários vêm do dispositivo, e o backup é editável por seu proprietário.

## Relatar um problema

Se encontrar execução de conteúdo recebido, vazamento de arquivos, bypass de limites de importação ou outra falha de segurança, prefira o recurso **Report a vulnerability** na aba **Security** do repositório, caso esteja habilitado. O destino previsto do projeto é [martinlofranodeoliveira/portaria-local](https://github.com/martinlofranodeoliveira/portaria-local); a publicação ainda não foi concluída nesta revisão.

Se o canal privado não estiver disponível, abra somente uma issue curta pedindo um canal reservado. Não publique o exploit completo, dados pessoais, listas de participantes, tokens ou arquivos privados na issue. Não há prazo de resposta ou programa de recompensas estabelecido.

Inclua no relato privado a versão ou commit, navegador e sistema, passos de reprodução, impacto observado e um exemplo mínimo com dados fictícios. Diferencie uma hipótese de impacto de um resultado reproduzido.

## Fronteiras da implementação

- JSON e CSV de entrada têm limite de 2 MiB e validação integral. O projeto aceita até 300 participantes e 5.000 registros de histórico.
- IDs, sequência e vínculos são validados. A validação não fornece evidência criptográfica contra edição externa do backup.
- A leitura de imagem aceita PNG estático com limites de bytes e dimensões antes da criação de Canvas. A inspeção preliminar não pretende ser um validador PNG completo; a decodificação nativa do navegador continua necessária.
- Conteúdo importado deve ser exibido como texto. Um QR com URL não deve ser aberto ou executado.
- Relatórios CSV recebem apóstrofo de apresentação para prefixos de fórmula; o JSON conserva o texto original.
- A aplicação não envia listas a um backend nem usa câmera, microfone, conta ou armazenamento automático do projeto.

Esses limites reduzem a superfície de entrada, mas não substituem a atualização do navegador, a análise de dependências e a proteção dos arquivos salvos. Leia [Privacidade](docs/PRIVACIDADE.md) e [Formato](docs/FORMATO.md) para conhecer os dados envolvidos e as regras do histórico.
