package br.edu.matriculas;

import java.time.Instant;
import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

interface SemestreRepository extends MongoRepository<Semestre, String> {
    List<Semestre> findByFechadoFalseAndFimLessThanEqual(Instant agora);
}
