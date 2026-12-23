# MonsterReviews — Backend

**Versão 1.0**

O backend do MonsterReviews é a API responsável pelo funcionamento da rede social de avaliações de Monster Energy. Ele conecta a interface ao banco de dados, gerencia as contas e publicações e fornece os recursos de interação e acompanhamento de estatísticas da comunidade.

## Funcionalidades

- Cadastro, autenticação, verificação em duas etapas e recuperação de senha.
- Gerenciamento de avaliações, curtidas e comentários.
- Perfis de usuários, alteração de nome e foto e fixação de avaliações.
- Processamento de rankings, estatísticas e filtros por sabor.
- Armazenamento de imagens, validação de dados e controle de acesso.

## Tecnologias

- **Node.js e Express:** API REST e regras de negócio.
- **MongoDB e Mongoose:** persistência e gerenciamento dos dados.
- **Cloudinary:** armazenamento de imagens.
- **Resend:** envio de e-mails.
- **JWT e bcrypt:** autenticação e proteção de senhas.

O frontend está disponível na branch [`main`](https://github.com/henriqinchains/MonsterReviews/tree/main).

---

Projeto independente, criado por fãs, sem vínculo oficial com a Monster Energy.

## Integração com Discord

O backend pode publicar uma notificação no webhook do canal `#reviews` sempre que uma nova avaliação for criada. Configure `DISCORD_WEBHOOK_URL` nas variáveis de ambiente do serviço (por exemplo, no Render). A falha do Discord não impede a publicação da avaliação.

Para importar o histórico de avaliações, mantenha `DATABASE_URL` no `.env` local, copie `.env.discord-import.example` para `.env.discord-import` e preencha `DISCORD_WEBHOOK_URL` nesse arquivo. O arquivo e o progresso da importação são ignorados pelo Git.

1. Simule a importação: `node scripts/importar-discord.js`.
2. Confira a quantidade encontrada.
3. Envie o histórico: `node scripts/importar-discord.js --apply`.

O script envia as avaliações da mais antiga para a mais recente e grava o progresso em `.discord-import-progress.json`, permitindo continuar de onde parou. Se ocorrer uma falha de rede durante o envio, ele interrompe a execução e pede conferência manual no Discord antes de retomar, pois não é possível saber com certeza se a mensagem chegou.
