package br.edu.matriculas;

import java.util.List;

public record Inscricao(String alunoId, List<String> primeiras, List<String> alternativas) {}
