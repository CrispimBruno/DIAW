package br.edu.matriculas;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.security.Principal;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/aluno/semestres")
class AlunoController {
    private final MatriculasService matriculas;
    private final CatalogoService catalogo;
    private final Visoes visoes;

    AlunoController(MatriculasService matriculas, CatalogoService catalogo, Visoes visoes) {
        this.matriculas = matriculas;
        this.catalogo = catalogo;
        this.visoes = visoes;
    }

    @GetMapping
    List<Visoes.SemestreDados> semestres(Principal principal) {
        return visoes.semestres(matriculas.semestres(), catalogo.usuario(principal.getName()));
    }

    @GetMapping("/{id}/inscricao")
    MinhaInscricao minhaInscricao(@PathVariable String id, Principal principal) {
        return new MinhaInscricao(MatriculasService.inscricao(matriculas.semestre(id), principal.getName()));
    }

    @PutMapping("/{id}/inscricao")
    Inscricao inscrever(@PathVariable String id, @Valid @RequestBody Escolhas dados, Principal principal) {
        return matriculas.inscrever(id, catalogo.usuario(principal.getName()), dados.primeiras(), dados.alternativas());
    }

    @DeleteMapping("/{id}/inscricao")
    Inscricao cancelar(@PathVariable String id, Principal principal) {
        return matriculas.cancelar(id, catalogo.usuario(principal.getName()));
    }

    record MinhaInscricao(Inscricao inscricao) {}

    record Escolhas(@NotNull List<@NotBlank @Pattern(regexp = SecretariaController.CODIGO) String> primeiras,
                    @NotNull List<@NotBlank @Pattern(regexp = SecretariaController.CODIGO) String> alternativas) {}
}
