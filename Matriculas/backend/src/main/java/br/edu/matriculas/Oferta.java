package br.edu.matriculas;

import java.util.List;

public record Oferta(String id, String disciplinaId, String professorId, List<String> cursoIds, Estado estado) {
    public static final int MAX_ALUNOS = 60;
    public static final int MIN_ALUNOS = 3;
    public enum Estado { PREVISTA, ATIVA, CANCELADA }

    Oferta comEstado(Estado novo) {
        return new Oferta(id, disciplinaId, professorId, cursoIds, novo);
    }
}
