package br.edu.matriculas;

import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
class SecretariaInicial implements ApplicationRunner {
    private final UsuarioRepository usuarios;
    private final PasswordEncoder senhas;
    private final String senha;

    SecretariaInicial(UsuarioRepository usuarios, PasswordEncoder senhas,
                      @Value("${SECRETARIA_SENHA:}") String senha) {
        this.usuarios = usuarios;
        this.senhas = senhas;
        this.senha = senha;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (senha.isBlank() || usuarios.existsById("secretaria")) {
            return;
        }
        validarSenha(senha);
        try {
            usuarios.insert(new Usuario("secretaria", "Secretaria Acadêmica", senhas.encode(senha),
                    Usuario.Perfil.SECRETARIA, null));
        } catch (DuplicateKeyException duplicado) {
            // Outra instância já criou a conta inicial.
        }
    }

    static void validarSenha(String senha) {
        if (senha.length() < 8 || senha.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw ApiException.invalido("A senha deve ter pelo menos 8 caracteres e no máximo 72 bytes.");
        }
    }
}
