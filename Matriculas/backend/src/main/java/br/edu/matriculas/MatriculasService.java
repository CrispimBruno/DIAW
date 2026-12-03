package br.edu.matriculas;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Sort;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
class MatriculasService {
    private static final Logger LOG = LoggerFactory.getLogger(MatriculasService.class);
    private final SemestreRepository semestres;
    private final CatalogoService catalogo;
    private final SistemaCobrancas cobrancas;
    private final Clock relogio;

    MatriculasService(SemestreRepository semestres, CatalogoService catalogo,
                      SistemaCobrancas cobrancas, Clock relogio) {
        this.semestres = semestres;
        this.catalogo = catalogo;
        this.cobrancas = cobrancas;
        this.relogio = relogio;
    }

    Semestre gerarCurriculo(String id, Instant inicio, Instant fim, List<OfertaNova> propostas) {
        inicio = Instant.ofEpochMilli(inicio.toEpochMilli());
        fim = Instant.ofEpochMilli(fim.toEpochMilli());
        if (!inicio.isBefore(fim) || !fim.isAfter(relogio.instant())) {
            throw ApiException.invalido("O fim deve ser posterior ao início e estar no futuro.");
        }
        List<Curso> cursos = catalogo.cursos();
        Set<String> disciplinas = new HashSet<>();
        List<Oferta> ofertas = new ArrayList<>();
        for (OfertaNova proposta : propostas) {
            if (!disciplinas.add(proposta.disciplinaId())) {
                throw ApiException.invalido("Cada disciplina pode ter uma oferta neste semestre.");
            }
            catalogo.disciplina(proposta.disciplinaId());
            if (catalogo.usuario(proposta.professorId()).perfil() != Usuario.Perfil.PROFESSOR) {
                throw ApiException.invalido("Selecione um professor para cada oferta.");
            }
            List<String> elegiveis = cursos.stream()
                    .filter(curso -> curso.disciplinaIds().contains(proposta.disciplinaId()))
                    .map(Curso::id).toList();
            if (elegiveis.isEmpty()) {
                throw ApiException.invalido("Vincule a disciplina " + proposta.disciplinaId() + " a um curso.");
            }
            ofertas.add(new Oferta(proposta.disciplinaId(), proposta.disciplinaId(),
                    proposta.professorId(), elegiveis, Oferta.Estado.PREVISTA));
        }
        return semestres.insert(new Semestre(id, inicio, fim, false, List.copyOf(ofertas), List.of(), null));
    }

    List<Semestre> semestres() {
        return semestres.findAll(Sort.by(Sort.Direction.DESC, "inicio", "id"));
    }

    Semestre semestre(String id) {
        return semestres.findById(id).orElseThrow(() -> ApiException.inexistente("Semestre não encontrado."));
    }

    Inscricao inscrever(String semestreId, Usuario aluno, List<String> primeiras, List<String> alternativas) {
        validarEscolhas(primeiras, alternativas);
        Semestre salvo = atualizar(semestreId, (semestre, agora) -> {
            exigirPeriodo(semestre, agora);
            Inscricao anterior = inscricao(semestre, aluno.login());
            boolean nova = anterior == null || anterior.cancelada();
            if (!nova && anterior.primeiras().equals(primeiras) && anterior.alternativas().equals(alternativas)) {
                return semestre;
            }
            Map<String, Oferta> ofertas = semestre.ofertas().stream()
                    .collect(Collectors.toMap(Oferta::id, Function.identity()));
            for (String id : List.of(primeiras, alternativas).stream().flatMap(List::stream).toList()) {
                Oferta oferta = ofertas.get(id);
                if (oferta == null || !oferta.cursoIds().contains(aluno.cursoId())) {
                    throw ApiException.invalido("Oferta indisponível para o seu curso: " + id);
                }
            }
            Map<String, Integer> ocupacao = ocupacao(semestre, aluno.login());
            for (String id : primeiras) {
                if (ocupacao.getOrDefault(id, 0) >= Oferta.MAX_ALUNOS) {
                    throw ApiException.conflito("A oferta " + id + " atingiu 60 vagas.");
                }
            }
            ReciboCobranca recibo = notificar(semestre, aluno.login(), anterior,
                    nova ? ReciboCobranca.Motivo.INSCRICAO : ReciboCobranca.Motivo.AJUSTE, agora, primeiras);
            Inscricao inscricao = new Inscricao(aluno.login(), nova ? agora : anterior.inscritoEm(),
                    List.copyOf(primeiras), List.copyOf(alternativas), List.copyOf(primeiras), false, recibo);
            return substituir(semestre, inscricao);
        });
        return inscricao(salvo, aluno.login());
    }

    Inscricao cancelar(String semestreId, Usuario aluno) {
        Semestre salvo = atualizar(semestreId, (semestre, agora) -> {
            exigirPeriodo(semestre, agora);
            Inscricao anterior = inscricao(semestre, aluno.login());
            if (anterior == null) {
                throw ApiException.inexistente("Nenhuma inscrição para cancelar.");
            }
            if (anterior.cancelada()) {
                return semestre;
            }
            ReciboCobranca recibo = notificar(semestre, aluno.login(), anterior,
                    ReciboCobranca.Motivo.CANCELAMENTO, agora, List.of());
            return substituir(semestre, new Inscricao(aluno.login(), anterior.inscritoEm(),
                    List.of(), List.of(), List.of(), true, recibo));
        });
        return inscricao(salvo, aluno.login());
    }

    Semestre fechar(String semestreId) {
        return atualizar(semestreId, (semestre, agora) -> {
            if (semestre.fechado()) {
                return semestre;
            }
            if (agora.isBefore(semestre.fim())) {
                throw ApiException.conflito("Aguarde o fim do período para fechar o semestre.");
            }
            Map<String, Integer> ocupacao = ocupacao(semestre, null);
            List<Oferta> ofertas = semestre.ofertas().stream()
                    .map(oferta -> oferta.comEstado(ocupacao.getOrDefault(oferta.id(), 0) >= Oferta.MIN_ALUNOS
                            ? Oferta.Estado.ATIVA : Oferta.Estado.CANCELADA)).toList();
            Set<String> ativas = ofertas.stream().filter(oferta -> oferta.estado() == Oferta.Estado.ATIVA)
                    .map(Oferta::id).collect(Collectors.toSet());
            List<Inscricao> inscricoes = semestre.inscricoes().stream()
                    .sorted(Comparator.comparing(Inscricao::inscritoEm).thenComparing(Inscricao::alunoId))
                    .map(inscricao -> finalizar(semestre, inscricao, ativas, ocupacao, agora)).toList();
            return new Semestre(semestre.id(), semestre.inicio(), semestre.fim(), true,
                    ofertas, inscricoes, semestre.versao());
        });
    }

    @Scheduled(fixedDelayString = "${matriculas.fechamento-intervalo-ms:5000}")
    void fecharVencidos() {
        for (Semestre semestre : semestres.findByFechadoFalseAndFimLessThanEqual(relogio.instant())) {
            try {
                fechar(semestre.id());
            } catch (RuntimeException erro) {
                LOG.warn("Falha ao fechar o semestre {}. O agendador tentará novamente.", semestre.id(), erro);
            }
        }
    }

    List<Usuario.Dados> listarAlunos(String semestreId, String ofertaId, Usuario professor) {
        Semestre semestre = semestre(semestreId);
        Oferta oferta = semestre.ofertas().stream().filter(item -> item.id().equals(ofertaId)).findFirst()
                .orElseThrow(() -> ApiException.inexistente("Oferta não encontrada."));
        if (!oferta.professorId().equals(professor.login())) {
            throw ApiException.proibido("Esta oferta é de outro professor.");
        }
        List<String> ids = semestre.inscricoes().stream()
                .filter(item -> item.confirmadas().contains(ofertaId)).map(Inscricao::alunoId).toList();
        return catalogo.usuariosPorId(ids).values().stream()
                .map(Usuario::dados).sorted(Comparator.comparing(Usuario.Dados::nome)
                        .thenComparing(Usuario.Dados::login)).toList();
    }

    static Inscricao inscricao(Semestre semestre, String alunoId) {
        return semestre.inscricoes().stream().filter(item -> item.alunoId().equals(alunoId))
                .findFirst().orElse(null);
    }

    static Map<String, Integer> ocupacao(Semestre semestre, String excetoAluno) {
        Map<String, Integer> totais = new HashMap<>();
        for (Inscricao item : semestre.inscricoes()) {
            if (!item.alunoId().equals(excetoAluno)) {
                item.confirmadas().forEach(id -> totais.merge(id, 1, Integer::sum));
            }
        }
        return totais;
    }

    private Inscricao finalizar(Semestre semestre, Inscricao inscricao, Set<String> ativas,
                                Map<String, Integer> ocupacao, Instant agora) {
        if (inscricao.cancelada()) {
            return inscricao;
        }
        List<String> confirmadas = new ArrayList<>(inscricao.confirmadas().stream().filter(ativas::contains).toList());
        for (String id : inscricao.alternativas()) {
            if (confirmadas.size() < Inscricao.MAX_PRIMEIRAS && ativas.contains(id)
                    && ocupacao.getOrDefault(id, 0) < Oferta.MAX_ALUNOS) {
                confirmadas.add(id);
                ocupacao.merge(id, 1, Integer::sum);
            }
        }
        ReciboCobranca recibo = notificar(semestre, inscricao.alunoId(), inscricao,
                ReciboCobranca.Motivo.FECHAMENTO, agora, confirmadas);
        return new Inscricao(inscricao.alunoId(), inscricao.inscritoEm(), inscricao.primeiras(),
                inscricao.alternativas(), List.copyOf(confirmadas), false, recibo);
    }

    private ReciboCobranca notificar(Semestre semestre, String alunoId, Inscricao anterior,
                                     ReciboCobranca.Motivo motivo, Instant agora, List<String> confirmadas) {
        return cobrancas.notificar(semestre.id(), alunoId, anterior == null ? null : anterior.recibo(),
                motivo, agora, confirmadas);
    }

    private Semestre atualizar(String id, BiFunction<Semestre, Instant, Semestre> alterar) {
        for (int tentativa = 0; tentativa < 64; tentativa++) {
            Semestre atual = semestre(id);
            Semestre alterado = alterar.apply(atual, relogio.instant());
            if (alterado == atual) {
                return atual;
            }
            try {
                return semestres.save(alterado);
            } catch (OptimisticLockingFailureException conflito) {
                // Revalida prazo, vagas e escolhas com a versão vencedora.
            }
        }
        throw ApiException.conflito("O semestre está recebendo muitas alterações. Tente novamente.");
    }

    private static Semestre substituir(Semestre semestre, Inscricao inscricao) {
        List<Inscricao> todas = new ArrayList<>(semestre.inscricoes());
        todas.removeIf(item -> item.alunoId().equals(inscricao.alunoId()));
        todas.add(inscricao);
        return semestre.comInscricoes(todas);
    }

    private static void validarEscolhas(List<String> primeiras, List<String> alternativas) {
        if (primeiras.size() > Inscricao.MAX_PRIMEIRAS || alternativas.size() > Inscricao.MAX_ALTERNATIVAS) {
            throw ApiException.invalido("Escolha até 4 primeiras opções e até 2 alternativas.");
        }
        if (primeiras.isEmpty() && alternativas.isEmpty()) {
            throw ApiException.invalido("Selecione pelo menos uma oferta ou use o cancelamento.");
        }
        Set<String> escolhidas = new HashSet<>(primeiras);
        escolhidas.addAll(alternativas);
        if (escolhidas.size() != primeiras.size() + alternativas.size() || escolhidas.contains(null)) {
            throw ApiException.invalido("Cada oferta pode aparecer apenas uma vez na inscrição.");
        }
    }

    private static void exigirPeriodo(Semestre semestre, Instant agora) {
        if (!semestre.aceitaMatriculas(agora)) {
            throw ApiException.conflito("O semestre está fora do período de matrículas.");
        }
    }

    record OfertaNova(String disciplinaId, String professorId) {}
}
