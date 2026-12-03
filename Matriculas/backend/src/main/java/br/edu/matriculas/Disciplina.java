package br.edu.matriculas;

import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.MongoId;

@Document("disciplinas")
public record Disciplina(@MongoId String id, String nome, int creditos) {}
