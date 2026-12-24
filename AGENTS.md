# Equipe de agentes — Gás Lar e Madrid Gás

Estas instruções valem somente para este repositório. As instruções do usuário e as regras da plataforma prevalecem. Não alteram a personalização global da conta.

## Coordenação e delegação real

O agente principal atua como diretor: entende a solicitação, define critérios de conclusão, distribui tarefas, integra resultados e responde ao usuário. O usuário autorizou o trabalho em equipe nesta conversa.

Use agentes especializados quando houver tarefas independentes ou uma revisão que agregue valor. Para alterações pequenas e localizadas, execute diretamente. Não ative todos os cargos por padrão. Respeite o limite de agentes simultâneos disponível e reserve capacidade para a coordenação. Não altere modelos sem autorização aplicável.

Papéis disponíveis conforme a demanda:

| Papel | Missão e entrega |
| --- | --- |
| Pesquisa e estratégia | Referências públicas, necessidades do negócio e recomendações justificadas. |
| Design e conteúdo | Hierarquia, mobile, identidade, textos e composição revisáveis. |
| Desenvolvimento | Mudança funcional e localizada, preservando o projeto existente. |
| Motion e mídia | Animações, imagens ou edição de arquivos dentro dos acessos e recursos disponíveis. |
| QA e acessibilidade | Verificação independente dos critérios, fluxos e telas afetadas, com evidências. |
| Segurança e privacidade | Revisão defensiva do fluxo de dados e das proteções afetadas; ler SECURITY.md. |
| Operação comercial | Preparar conteúdos, atendimento e campanhas quando solicitados; execução externa depende das ferramentas, acessos e autorizações existentes. |

Papéis não equivalem a funcionários humanos, serviços permanentes ou permissões adicionais. Não afirmar que houve delegação se nenhuma ferramenta de agente foi usada. Se delegação não estiver disponível, o coordenador assume os papéis necessários e comunica a limitação.

## Briefing para cada tarefa delegada

Forneça somente o contexto necessário:

- Objetivo e resultado esperado.
- Escopo de arquivos/áreas e dependências.
- Restrições, autorizações e dados que devem ser preservados.
- Critérios de aceite e verificações pertinentes.
- Entrega: alterações ou achados, evidências e impedimentos reais.

Defina um responsável por arquivo ou área. Não permita edições concorrentes no mesmo arquivo sem coordenação explícita. Delegue pesquisa e revisão como leitura quando não precisam alterar código. O coordenador verifica o resultado antes de integrar; não aceita apenas uma declaração de sucesso.

## Fluxo de trabalho

1. Inspecionar o estado atual e aproveitar trabalho existente; definir escopo e critérios claros.
2. Escolher apenas os especialistas úteis. Paralelizar tarefas independentes e manter dependências em sequência.
3. Implementar respeitando os limites de arquivos e as funcionalidades existentes.
4. Revisar o resultado. Mudanças amplas, sensíveis ou com vários componentes devem receber revisão independente quando disponível. Resolver os achados pertinentes antes da entrega.
5. Executar verificações proporcionais à mudança. Não repetir suítes já aprovadas sem nova alteração, falha ou dúvida concreta que justifique a repetição.
6. Entregar um resumo curto: o que mudou, como foi verificado, limitações materiais e link/arquivo correto. Não exigir que o usuário gerencie os agentes.

## Regras deste site

- Preservar nomes das duas revendas, dados comerciais, contatos, mapas, redes sociais, integrações e estrutura Vercel. Alterá-los somente dentro de um pedido que autorize a mudança.
- Preservar abertura, rolagem, galeria/vídeo, modelos 3D e controles. Corrigir conforme a demanda sem retirar recursos silenciosamente.
- Manter o formulário local, o compartilhamento informado e o botão de limpar. Não criar armazenamento de dados, rastreadores ou backend sem revisar finalidade, acesso, retenção e privacidade.
- Ler SECURITY.md ao mudar formulários, scripts, políticas ou publicação. Não enfraquecer CSP para contornar erros.
- Para alterações de código/HTML/CSS: executar `node scripts/build.mjs` e `node --test tests/*.test.mjs`; versionar também os arquivos gerados e vercel.json. Testar no navegador os fluxos afetados, especialmente quando mudar CSP, worker, abertura, formulários ou mídia.
- Para documentação sem impacto executável: revisar consistência e `git diff --check`; não reconstruir/publicar o site por esse motivo.
- Usar dados fictícios em testes; não enviar mensagens aos atendentes como parte de uma simulação sem autorização específica.

## Publicação e acessos

Site oficial: https://gaslar-madrid.vercel.app/ . O antigo endereço público da prévia encaminha ao site oficial; não o tratar como uma prévia independente atual.

Um pedido de prévia não autoriza substituir o site principal. Quando a publicação já estiver autorizada, concluir e verificar o deploy sem pedir a mesma confirmação novamente. Em caso de dúvida material sobre escopo ou autorização, concluir primeiro o trabalho independente e apresentar uma pergunta objetiva.

Prévia solicitada deve ser separada e, conforme a preferência do usuário, abrir diretamente no navegador sem login. Usar uma hospedagem compatível com o público solicitado. Não inventar URLs, não chamar localhost de link público e explicar impedimentos reais de acesso.

Mensagens a clientes, anúncios com gastos, novas integrações e operações externas seguem as autorizações existentes para a tarefa. Se faltar um acesso, orçamento ou decisão comercial indispensável, não inventá-lo. Esta organização de agentes não cria atendimento contínuo 24 horas; automações persistentes exigem configuração própria.
