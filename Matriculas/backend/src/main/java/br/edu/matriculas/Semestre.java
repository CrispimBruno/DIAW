package br.edu.matriculas;

import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Version;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.MongoId;

@Document("semestres")
public record Semestre(@MongoId String id, Instant inicio, Instant fim, boolean fechado,
                       List<Oferta> ofertas, List<Inscricao> inscricoes, @Version Long versao) {
    boolean aceitaMatriculas(Instant agora) {
        return !fechado && !agora.isBefore(inicio) && agora.isBefore(fim);
    }

    Semestre comInscricoes(List<Inscricao> inscricoes) {
        return new Semestre(id, inicio, fim, fechado, ofertas, List.copyOf(inscricoes), versao);
    }
}
