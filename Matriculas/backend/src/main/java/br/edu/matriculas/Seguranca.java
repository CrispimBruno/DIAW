package br.edu.matriculas;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class Seguranca {
    @Bean
    Clock relogio() {
        return Clock.systemUTC();
    }

    @Bean
    PasswordEncoder senhas() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    UserDetailsService usuariosAutenticaveis(UsuarioRepository usuarios) {
        return login -> usuarios.findById(login)
                .map(usuario -> User.withUsername(usuario.login()).password(usuario.senhaHash())
                        .roles(usuario.perfil().name()).build())
                .orElseThrow(() -> new UsernameNotFoundException("Credenciais inválidas."));
    }

    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        return http
                .authorizeHttpRequests(regra -> regra
                        .requestMatchers(HttpMethod.GET, "/api/auth/csrf").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/entrar").permitAll()
                        .requestMatchers("/api/secretaria/**").hasRole("SECRETARIA")
                        .requestMatchers("/api/aluno/**").hasRole("ALUNO")
                        .requestMatchers("/api/professor/**").hasRole("PROFESSOR")
                        .requestMatchers("/api/auth/eu").authenticated()
                        .anyRequest().denyAll())
                .requestCache(cache -> cache.disable())
                .exceptionHandling(erros -> erros
                        .authenticationEntryPoint((requisicao, resposta, erro) -> resposta.setStatus(401))
                        .accessDeniedHandler((requisicao, resposta, erro) -> resposta.setStatus(403)))
                .formLogin(login -> login.loginProcessingUrl("/api/auth/entrar")
                        .successHandler((requisicao, resposta, autenticacao) -> resposta.setStatus(204))
                        .failureHandler((requisicao, resposta, erro) -> resposta.setStatus(401)))
                .logout(saida -> saida.logoutUrl("/api/auth/sair")
                        .logoutSuccessHandler((requisicao, resposta, autenticacao) -> resposta.setStatus(204)))
                .build();
    }
}
