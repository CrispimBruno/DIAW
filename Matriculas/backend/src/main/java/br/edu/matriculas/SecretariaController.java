package br.edu.matriculas;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/secretaria")
class SecretariaController {
    static final String CODIGO = "[a-z0-9][a-z0-9._-]{1,31}";
    private final CatalogoService catalogo;
    private final MatriculasService matriculas;
    private final Visoes visoes;

    SecretariaController(CatalogoService catalogo, MatriculasService matriculas, Visoes visoes) {
        this.catalogo = catalogo;
        this.matriculas = matriculas;
        this.visoes = visoes;
    }

    @GetMapping("/catalogo")
    CatalogoDados catalogo() {
        return new CatalogoDados(catalogo.cursos(), catalogo.disciplinas(), catalogo.pessoas());
    }

    @PostMapping("/cursos")
    @ResponseStatus(HttpStatus.CREATED)
    Curso criarCurso(@Valid @RequestBody CursoEntrada dados) {
        return catalogo.salvar(dados.curso(dados.id()), false);
    }

    @PutMapping("/cursos/{id}")
    Curso editarCurso(@PathVariable String id, @Valid @RequestBody CursoEntrada dados) {
        exigirMesmoId(id, dados.id());
        return catalogo.salvar(dados.curso(id), true);
    }

    @PostMapping("/disciplinas")
    @ResponseStatus(HttpStatus.CREATED)
    Disciplina criarDisciplina(@Valid @RequestBody DisciplinaEntrada dados) {
        return catalogo.salvar(dados.disciplina(dados.id()), false);
    }

    @PutMapping("/disciplinas/{id}")
    Disciplina editarDisciplina(@PathVariable String id, @Valid @RequestBody DisciplinaEntrada dados) {
        exigirMesmoId(id, dados.id());
        return catalogo.salvar(dados.disciplina(id), true);
    }

    @PostMapping("/pessoas")
    @ResponseStatus(HttpStatus.CREATED)
    Usuario.Dados criarPessoa(@Valid @RequestBody PessoaEntrada dados) {
        return salvarPessoa(dados, false);
    }

    @PutMapping("/pessoas/{login}")
    Usuario.Dados editarPessoa(@PathVariable String login, @Valid @RequestBody PessoaEntrada dados) {
        exigirMesmoId(login, dados.login());
        return salvarPessoa(dados, true);
    }

    @GetMapping("/semestres")
    List<Visoes.SemestreDados> semestres(Principal principal) {
        return visoes.semestres(matriculas.semestres(), catalogo.usuario(principal.getName()));
    }

    @PostMapping("/semestres")
    @ResponseStatus(HttpStatus.CREATED)
    Visoes.SemestreDados gerarCurriculo(@Valid @RequestBody SemestreEntrada dados, Principal principal) {
        List<MatriculasService.OfertaNova> ofertas = dados.ofertas().stream()
                .map(item -> new MatriculasService.OfertaNova(item.disciplinaId(), item.professorId())).toList();
        Semestre semestre = matriculas.gerarCurriculo(dados.id(), dados.inicio(), dados.fim(), ofertas);
        return visoes.semestres(List.of(semestre), catalogo.usuario(principal.getName())).getFirst();
    }

    @PostMapping("/semestres/{id}/fechamento")
    Visoes.SemestreDados fechar(@PathVariable String id, Principal principal) {
        return visoes.semestres(List.of(matriculas.fechar(id)), catalogo.usuario(principal.getName())).getFirst();
    }

    @GetMapping("/semestres/{id}/cobrancas")
    List<CobrancaDados> cobrancas(@PathVariable String id) {
        return matriculas.semestre(id).inscricoes().stream()
                .map(inscricao -> new CobrancaDados(inscricao.alunoId(), inscricao.recibo()))
                .sorted(java.util.Comparator.comparing(CobrancaDados::alunoId)).toList();
    }

    private Usuario.Dados salvarPessoa(PessoaEntrada dados, boolean editar) {
        return catalogo.salvarPessoa(dados.login(), dados.nome().strip(), dados.perfil(),
                dados.cursoId(), dados.senha(), editar);
    }

    private static void exigirMesmoId(String id, String informado) {
        if (!id.equals(informado)) {
            throw ApiException.invalido("O identificador original é fixo.");
        }
    }

    record CatalogoDados(List<Curso> cursos, List<Disciplina> disciplinas, List<Usuario.Dados> pessoas) {}
    record CobrancaDados(String alunoId, ReciboCobranca recibo) {}

    record CursoEntrada(@NotBlank @Pattern(regexp = CODIGO) String id, @NotBlank @Size(max = 100) String nome,
                        @Positive int creditos, @NotEmpty List<@NotBlank @Pattern(regexp = CODIGO) String> disciplinaIds) {
        Curso curso(String id) {
            return new Curso(id, nome.strip(), creditos, disciplinaIds);
        }
    }

    record DisciplinaEntrada(@NotBlank @Pattern(regexp = CODIGO) String id, @NotBlank @Size(max = 100) String nome,
                             @Positive int creditos) {
        Disciplina disciplina(String id) {
            return new Disciplina(id, nome.strip(), creditos);
        }
    }

    record PessoaEntrada(@NotBlank @Pattern(regexp = CODIGO) String login, @NotBlank @Size(max = 100) String nome,
                         @NotNull Usuario.Perfil perfil, @Pattern(regexp = CODIGO) String cursoId, String senha) {}

    record OfertaEntrada(@NotBlank @Pattern(regexp = CODIGO) String disciplinaId,
                         @NotBlank @Pattern(regexp = CODIGO) String professorId) {}

    record SemestreEntrada(@NotBlank @Pattern(regexp = CODIGO) String id, @NotNull Instant inicio,
                           @NotNull Instant fim, @NotEmpty List<@NotNull @Valid OfertaEntrada> ofertas) {}
}
