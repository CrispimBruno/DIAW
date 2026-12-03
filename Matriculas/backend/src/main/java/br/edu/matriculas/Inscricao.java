package br.edu.matriculas;

import java.time.Instant;
import java.util.List;

public record Inscricao(String alunoId, Instant inscritoEm, List<String> primeiras, List<String> alternativas,
                        List<String> confirmadas, boolean cancelada, ReciboCobranca recibo) {
    public static final int MAX_PRIMEIRAS = 4;
    public static final int MAX_ALTERNATIVAS = 2;
}
