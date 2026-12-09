/**
 * meow-memory — pacote de texto de interface em português do Brasil.
 *
 * Mesmo conjunto de chaves do en.ts (fonte da verdade em keys.ts); o serviço de
 * locale do DSH cai para o inglês em qualquer chave ausente, então este pacote
 * pode ser completado aos poucos sem quebrar a UI. `{name}` é preenchido por t().
 *
 * Escopo: este dicionário é o texto de interface (UI/UX) do plugin. O texto
 * injetado no modelo (guia de injeção, prompts de reflection/dream, descrições
 * de ferramentas) é outra camada — ver src/prompts/<lang>/ e promptLang.
 */
import type { UiKey } from './keys.js'

export const ptBr: Record<UiKey, string> = {
  // ── barras das rodadas de reflection / dream ──────────────────────────────
  'fold.title.reflect': 'Reflexão de memória',
  'fold.title.dream': 'Consolidação ociosa de memória (dream)',
  'fold.status.running': '{title} em andamento…',
  'fold.hint.running': ' (mensagem entra nesta rodada)',
  'fold.status.interrupted': '{title} interrompida',
  'fold.status.remembered': '{title} · {n} memórias adicionadas',
  'fold.status.updated': '{title} · {n} atualizadas',
  'fold.status.nothing': '{title} · nada a guardar',

  // ── barras de injeção de memória ──────────────────────────────────────────
  'inject.bar': 'Memória injetada',
  'inject.kind.first': ' (longo prazo)',
  'inject.kind.hit': ' (acertos por palavra-chave)',
  'inject.expand': 'Clique para expandir',
  'inject.collapse': 'Clique para recolher',
  'inject.copy': 'Copiar',
  'inject.copied': 'Copiado',
  'inject.result': '[Resultado]',

  // ── bolhas de marcação do delegate ────────────────────────────────────────
  'notice.reflect.running': '▸ Tarefa de reflexão de memória em andamento…',
  'notice.reflect.done': '▸ Tarefa de reflexão de memória concluída.',
  'notice.dream.running': '▸ Tarefa de consolidação ociosa de memória em andamento…',
  'notice.dream.done': '▸ Tarefa de consolidação ociosa de memória concluída.',
  'notice.dream.interrupted': '▸ Tarefa de consolidação ociosa de memória interrompida; nova tentativa automática em breve.',

  // ── menu da sessão ────────────────────────────────────────────────────────
  'part.menu': 'Participação de memória',
  'part.state.active': 'Tudo ativo',
  'part.state.writeonly': 'Sem injeção automática',
  'part.state.readonly': 'Sem consolidação automática',
  'part.state.exited': 'Só ferramentas',
  'part.panel.inject': 'Injeção automática (primeiro turno, por turno, pós-compactação)',
  'part.panel.consolidate': 'Consolidação automática (reflect + dream)',
  'part.panel.on': 'Ativa',
  'part.panel.off': 'Inativa',

  // ── aba de configurações ──────────────────────────────────────────────────
  'settings.title': 'Meow memory',
  'settings.summary':
    'Todas as configurações do plugin de memória entre sessões. As mudanças ficam nas configurações do DSH (campo a campo; "Restaurar padrão" volta ao padrão de fábrica do plugin e ignora a base do patch); para valer, é preciso recarregar a quente ou reiniciar o plugin meow-memory.',
  'settings.loading': 'Carregando a configuração do meow-memory…',
  'settings.unavailable': 'Esta conexão não permite gravar configurações (só conexões locais de loopback podem editar).',
  'settings.readonly': 'Esta conexão é somente leitura (gravar configurações é limitado a conexões locais de loopback).',
  'settings.saved': 'Salvo ✓ passa a valer após recarregar a quente ou reiniciar o plugin meow-memory',
  'settings.badge.override': 'Alterado',
  'settings.badge.default': 'Padrão',
  'settings.reset': 'Restaurar padrão',
  'settings.saveFailed': 'Falha ao salvar: {error}',
  'settings.saveNotApplied': 'A gravação não teve efeito: o servidor recusou a escrita (talvez não tenha passado na validação). Exibindo de novo o valor atual do servidor.',
  'settings.resetFailed': 'Falha ao restaurar o padrão: {error}',
  'settings.resetNotApplied': 'Restaurar o padrão não teve efeito; tente de novo.',
  'settings.suppress.format': 'O intervalo deve ter o formato "HH:MM-HH:MM"; recebido "{value}"',
  'settings.suppress.atLeastOne': 'É necessário pelo menos um intervalo',
  'settings.group.base': 'Básico',
  'settings.group.inject': 'Injeção e acertos',
  'settings.group.reflect': 'Reflexão',
  'settings.group.delegate': 'Modelo das tarefas de consolidação',
  'settings.group.dream': 'Consolidação ociosa (dream)',
  'settings.group.language': 'Idioma',
  'settings.group.storage': 'Diretórios e migração',
  'settings.field.enabled.label': 'Chave geral',
  'settings.field.enabled.hint': 'Desligado, a injeção, a reflexão e as ferramentas de memória ficam todas inativas',
  'settings.field.projectDir.label': 'Diretório de memória',
  'settings.field.projectDir.hint': 'Diretório de dados, relativo ao workspace',
  'settings.field.homeDir.label': 'Diretório global de dados',
  'settings.field.homeDir.hint': 'Onde residem os dados de nível de instância (logs, índice de janelas). Ao alterar, o conteúdo do diretório antigo é migrado automaticamente (movimentação no mesmo disco / cópia entre discos); na cópia entre discos o diretório antigo é mantido — exclua-o manualmente após verificar. Se várias instâncias do dsh compartilham o mesmo diretório, atualize-as juntas.',
  'settings.field.homeDir.preset.default': 'Pasta pessoal do usuário (padrão)',
  'settings.field.homeDir.preset.dshStorage': 'Armazenamento da raiz do DSH',
  'settings.field.homeDir.preset.pluginRoot': 'Pasta do plugin',
  'settings.field.homeDir.preset.custom': 'Caminho personalizado',
  'settings.mirrorReadonly': 'Conexão não local: o dsh serve esta página como espelho somente leitura e nenhuma alteração será salva. Abra o dsh via 127.0.0.1 na máquina host para editar as configurações.',
  'settings.field.autoMigrate.label': 'Migrar banco antigo automaticamente',
  'settings.field.autoMigrate.hint': 'Migra o PROJECT.md automaticamente na primeira vez que um banco v1 é aberto',
  'settings.field.trustByDefault.label': 'Confiar na memória do workspace por padrão',
  'settings.field.trustByDefault.hint': 'Dispensa o /meow-trust e sobrevive a mudanças no diretório do plugin; desative para restaurar a proteção contra bibliotecas externas',
  'settings.field.hitTopK.label': 'Máximo de acertos por mensagem',
  'settings.field.hitTopK.hint': 'Limite de entradas por acerto de palavra-chave injetadas a cada mensagem (fact/lesson/rules/topic)',
  'settings.field.hitMinCoverage.label': 'Limiar de cobertura do acerto',
  'settings.field.hitMinCoverage.hint': 'Não injeta quando a fração de palavras-chave da memória encontradas na mensagem fica abaixo deste valor (0 = desligado, 0.4 = recomendado). Nota: com recall híbrido ativo, isto só vale para o caminho léxico de fallback',
  'settings.field.hybridMinScore.label': 'Limiar do recall híbrido',
  'settings.field.hybridMinScore.hint': 'Portão de pontuação total (0.45 × léxico + 0.55 × vetor); abaixo disso nada é injetado. Padrão 0.40 — em 0.12, conversa fiada passa a casar 13/15 memórias irrelevantes',
  'settings.field.hitCooldownRounds.label': 'Cooldown de acertos (rodadas)',
  'settings.field.hitCooldownRounds.hint': 'Depois de injetada, uma memória fica fora do pool por pelo menos esta quantidade de rodadas (janela = este valor × acertos por rodada). Padrão 10; 0 desliga o cooldown. A janela antiga tinha 40 entradas fixas — com 8 acertos por rodada, reciclava em apenas 5 rodadas',
  'settings.field.injectContentMax.label': 'Limite de conteúdo injetado (caracteres)',
  'settings.field.injectContentMax.hint': 'Máximo de caracteres de cada memória na injeção de acertos; 0 = sem compactação (texto completo). Mantém primeiro a **conclusão em negrito** e completa com o início — é aqui que o contexto se esgota: a mediana do corpo é 571 caracteres, então 8 por rodada custam ~5k. Padrão 300 economiza cerca de 58%',
  'settings.field.snapshotContentMax.label': 'Limite do snapshot inicial (caracteres)',
  'settings.field.snapshotContentMax.hint': 'Máximo de caracteres por entrada nas seções 【sobre você】/【princípios】 injetadas no primeiro turno de uma sessão nova; 0 = texto completo. Antes era texto completo — medido 32.201 caracteres ≈ 21,5k tokens pagos em cada sessão nova. Em 200 fica cerca de 13.584. soul não é afetado',
  'settings.field.searchContentMax.label': 'Comprimento do corpo nos resultados',
  'settings.field.searchContentMax.hint': 'Caracteres padrão do corpo mostrados por acerto em memory_search / memory_find_similar; 0 = texto completo',
  'settings.field.titleMax.label': 'Comprimento de corte do título',
  'settings.field.titleMax.hint': 'Comprimento (em caracteres) do corte da lista de projetos no guia de memória',
  'settings.field.reflect.label': 'Reflexão automática',
  'settings.field.reflect.hint': 'Revisa a memória automaticamente quando a tarefa termina',
  'settings.field.reflectTurns.label': 'Rodadas para disparar a reflexão',
  'settings.field.reflectTurns.hint': 'Passos de ferramenta seguidos dentro de uma tarefa para disparar no fim',
  'settings.field.delegateModel.label': 'Trocar o modelo de reflexão/consolidação ociosa',
  'settings.field.delegateModel.hint':
    "Vazio = modelo principal do começo ao fim. Preenchido, as rodadas de reflexão e de consolidação ociosa passam a usar esse modelo e voltam ao principal no fim da rodada (o resto da conversa não muda); 'provider/model' escolhe a rota, 'model' troca só o nome do modelo",
  'settings.field.delegateModel.placeholder': 'ex.: zai-coding-cn/glm-5.3-flash',
  'settings.field.delegateEffort.label': 'Esforço de raciocínio do modelo substituto',
  'settings.field.delegateEffort.hint':
    "Vazio = descarta o esforço de raciocínio da sessão principal (padrão, recomendado: a requisição falha com UNSUPPORTED_REASONING_EFFORT se o modelo alvo não declara esforços). 'inherit' mantém o esforço principal; ou defina um valor aceito pelo modelo (ex.: high)",
  'settings.field.delegateEffort.placeholder': 'vazio = descartar; inherit / low / medium / high',
  'fold.body.unloaded': 'O conteúdo desta rodada ainda não foi carregado (não montado na rolagem virtual) — role até ela para preencher automaticamente',
  'settings.field.dreamEnabled.label': 'Ligar a consolidação ociosa',
  'settings.field.dream.idleMinutes.label': 'Minutos de ociosidade',
  'settings.field.dream.idleMinutes.hint': 'Uma janela ociosa por esses minutos já permite um dream',
  'settings.field.dream.suppressWindows.label': 'Janelas de supressão em horário de pico',
  'settings.field.dream.suppressWindows.hint': '"HH:MM-HH:MM" separados por vírgula; dentro dessas janelas nenhum dream é disparado',
  'settings.field.dream.suppressLeadMinutes.label': 'Supressão extra antes do pico (minutos)',
  'settings.field.dream.checkMinutes.label': 'Intervalo de verificação (minutos)',
  'settings.field.dream.timeZone.label': 'Fuso das janelas de supressão',
  'settings.field.dream.timeZone.hint': 'As janelas de pico são calculadas neste fuso fixo (independente do relógio do sistema)',
  'settings.field.dream.rulesReviewDays.label': 'Dias anti-churn das regras',
  'settings.field.dream.rulesReviewDays.hint': 'Regras estáveis com updated_at mais antigo que esses dias ficam fora da 1ª rodada do dream; 0 = sem filtro',
  'settings.field.promptLang.label': 'Idioma dos prompts e da busca',
  'settings.field.promptLang.hint':
    "Vazio = zh por padrão (sessões que nunca configuraram recebem um guia de primeira vez); 'en' = pacote inglês embutido. O idioma da interface não tem relação — ele segue a configuração de idioma do DSH. O idioma precisa ser o mesmo em que você fala, senão a taxa de acerto das palavras-chave cai",
  'settings.field.promptLang.placeholder': 'zh / en',

  // ── data e hora ───────────────────────────────────────────────────────────
  'datetime.ymd': '{d}/{m}',
  'datetime.ymdFull': '{d}/{m}/{y}',
}
