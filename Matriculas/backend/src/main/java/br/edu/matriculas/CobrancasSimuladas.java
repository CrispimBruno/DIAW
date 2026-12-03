package br.edu.matriculas;

import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
class CobrancasSimuladas implements SistemaCobrancas {
    @Override
    public ReciboCobranca notificar(String semestreId, String alunoId, ReciboCobranca anterior,
                                  ReciboCobranca.Motivo motivo, Instant agora, List<String> ofertas) {
        long revisao = anterior == null ? 1 : anterior.revisao() + 1;
        return new ReciboCobranca(semestreId + "/" + alunoId + "/" + revisao,
                revisao, motivo, agora, List.copyOf(ofertas));
    }
}
