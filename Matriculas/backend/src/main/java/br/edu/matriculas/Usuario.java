package br.edu.matriculas;

public record Usuario(String login, String nome, String senhaHash, Perfil perfil, String cursoId) {
    public enum Perfil { ALUNO, PROFESSOR, SECRETARIA }
}
