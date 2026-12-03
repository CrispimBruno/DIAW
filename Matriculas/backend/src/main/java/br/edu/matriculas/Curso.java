package br.edu.matriculas;

import java.util.List;

public record Curso(String id, String nome, int creditos, List<String> disciplinaIds) {}
