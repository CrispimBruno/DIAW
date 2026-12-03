package br.edu.matriculas;

import java.time.Instant;
import java.util.List;

public record Semestre(String id, Instant inicio, Instant fim, List<Oferta> ofertas) {
    boolean aceitaMatriculas(Instant agora) {
        throw new UnsupportedOperationException();
    }
}
