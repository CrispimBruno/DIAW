package br.edu.matriculas;

public record Oferta(String id, String disciplinaId, String professorId, Estado estado) {
    public enum Estado { PREVISTA, ATIVA, CANCELADA }
}
