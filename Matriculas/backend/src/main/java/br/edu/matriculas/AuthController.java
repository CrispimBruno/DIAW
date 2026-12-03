package br.edu.matriculas;

import java.security.Principal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
class AuthController {
    private final UsuarioRepository usuarios;

    AuthController(UsuarioRepository usuarios) {
        this.usuarios = usuarios;
    }

    @GetMapping("/csrf")
    CsrfToken csrf(CsrfToken token) {
        return token;
    }

    @GetMapping("/eu")
    Usuario.Dados eu(Principal principal) {
        return usuarios.findById(principal.getName()).orElseThrow().dados();
    }
}
