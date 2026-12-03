package br.edu.matriculas;

import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
class ErrosApi {
    @ExceptionHandler(ApiException.class)
    ResponseEntity<Map<String, String>> regra(ApiException erro) {
        return ResponseEntity.status(erro.status).body(Map.of("mensagem", erro.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<Map<String, String>> campos(MethodArgumentNotValidException erro) {
        String mensagem = erro.getBindingResult().getFieldErrors().stream()
                .map(campo -> campo.getField() + " — " + campo.getDefaultMessage())
                .distinct().collect(Collectors.joining(". "));
        return regra(ApiException.invalido(mensagem));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<Map<String, String>> corpoInvalido() {
        return regra(ApiException.invalido("Confira o formato dos dados enviados."));
    }

    @ExceptionHandler(DuplicateKeyException.class)
    ResponseEntity<Map<String, String>> duplicado() {
        return regra(ApiException.conflito("Já existe um registro com esse identificador."));
    }
}
