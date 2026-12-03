package br.edu.matriculas;

import java.security.Principal;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/professor/semestres")
class ProfessorController {
    private final MatriculasService matriculas;
    private final CatalogoService catalogo;
    private final Visoes visoes;

    ProfessorController(MatriculasService matriculas, CatalogoService catalogo, Visoes visoes) {
        this.matriculas = matriculas;
        this.catalogo = catalogo;
        this.visoes = visoes;
    }

    @GetMapping
    List<Visoes.SemestreDados> semestres(Principal principal) {
        return visoes.semestres(matriculas.semestres(), catalogo.usuario(principal.getName()));
    }

    @GetMapping("/{id}/ofertas/{ofertaId}/alunos")
    List<Usuario.Dados> alunos(@PathVariable String id, @PathVariable String ofertaId, Principal principal) {
        return matriculas.listarAlunos(id, ofertaId, catalogo.usuario(principal.getName()));
    }
}
