package br.edu.matriculas;

import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.MongoId;

@Document("usuarios")
public record Usuario(@MongoId String login, String nome, String senhaHash, Perfil perfil, String cursoId) {
    public enum Perfil { ALUNO, PROFESSOR, SECRETARIA }

    public record Dados(String login, String nome, Perfil perfil, String cursoId) {}

    Dados dados() {
        return new Dados(login, nome, perfil, cursoId);
    }
}
