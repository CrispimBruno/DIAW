package br.edu.matriculas;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
class CatalogoService {
    private final MongoTemplate mongo;
    private final UsuarioRepository usuarios;
    private final PasswordEncoder senhas;

    CatalogoService(MongoTemplate mongo, UsuarioRepository usuarios, PasswordEncoder senhas) {
        this.mongo = mongo;
        this.usuarios = usuarios;
        this.senhas = senhas;
    }

    List<Curso> cursos() {
        return mongo.findAll(Curso.class).stream().sorted(Comparator.comparing(Curso::nome)).toList();
    }

    List<Disciplina> disciplinas() {
        return mongo.findAll(Disciplina.class).stream().sorted(Comparator.comparing(Disciplina::nome)).toList();
    }

    List<Usuario.Dados> pessoas() {
        return usuarios.findAll(Sort.by("nome")).stream()
                .filter(usuario -> usuario.perfil() != Usuario.Perfil.SECRETARIA)
                .map(Usuario::dados).toList();
    }

    Curso salvar(Curso curso, boolean editar) {
        if (curso.disciplinaIds().stream().distinct().count() != curso.disciplinaIds().size()) {
            throw ApiException.invalido("Cada disciplina deve aparecer uma vez no curso.");
        }
        curso.disciplinaIds().forEach(this::disciplina);
        return salvar(curso.id(), curso, editar);
    }

    Disciplina salvar(Disciplina disciplina, boolean editar) {
        return salvar(disciplina.id(), disciplina, editar);
    }

    Usuario.Dados salvarPessoa(String login, String nome, Usuario.Perfil perfil, String cursoId,
                               String senha, boolean editar) {
        Usuario anterior = editar ? usuario(login) : null;
        if (perfil == Usuario.Perfil.SECRETARIA || anterior != null && anterior.perfil() != perfil) {
            throw ApiException.invalido("Cadastre alunos e professores. O perfil existente é fixo.");
        }
        if (perfil == Usuario.Perfil.ALUNO) {
            curso(cursoId);
        } else if (cursoId != null) {
            throw ApiException.invalido("O vínculo a um curso se aplica a alunos.");
        }
        if (anterior != null && !java.util.Objects.equals(anterior.cursoId(), cursoId)) {
            throw ApiException.invalido("O curso do aluno é fixo após o cadastro neste protótipo.");
        }

        String hash;
        if (editar && (senha == null || senha.isBlank())) {
            hash = anterior.senhaHash();
        } else {
            if (senha == null) {
                throw ApiException.invalido("Informe a senha inicial.");
            }
            SecretariaInicial.validarSenha(senha);
            hash = senhas.encode(senha);
        }
        Usuario novo = new Usuario(login, nome, hash, perfil, cursoId);
        return (editar ? usuarios.save(novo) : usuarios.insert(novo)).dados();
    }

    Curso curso(String id) {
        if (id == null) {
            throw ApiException.invalido("Informe o curso do aluno.");
        }
        return exigir(id, Curso.class, "Curso");
    }

    Disciplina disciplina(String id) {
        return exigir(id, Disciplina.class, "Disciplina");
    }

    Usuario usuario(String id) {
        return usuarios.findById(id).orElseThrow(() -> ApiException.inexistente("Usuário não encontrado."));
    }

    Map<String, Usuario> usuariosPorId(Iterable<String> ids) {
        return usuarios.findAllById(ids).stream().collect(Collectors.toMap(Usuario::login, Function.identity()));
    }

    private <T> T salvar(String id, T registro, boolean editar) {
        if (!editar) {
            return mongo.insert(registro);
        }
        exigir(id, registro.getClass(), "Registro");
        return mongo.save(registro);
    }

    private <T> T exigir(String id, Class<T> tipo, String nome) {
        T registro = mongo.findById(id, tipo);
        if (registro == null) {
            throw ApiException.inexistente(nome + " não encontrado: " + id);
        }
        return registro;
    }
}
