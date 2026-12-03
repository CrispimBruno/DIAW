package br.edu.matriculas;

import java.time.Instant;
import java.util.List;

public record ReciboCobranca(String protocolo, long revisao, Motivo motivo,
                             Instant emitidoEm, List<String> ofertaIds) {
    public enum Motivo { INSCRICAO, AJUSTE, CANCELAMENTO, FECHAMENTO }
}
