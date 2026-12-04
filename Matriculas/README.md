# Sistema de Matrículas

Portal acadêmico para gerar currículos semestrais, inscrever alunos, consultar turmas e acompanhar as notificações de cobrança do semestre. A secretaria administra o catálogo, o aluno escolhe suas disciplinas e o professor consulta suas listas de matriculados.

## Status do projeto

O protótipo está implementado. Os testes de integração usaram MongoDB 8.0.13 local com dados fictícios. A validação no MongoDB Atlas depende de uma URI autorizada. Os modelos são mantidos em duas versões, com a primeira registrada no commit `9f1b67b` junto com os stubs Spring Boot.

## Índice

- [Links úteis](#links-úteis)
- [Funcionalidades e histórias de usuário](#funcionalidades-e-histórias-de-usuário)
- [Regras de negócio](#regras-de-negócio)
- [Tecnologias](#tecnologias)
- [Arquitetura e evolução dos modelos](#arquitetura-e-evolução-dos-modelos)
- [Instalação e execução](#instalação-e-execução)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Demonstração e apresentação](#demonstração-e-apresentação)
- [Testes](#testes)
- [Publicação e Canvas](#publicação-e-canvas)
- [Documentação utilizada](#documentação-utilizada)

## Links úteis

- Portal local em [127.0.0.1:5173](http://127.0.0.1:5173).
- [Repositório GitHub](https://github.com/CrispimBruno/DIAW).
- [Modelos UML](#diagramas-versionados).

## Funcionalidades e histórias de usuário

Os identificadores abaixo são os mesmos dos diagramas. O UC09 foi explicitado na v2 para demonstrar a integração.

| História de usuário | Caso de uso | Critérios de aceitação |
| --- | --- | --- |
| Como aluno, professor ou secretaria, quero entrar com usuário e senha para acessar minhas funções. | UC01 | Senha incorreta retorna 401. A API aplica o perfil em cada rota e devolve 403 em tentativas de acessar outro perfil. A resposta de login omite o hash da senha. |
| Como secretaria, quero cadastrar e editar cursos, disciplinas, professores e alunos para preparar o semestre. | UC02 | Cursos têm nome, créditos positivos e uma ou mais disciplinas válidas. Disciplinas têm código, nome e créditos. Alunos têm curso e professores têm conta própria. A edição preserva o identificador. |
| Como secretaria, quero gerar o currículo do semestre para definir suas ofertas. | UC03 | O semestre tem um intervalo válido. Cada oferta associa uma disciplina do catálogo a um professor, identifica os cursos elegíveis e pertence a um único semestre. Vagas e inscrições de semestres diferentes são independentes. |
| Como aluno, quero registrar até quatro primeiras opções e até duas alternativas em ordem de preferência. | UC04 | A API aceita quatro primeiras e duas alternativas, rejeita uma quinta primeira ou terceira alternativa, bloqueia duplicidades e aceita alterações só durante o período. A 60ª matrícula ocupa a última vaga. Em uma disputa, o pedido excedente é recusado. |
| Como aluno, quero remover escolhas ou cancelar minha inscrição para liberar vagas. | UC05 | O aluno atua sobre a própria inscrição no período. Remover uma primeira opção ou cancelar toda a inscrição libera a vaga e atualiza a cobrança simulada. Depois do fim, ambas as operações são bloqueadas. |
| Como secretaria, quero que o período seja fechado para saber quais turmas funcionarão. | UC06 | Após o fim, ofertas com até dois matriculados são canceladas e ofertas com três ou mais ficam ativas. Alternativas são processadas após essa classificação e respeitam a capacidade. Repetir o fechamento preserva o resultado. |
| Como professor, quero consultar a lista de alunos de cada oferta que leciono. | UC07 | A lista mostra quem está efetivamente matriculado para a oferta e o semestre selecionados. Solicitar a lista de outro professor retorna 403. |
| Como sistema de cobranças, quero receber as disciplinas confirmadas de cada aluno por semestre. | UC08 | Salvar a inscrição gera um protocolo de cobrança simulada. Mudanças e fechamento geram uma nova revisão quando aplicável. Um cancelamento integral gera uma lista vazia. Repetir uma operação idêntica mantém o protocolo. |
| Como aluno ou secretaria, quero consultar a última notificação para conferir o estado da cobrança. | UC09 | O aluno vê o próprio recibo. A secretaria pode consultar os últimos recibos por semestre. Cada recibo exibe protocolo, motivo, ofertas comunicadas e horário. |

## Regras de negócio

**Currículo.** A secretaria cria uma oferta por disciplina no semestre e escolhe um professor por oferta. O professor pode lecionar várias ofertas. Os cursos elegíveis são copiados do catálogo ao gerar o currículo. Alterar a composição de um curso afeta os próximos currículos. Os códigos, o perfil e o curso da conta de aluno são fixos após o cadastro. Os nomes e as senhas das contas geridas pela secretaria podem ser editados.

**Período e primeiras opções.** O início é inclusivo e o fim é exclusivo. A interface converte a data e hora local para um instante UTC, e o back-end usa seu próprio relógio para validar qualquer escrita. Salvar até quatro primeiras opções confirma as vagas imediatamente. Ao atingir 60, a oferta aparece como lotada e novas primeiras opções são recusadas. A edição salva o conjunto inteiro ou retorna erro sem alterá-lo. Retirar uma opção ou cancelar a inscrição reabre a vaga enquanto o período estiver vigente.

**Confirmação no portal.** Após salvar a inscrição, o portal mostra a confirmação. Se a API recusar a operação, o portal exibe a mensagem de erro na tela de matrícula.

**Alternativas.** As duas opções optativas são armazenadas em ordem e podem ser indicadas mesmo em ofertas lotadas no momento da inscrição. Elas não reservam vaga durante o período. No fechamento, a classificação das turmas usa somente as primeiras opções confirmadas. As primeiras opções de turmas canceladas são retiradas das confirmações. Para cada inscrição vigente, o sistema verifica as alternativas na ordem indicada e preenche espaços até quatro disciplinas confirmadas, somente em turmas ativas com vaga. Inscrições são processadas pela data da primeira submissão vigente e, em empate, pelo login. Cancelar e se inscrever de novo cria uma nova posição nessa ordem. Uma inscrição com apenas alternativas pode receber vagas no fechamento.

**Cobrança.** O ator externo é representado por `SistemaCobrancas`. Como não foi fornecido um serviço ou contrato, `CobrancasSimuladas` cria um recibo consultável no portal junto com a gravação da inscrição. A primeira gravação comunica as primeiras opções confirmadas, inclusive uma lista vazia quando só há alternativas. Alterações enviam um novo retrato completo, cancelamento integral envia uma lista vazia e fechamento consolida as ofertas ativas e promovidas. O último recibo, identificado por semestre, aluno e revisão, substitui o anterior. O protótipo não movimenta valores. Uma futura integração externa exigirá entrega idempotente após a confirmação da escrita, com tratamento de reenvios.

## Tecnologias

| Camada | Ferramentas |
| --- | --- |
| Front-end | React 19, JavaScript, CSS, Vite 7 e npm |
| Back-end | Java JDK 25, Spring Boot 4.0.10, Spring MVC, Spring Security, Bean Validation e Apache Maven |
| Persistência | MongoDB Atlas, driver síncrono e Spring Data MongoDB |
| Modelagem | PlantUML com fontes e versões SVG |
| Verificação | Script Node.js que chama a API HTTP, simula sessões e usa dados fictícios |

## Arquitetura e evolução dos modelos

O portal React usa a API REST via proxy `/api` do Vite no desenvolvimento e na prévia local. O Spring Security autentica com usuário e senha, confere BCrypt, cria sessão HTTP e protege escritas com CSRF. Os controladores aplicam as rotas por perfil, validam as entradas e usam DTOs para retornar apenas os campos permitidos. O aluno e o professor são identificados pela sessão. `Visoes` monta o catálogo de ofertas visíveis para cada perfil.

`CatalogoService` mantém `usuarios`, `cursos` e `disciplinas`. `MatriculasService` governa a coleção `semestres`. Cada documento do semestre embute suas ofertas, inscrições e últimos recibos. O Spring Data grava o documento apenas se a versão lida ainda for a vigente. Em caso de concorrência, o serviço relê o documento e reaplica as regras de prazo e ocupação. Assim a inscrição, a lista de confirmados e o recibo mudam juntos. O agendador verifica semestres vencidos a cada cinco segundos com o mesmo fechamento idempotente disponível à secretaria. O armazenamento de um semestre em um documento foi escolhido para a escala do protótipo e está sujeito ao limite de tamanho de documento do MongoDB.

### Diagramas versionados

| Modelo | v1 · análise e stubs | v2 · implementação final |
| --- | --- | --- |
| Casos de uso | [Visualizar](docs/modelos/v1/casos-de-uso.svg) · [Fonte](docs/modelos/v1/casos-de-uso.puml) | [Visualizar](docs/modelos/v2/casos-de-uso.svg) · [Fonte](docs/modelos/v2/casos-de-uso.puml) |
| Classes | [Visualizar](docs/modelos/v1/classes.svg) · [Fonte](docs/modelos/v1/classes.puml) | [Visualizar](docs/modelos/v2/classes.svg) · [Fonte](docs/modelos/v2/classes.puml) |
| Arquitetura | [Visualizar](docs/modelos/v1/arquitetura.svg) · [Fonte](docs/modelos/v1/arquitetura.puml) | [Visualizar](docs/modelos/v2/arquitetura.svg) · [Fonte](docs/modelos/v2/arquitetura.puml) |

| Área | Alteração da v1 para a v2 | Motivo |
| --- | --- | --- |
| Casos de uso | A v2 detalha a ordenação das alternativas, o fechamento interno agendado, as notificações em alterações e a consulta de recibo. | Representar as regras assumidas e tornar o resultado demonstrável pelos perfis. |
| Classes | `Semestre` passa a compor `Inscricao` e ganha `fechado` e `versao`. `Oferta` ganha elegibilidade por curso. `Inscricao` distingue indicações de confirmações e contém `ReciboCobranca`. | Preservar a seleção e a ocupação na mesma escrita, manter o vínculo de curso de cada oferta e registrar protocolo e revisão. |
| Arquitetura | A v2 mostra o proxy Vite, sessão e CSRF, serviços separados por responsabilidade, repositórios, agendador e adaptador de cobrança simulada. | Mapear componentes executáveis e explicitar a disponibilidade da cobrança no protótipo. |

A v2 reflete as mudanças feitas durante a implementação. Até a entrega local, ainda não havia feedback de aula disponível.

## Instalação e execução

### Pré-requisitos

- JDK **25**, Apache Maven **3.9+**, Node.js **22.12+** e npm.
- Cluster no Atlas, usuário de banco com permissão `readWrite` no banco do projeto e o IP da máquina autorizado no projeto Atlas.

### Variáveis de ambiente

Na pasta `Matriculas`, já existe um `.env` local em branco quando preparado no workspace. Em um clone novo, copie `.env.example` para `.env`.

```powershell
Copy-Item .env.example .env
```

| Variável | Valor |
| --- | --- |
| `MONGODB_URI` | URI fornecida pelo Atlas em **Connect → Drivers**, com credenciais do usuário de banco e o nome do banco depois de `mongodb.net/`. Use a opção `w=majority` do Atlas. Se a senha contiver caracteres reservados da URI, aplique percent-encoding nela. |
| `SECRETARIA_SENHA` | Senha inicial da conta `secretaria`, com pelo menos 8 caracteres e até 72 bytes em UTF-8. Serve para criar a conta quando ela ainda não existe. |

O Spring Boot lê as variáveis do ambiente ou do `.env` local. O Git ignora esse arquivo. Opcionalmente, `SERVER_ADDRESS` controla o endereço de escuta do back-end, por padrão `127.0.0.1`, e `SESSION_COOKIE_SECURE=true` restringe o cookie a HTTPS numa implantação com TLS.

### Como executar

Terminal 1, a partir de `Matriculas`:

```powershell
cd backend
mvn spring-boot:run
```

Terminal 2, a partir de `Matriculas`:

```powershell
cd frontend
npm ci
npm run dev
```

Abra [127.0.0.1:5173](http://127.0.0.1:5173) e entre primeiro como `secretaria`. O back-end recebe o tráfego por `127.0.0.1:8080`. Para gerar os artefatos, execute `mvn package` em `backend` e `npm run build` em `frontend`. A prévia do build usa `npm run preview` com o back-end em execução. Para hospedar a aplicação, sirva a pasta `frontend/dist` e encaminhe `/api` para o Spring Boot na mesma origem.

### Contas de demonstração

Para entrar, informe um dos usuários abaixo e a senha pública de demonstração `1q2w3e4r`.

| Usuário | Perfil |
| --- | --- |
| `aramuni` | Professor |
| `aluno` | Aluno |
| `secretaria` | Secretaria |

## Estrutura de pastas

```text
Matriculas/
├── backend/                  Aplicação Spring Boot e pom.xml
├── frontend/                 Portal React, Vite e lockfile do npm
├── docs/modelos/
│   ├── v1/                   Diagramas iniciais
│   └── v2/                   Diagramas finais
├── scripts/verificar.mjs     Verificação de integração
├── .env.example             Campos de configuração
└── README.md
```

## Demonstração e apresentação

1. **Secretaria.** Cadastre três disciplinas, um curso que as reúna, um professor e quatro alunos. Gere um currículo associando as ofertas ao professor. Defina o início no passado e o fim alguns minutos à frente para demonstrar o fechamento na mesma sessão.
2. **Aluno.** Escolha a primeira oferta para os alunos 1, 2 e 3. Escolha a segunda oferta para os alunos 1 e 4. O aluno 4 deve indicar a primeira oferta também como alternativa. Mostre os tipos de escolha, as vagas e o recibo. Ao incluir e remover a terceira oferta, é possível mostrar o ajuste sem interferir nas duas primeiras turmas.
3. **Professor.** Entre com a conta docente, selecione o semestre e abra a lista da disciplina. Compare a lista antes e depois do fechamento.
4. **Fechamento.** Após o fim do período, aguarde o agendador e clique em **Atualizar**. Mostre o cancelamento da turma com duas pessoas, a ativação da turma com três, uma alternativa promovida e o recibo final. Use o script de verificação para demonstrar 4+2 e a disputa pela última vaga.
5. **Evolução.** Abra a v1 e a v2 lado a lado. Mostre `Semestre`, `Inscricao` e `ReciboCobranca` no diagrama de classes, depois aponte para a escrita versionada em `MatriculasService` e a simulação no diagrama de arquitetura.

### Revisão dos critérios do laboratório (5 pontos)

| Critério | Evidência na entrega |
| --- | --- |
| Adequação aos requisitos | Histórias UC01–UC09, fluxos dos três perfis e verificação dos limites, período, cancelamento e cobrança. |
| Alinhamento entre classes, arquitetura e código | A v2 identifica os componentes Java, as coleções MongoDB, o cliente React e o adaptador de cobrança. |
| Atualização dos modelos conforme a evolução | Fontes e SVGs da v1 e v2, commit anterior à implementação e descrição das alterações. Feedback de aula pode originar uma nova versão. |

## Testes

A partir de `Matriculas`, com o back-end já apontando para um **banco separado de teste**, disponibilize `SECRETARIA_SENHA` no ambiente do terminal e execute:

```powershell
node scripts/verificar.mjs
```

O script cria registros com prefixo `qa-` e imprime o prefixo daquela execução. Com `MATRICULAS_TESTE_URL=http://127.0.0.1:5173`, também é possível percorrer o proxy do Vite.

| Verificação executada | Resultado |
| --- | --- |
| `mvn package` e `mvn test` com JDK 25 | Empacotamento concluído. O teste unitário dos limites exatos de início e fim passou. |
| `npm run build` | Build Vite concluído. A prévia local respondeu HTTP 200. |
| Interface React em DOM emulado com o proxy Vite | Secretaria gerou currículo, aluna se inscreveu e cancelou, professora consultou a lista e secretaria consultou o recibo. A conferência visual em navegador ficou pendente por indisponibilidade da aba dedicada. |
| Login dos três perfis, credencial inválida, permissões, CSRF e logout | Passaram via HTTP com MongoDB local. |
| Cadastro e edição, geração de ofertas, consulta do próprio aluno e lista do professor | Passaram via HTTP, incluindo recusa a outro professor. |
| 4 primeiras e 2 alternativas, excesso, duplicatas e oferta inexistente | Valores máximos aceitos. Pedidos inválidos recusados. |
| 60ª e 61ª inscrições simultâneas | Uma aceita, outra recusada. A lista permaneceu com 60 alunos. O cancelamento permitiu reocupar a vaga. |
| Prazo, cancelamento integral e parcial e reenvio idêntico | Operações dentro do período aceitas. Antes do início e após o fim, escritas recusadas. |
| Fechamento com 2 e 3 matriculados, prioridade das alternativas e simulação de cobrança | Turma com 2 cancelada, turma com 3 ativa, alternativa promovida e último recibo conferido. |
| PlantUML | As seis fontes foram renderizadas em SVG e os 12 links de modelos no README foram conferidos. |
| MongoDB Atlas | Aguardando configuração da URI e do acesso ao cluster. |

## Publicação e Canvas

O remoto configurado para o projeto é [CrispimBruno/DIAW](https://github.com/CrispimBruno/DIAW). Após autorizar e publicar os commits no GitHub, envie no Canvas a [URL do projeto na pasta Matriculas](https://github.com/CrispimBruno/DIAW/tree/main/Matriculas). Se o campo exigir a URL do repositório, use o link raiz e indique `Matriculas` como a pasta da entrega.

## Documentação utilizada

- [Template de README da disciplina](https://github.com/joaopauloaramuni/desenvolvimento-e-integracao-de-aplicacoes-web/blob/main/TEMPLATES/template_README.md)
- [Spring Boot 4.0](https://docs.spring.io/spring-boot/4.0/reference/)
- [Vite](https://vite.dev/guide/)
- [Conexão com MongoDB Atlas](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/)
- [Atomicidade de operações no MongoDB](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/)
