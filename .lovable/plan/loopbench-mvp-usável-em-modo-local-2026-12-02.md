# LoopBench MVP usável em modo local

## Resultado
Permitir que qualquer visitante explore e use os fluxos do LoopBench sem cadastro ou chaves, com dados salvos no navegador e indicadores honestos de demonstração.

## Entregas
- Persistir entidades e alterações do MVP em localStorage, com inicialização compatível com SSR e recuperação segura de dados.
- Executar uma rodada demonstrativa determinística sobre as tarefas, calcular resultados, guardar run/trace e refletir a rodada nas telas.
- Preservar curadoria de falhas e conjuntos de treino, exportar somente exemplos revisados e da divisão de treino como JSONL real.
- Completar prévia local do laboratório, comparação de avaliação e relatórios sem alegar chamadas de modelo ou treinamento real.
- Adicionar um controle visível para restaurar os dados de exemplo e atualizar roadmap, documentação estrutural, testes e metadados das páginas tocadas.

## Limites explícitos
A persistência é local ao navegador e não sincroniza pessoas ou dispositivos. Sem serviço de agente/treino configurado, execuções e jobs são simulações identificadas como tal; nenhum modelo é chamado nem treinado.

## Detalhes técnicos
Usar React e TanStack Start existentes, manter leitura/escrita de localStorage em useEffect/handlers, conservar os tokens visuais e adicionar testes focados às regras de avaliação e exportação.
