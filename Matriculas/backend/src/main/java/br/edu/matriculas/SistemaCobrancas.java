package br.edu.matriculas;

import java.time.Instant;
import java.util.List;

interface SistemaCobrancas {
    ReciboCobranca notificar(String semestreId, String alunoId, ReciboCobranca anterior,
                            ReciboCobranca.Motivo motivo, Instant agora, List<String> ofertas);
}
