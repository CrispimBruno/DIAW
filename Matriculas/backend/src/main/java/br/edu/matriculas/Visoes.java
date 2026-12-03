package br.edu.matriculas;

import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.List;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

@Component
class Visoes {
    private final Clock relogio;
    private final CatalogoService catalogo;

    Visoes(Clock relogio, CatalogoService catalogo) {
        this.relogio = relogio;
        this.catalogo = catalogo;
    }

    List<SemestreDados> semestres(List<Semestre> semestres, Usuario usuario) {
        Map<String, Disciplina> disciplinas = catalogo.disciplinas().stream()
                .collect(Collectors.toMap(Disciplina::id, Function.identity()));
        List<String> professorIds = semestres.stream().flatMap(semestre -> semestre.ofertas().stream())
                .map(Oferta::professorId).distinct().toList();
        Map<String, Usuario> professores = catalogo.usuariosPorId(professorIds);
        Predicate<Oferta> visivel = switch (usuario.perfil()) {
            case ALUNO -> oferta -> oferta.cursoIds().contains(usuario.cursoId());
            case PROFESSOR -> oferta -> oferta.professorId().equals(usuario.login());
            case SECRETARIA -> oferta -> true;
        };
        Instant agora = relogio.instant();
        return semestres.stream().map(semestre -> {
            Map<String, Integer> ocupacao = MatriculasService.ocupacao(semestre, null);
            List<OfertaDados> ofertas = semestre.ofertas().stream().filter(visivel).map(oferta -> {
                Disciplina disciplina = disciplinas.get(oferta.disciplinaId());
                int matriculados = ocupacao.getOrDefault(oferta.id(), 0);
                return new OfertaDados(oferta.id(), disciplina.nome(), disciplina.creditos(),
                        professores.get(oferta.professorId()).nome(), oferta.estado(), matriculados,
                        Oferta.MAX_ALUNOS - matriculados);
            }).toList();
            return new SemestreDados(semestre.id(), semestre.inicio(), semestre.fim(), estado(semestre, agora), ofertas);
        }).filter(semestre -> usuario.perfil() == Usuario.Perfil.SECRETARIA || !semestre.ofertas().isEmpty()).toList();
    }

    private String estado(Semestre semestre, Instant agora) {
        if (semestre.fechado()) {
            return "FECHADO";
        }
        if (agora.isBefore(semestre.inicio())) {
            return "PROGRAMADO";
        }
        return semestre.aceitaMatriculas(agora) ? "ABERTO" : "AGUARDANDO_FECHAMENTO";
    }

    record SemestreDados(String id, Instant inicio, Instant fim, String estado, List<OfertaDados> ofertas) {}
    record OfertaDados(String id, String nome, int creditos, String professor, Oferta.Estado estado,
                       int matriculados, int vagas) {}
}
