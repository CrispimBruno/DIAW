package br.edu.matriculas;

import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SemestreTest {
    @Test
    void aceitaMatriculasDoInicioAteImediatamenteAntesDoFim() {
        Instant inicio = Instant.parse("2026-12-03T12:00:00Z");
        Instant fim = inicio.plusSeconds(3600);
        Semestre aberto = new Semestre("2026-2", inicio, fim, false, List.of(), List.of(), 0L);

        assertFalse(aberto.aceitaMatriculas(inicio.minusMillis(1)));
        assertTrue(aberto.aceitaMatriculas(inicio));
        assertTrue(aberto.aceitaMatriculas(fim.minusMillis(1)));
        assertFalse(aberto.aceitaMatriculas(fim));

        Semestre fechado = new Semestre("2026-2", inicio, fim, true, List.of(), List.of(), 1L);
        assertFalse(fechado.aceitaMatriculas(inicio.plusSeconds(1)));
    }
}
