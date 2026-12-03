# Sistema de Matrículas

Protótipo acadêmico para gerenciar currículos e inscrições semestrais.

## Modelo de análise e projeto estrutural

- [Casos de uso](docs/modelos/v1/casos-de-uso.puml)
- [Classes](docs/modelos/v1/classes.puml)
- [Arquitetura](docs/modelos/v1/arquitetura.puml)

## Histórias de usuário

| História | Caso de uso | Critério de aceitação |
| --- | --- | --- |
| Como usuário, quero entrar com meu login e senha. | UC01 | Cada perfil acessa apenas suas funções. |
| Como secretaria, quero manter cursos, disciplinas e pessoas. | UC02 | O catálogo guarda nome, créditos e as disciplinas de cada curso. |
| Como secretaria, quero gerar o currículo do semestre. | UC03 | Cada oferta aponta para uma disciplina, um professor e o semestre. |
| Como aluno, quero escolher primeiras opções e alternativas. | UC04 | A API aceita até quatro primeiras e duas alternativas por aluno no período e até 60 matriculados por oferta. |
| Como aluno, quero cancelar minhas matrículas. | UC05 | A API só permite cancelar inscrições próprias no período. |
| Como secretaria, quero fechar o período. | UC06 | Ofertas com até dois matriculados são canceladas e ofertas com três ou mais ficam ativas. |
| Como professor, quero ver a lista das minhas turmas. | UC07 | A API exibe alunos apenas das ofertas ministradas pelo professor. |
| Como sistema de cobranças, quero receber o resultado da inscrição. | UC08 | Uma inscrição salva emite uma notificação identificada por aluno e semestre. |
