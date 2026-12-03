package br.edu.matriculas;

import org.springframework.http.HttpStatus;

class ApiException extends RuntimeException {
    final HttpStatus status;

    ApiException(HttpStatus status, String mensagem) {
        super(mensagem);
        this.status = status;
    }

    static ApiException invalido(String mensagem) {
        return new ApiException(HttpStatus.BAD_REQUEST, mensagem);
    }

    static ApiException conflito(String mensagem) {
        return new ApiException(HttpStatus.CONFLICT, mensagem);
    }

    static ApiException inexistente(String mensagem) {
        return new ApiException(HttpStatus.NOT_FOUND, mensagem);
    }

    static ApiException proibido(String mensagem) {
        return new ApiException(HttpStatus.FORBIDDEN, mensagem);
    }
}
