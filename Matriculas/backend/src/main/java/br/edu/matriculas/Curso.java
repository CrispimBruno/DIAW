package br.edu.matriculas;

import java.util.List;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.MongoId;

@Document("cursos")
public record Curso(@MongoId String id, String nome, int creditos, List<String> disciplinaIds) {}
