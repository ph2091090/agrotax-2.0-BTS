# Roteiro de apresentação — AgroTax

Sugestão de 8 a 10 minutos. Tenha os dois caminhos prontos: **online** (se a API estiver no ar) e **local**
(sempre funciona). Em 03/12/2026 a demo do Render abriu o site, mas `/api/saude` respondeu 404; por isso
o roteiro começa pelo modo local e mostra o diagnóstico no final.

## Antes de começar (2 minutos)

```bash
cd API
npm install
npm run banco
npm start
```

Abra `http://localhost:3000`. Se preferir, use `./iniciar.sh` (Linux/macOS) ou `iniciar.bat` (Windows),
que fazem os três passos e abrem o navegador.

## 1. UI e UX (2 min)

1. Mostre o **tema claro/escuro** no botão do topo.
2. Reduza a janela para ~375 px: menu compacto, cartões empilhados e nenhuma rolagem horizontal.
3. Role até **Calculadora**, escolha **Soja em grão**, valor `100000`, regime **Produtor Rural PF**,
   operação **Venda** e clique em **Calcular tributos**.
4. Destaque o total **R$ 13.500,00**, a carga **13,5%**, o valor líquido, cada tributo e o aviso
   “Estimativa — confirme com um contador”.
5. Clique em **Baixar CSV**, **Imprimir/PDF** e **Copiar** para mostrar a saída do resultado.
6. Mostre o **Guia fiscal**: cartões dos 6 tributos e a tabela de regras.

## 2. Tradução (1 min)

1. Troque o idioma para **Español** no topo.
2. Mostre que menu, formulário, resultado, guia e mensagens acompanham o idioma.
3. Volte para **Português**.

## 3. Portabilidade (2 min)

1. Mostre que o site e a API rodam na **mesma URL** (`http://localhost:3000`).
2. Abra `API/.env.example`: porta, banco, CORS, token e retenção são configuração, não código.
3. Cite os três caminhos: **um clique**, **manual** e **Docker** (`03-portabilidade/`).
4. Rode `GET /api/saude` no navegador ou `curl http://localhost:3000/api/saude` e mostre `status: ok`.
5. Se quiser demonstrar o app desktop: `AGROTAX_URL=http://localhost:3000 npm --prefix app run linux`.

## 4. Registro de acesso e dados (2 min)

1. Defina `TOKEN_ADMIN` no `API/.env` e reinicie.
2. Navegue um pouco pelo site e faça uma simulação.
3. Abra `http://localhost:3000/admin.html`, informe o token e mostre os números, os acessos recentes e os
   botões de exportação CSV.
4. Explique a privacidade: o IP **não** é guardado, só um hash com sal; retenção padrão de 90 dias.

## 5. Banco, testes e transparência (1 min)

1. Mostre a mensagem do `npm run banco`: **5 produtos, 12 regras**.
2. Mostre que os produtos e as regras vêm do banco (`GET /api/produtos`, `GET /api/regras`), não de dados
   fixos no JavaScript.
3. Cite os resultados: **37/37** subtests da API, **15/15** dos aplicativos e **11/11** de interface
   (detalhes em `documento/RELATORIO_DE_TESTES.md`).
4. Se a demo online estiver com a API 404, mostre o diagnóstico e diga que o código local está aprovado;
   o `render.yaml` documenta a configuração necessária.

## Perguntas prováveis

| Pergunta | Resposta curta |
|---|---|
| “As alíquotas são reais?” | São exemplos de demonstração, revisáveis no banco; o site avisa para validar com contador. |
| “Onde muda uma alíquota?” | Em `regras_tributarias`, com `vigente_desde`/`vigente_ate`; não se edita o código. |
| “Por que SQLite?” | Arquivo único, sem instalar servidor; backup/restauração simples. Em escala, migrar para PostgreSQL. |
| “O que acontece se o banco estiver vazio?” | O site mostra uma mensagem de configuração e não inventa dados. |
| “Os dados sobrevivem ao deploy?” | Só com disco persistente no Render (`/var/data`); no plano gratuito o disco é efêmero. |
| “O app é o mesmo site?” | Sim: os clientes Electron/Capacitor reaproveitam a mesma URL/API. |
| “O que não foi testado?” | Instaladores Windows, Docker e o redeploy no Render; declarado no relatório. |
