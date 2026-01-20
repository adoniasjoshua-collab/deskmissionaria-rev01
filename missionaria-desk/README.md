# MissionariaDesk

Painel estatico para acompanhar membros, visitantes, EBD, cultos e dizimos da Igreja Missionaria (Pr. Deusimar) em Canaa dos Carajas - PA.

## Estrutura

- frontend/ paginas do painel
- assets/css estilos base, identidade visual e dashboard
- assets/js scripts para carregar dados e atualizar as telas
- assets/data arquivos JSON com dados locais

## Uso local

1. Inicie um servidor estatico na raiz do projeto:
   python -m http.server 8000
2. Abra no navegador:
   http://localhost:8000/missionaria-desk/frontend/index.html

## Atualizacao de dados

Edite os arquivos em assets/data para atualizar o painel.

## Pronto para produção ✅

- Dados fictícios (demo) foram removidos do repositório e do comportamento da aplicação.
- Para limpar quaisquer dados de teste no seu navegador execute no Console do DevTools:

```js
// Para remover apenas registros de teste (demo) executados por versões antigas:
Object.keys(localStorage).forEach(k => {
  if (k.startsWith('md_history_')) {
    const arr = JSON.parse(localStorage.getItem(k) || '[]');
    const filtered = Array.isArray(arr) ? arr.filter(it => !(String(it.id || '').startsWith('demo'))) : arr;
    localStorage.setItem(k, JSON.stringify(filtered));
  }
  if (k.startsWith('md_demo_')) localStorage.removeItem(k);
});

// Ou simplesmente limpar tudo (cuidado: remove configurações e histórico legítimo):
// localStorage.clear();
```

- Note: The dashboard now runs a one-time cleanup that will remove demo entries and demo flags automatically when the page loads.

- Se quiser restaurar um conjunto de exemplo localmente, adicione registros manualmente em `assets/data` ou use o formulário no painel.

### Checklist de aceitação ✅
1. Abra `frontend/index.html` e verifique que o dashboard carrega sem erros e os cards mostram valores coerentes.
2. Em cada página (`membros`, `visitantes`, `cultos`, `ebd`, `dizimos`) realize: adicionar → salvar → editar → excluir (histórico) e confirme que os items aparecem/sumem do histórico e do dashboard.
3. Verifique que não há botões/links de "Restaurar demo" e que o console não reporta mensagens relacionadas a 'seed' ou 'demo'.
4. Se for necessário limpar dados de teste no seu navegador, siga a seção acima para remover apenas registros demo.


